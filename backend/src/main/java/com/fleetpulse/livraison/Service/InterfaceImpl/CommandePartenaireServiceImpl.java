package com.fleetpulse.livraison.Service.InterfaceImpl;

import com.fleetpulse.livraison.Dto.CommandePartenaireDto.*;
import com.fleetpulse.livraison.Model.*;
import com.fleetpulse.livraison.Model.enums.MotifRefus;
import com.fleetpulse.livraison.Model.enums.StatutLivraison;
import com.fleetpulse.livraison.Repository.*;
import com.fleetpulse.livraison.Service.CodeCollecte;
import com.fleetpulse.livraison.Service.Interface.CommandePartenaireService;
import com.fleetpulse.livraison.Service.Interface.CommandeWorkflow;
import com.fleetpulse.livraison.Service.Interface.DispatchService;
import com.fleetpulse.livraison.Service.Interface.EstimationLivraisonService;
import com.fleetpulse.livraison.Service.MarketplaceException;
import java.time.Instant;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Stream;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Commandes recues par le partenaire connecte (US-2B1) et sa decision (US-2B2). */
@Service @Transactional(readOnly = true)
public class CommandePartenaireServiceImpl implements CommandePartenaireService {
    static final int PREPARATION_MIN = 1, PREPARATION_MAX = 180, COMMENTAIRE_MAX = 300, AJUSTEMENTS_MAX = 2;
    @Autowired private PartenaireRepository partenaires;
    @Autowired private LivraisonRepository commandes;
    @Autowired private HistoriqueStatutRepository historique;
    @Autowired private CommandeWorkflow workflow;
    @Autowired private DispatchService dispatch;
    @Autowired private EstimationLivraisonService estimation;

    Partenaire partenaireActif(String email) {
        Partenaire p = partenaires.findByEmail(email).orElseThrow(MarketplaceException::absent);
        if (!p.isActif()) throw new AccessDeniedException("Partenaire non validé.");
        return p;
    }

    /** Commandes que le commerce doit encore traiter ou remettre : toujours toutes renvoyees. */
    public static final Set<StatutLivraison> A_TRAITER = EnumSet.of(StatutLivraison.PENDING_PARTNER, StatutLivraison.ACCEPTEE,
            StatutLivraison.EN_PREPARATION, StatutLivraison.PRETE, StatutLivraison.AFFECTEE);
    /** Les autres (remises au coursier, livrees, refusees...) : seulement les plus recentes. */
    public static final Set<StatutLivraison> TERMINEES = EnumSet.complementOf(EnumSet.copyOf(A_TRAITER));

    /**
     * Sans filtre : toutes les commandes a traiter et les 50 dernieres terminees. L'application relit la liste a chaque
     * evenement ; tout l'historique (plusieurs centaines de commandes) la rendait lente.
     */
    @Override
    public List<CommandeResume> lister(String email, List<StatutLivraison> statuts) {
        Long id = partenaireActif(email).getId();
        List<Livraison> liste = statuts == null || statuts.isEmpty()
                ? Stream.concat(commandes.findAllByPartenaireIdAndStatutInOrderByDateCreationDesc(id, A_TRAITER).stream(),
                        commandes.findTop50ByPartenaireIdAndStatutInOrderByDateCreationDesc(id, TERMINEES).stream())
                    .sorted(Comparator.comparing(Livraison::getDateCreation, Comparator.nullsLast(Comparator.reverseOrder()))).toList()
                : commandes.findAllByPartenaireIdAndStatutInOrderByDateCreationDesc(id, statuts);
        return liste.stream().map(CommandeResume::from).toList();
    }

    @Override
    public CommandeDetail detail(String email, Long id) {
        Livraison c = commande(partenaireActif(email), id, false);
        return vue(c);
    }

    /** US-2B2 : acceptation avec temps de preparation annonce. Rejouer la meme decision ne change rien. */
    @Override
    @Transactional
    public CommandeDetail accepter(String email, Long id, TempsPreparationRequest r) {
        int minutes = minutes(r);
        Partenaire p = partenaireActif(email);
        Livraison c = commande(p, id, true);
        if (c.getStatut() == StatutLivraison.ACCEPTEE) return vue(c);
        workflow.transition(c, StatutLivraison.ACCEPTEE, p, "Préparation annoncée : " + minutes + " min");
        p.setExpirationsConsecutives(0);   // US-2B6 : une reponse remet le compteur d'expirations a zero
        Instant maintenant = maintenant();
        c.setTempsPreparationMinutes(minutes);
        c.setAccepteeLe(maintenant);
        c.setPretePrevueLe(maintenant.plusSeconds(minutes * 60L));
        c.setNbAjustementsPreparation(0);
        // US-406 : promesse de livraison figee a l'acceptation (IA, sinon regles)
        EstimationLivraisonService.Promesse promesse = estimation.promesse(c, maintenant);
        if (c.getPromesseLivraison() == null) {
            c.setPromesseLivraison(promesse.heure());
            c.setSourcePromesse(promesse.source());
        }
        return vue(c);
    }

    /** US-2B4 : debut de la preparation (ACCEPTEE -> EN_PREPARATION). Rejouer ne change rien. */
    @Override
    @Transactional
    public CommandeDetail commencerPreparation(String email, Long id) {
        Partenaire p = partenaireActif(email);
        Livraison c = commande(p, id, true);
        if (c.getStatut() == StatutLivraison.EN_PREPARATION) return vue(c);
        workflow.transition(c, StatutLivraison.EN_PREPARATION, p, null);
        c.setPreparationDebutLe(maintenant());
        return vue(c);
    }

    /** US-2B4 : nouveau delai restant, au plus AJUSTEMENTS_MAX fois, tant que la commande n'est pas prete. */
    @Override
    @Transactional
    public CommandeDetail ajusterPreparation(String email, Long id, TempsPreparationRequest r) {
        int minutes = minutes(r);
        Partenaire p = partenaireActif(email);
        Livraison c = commande(p, id, true);
        if (c.getStatut() != StatutLivraison.ACCEPTEE && c.getStatut() != StatutLivraison.EN_PREPARATION)
            throw MarketplaceException.conflit("Le délai ne peut être ajusté qu'avant que la commande soit prête.");
        if (c.ajustementsPreparation() >= AJUSTEMENTS_MAX)
            throw MarketplaceException.conflit("Délai déjà ajusté " + AJUSTEMENTS_MAX + " fois : il ne peut plus être modifié.");
        c.setTempsPreparationMinutes(minutes);
        c.setPretePrevueLe(maintenant().plusSeconds(minutes * 60L));
        c.setNbAjustementsPreparation(c.ajustementsPreparation() + 1);
        workflow.noter(c, p, "Délai ajusté : encore " + minutes + " min");
        return vue(c);
    }

    /** US-2B5 : commande prete pour la collecte (depuis ACCEPTEE ou EN_PREPARATION). Rejouer ne change rien. */
    @Override
    @Transactional
    public CommandeDetail marquerPrete(String email, Long id) {
        Partenaire p = partenaireActif(email);
        Livraison c = commande(p, id, true);
        if (c.getStatut() == StatutLivraison.PRETE) return vue(c);
        workflow.transition(c, StatutLivraison.PRETE, p, null);
        c.setPreteLe(maintenant());
        c.setCodeCollecte(CodeCollecte.generer());
        dispatch.commandePrete(c);   // Sprint 4 : lot propose a un coursier (US-402 a US-405), sinon la commande attend
        return vue(c);
    }

    /** US-2B10 : etiquette du colis (QR de collecte), disponible de « prete » jusqu'a la collecte par le coursier. */
    @Override
    public EtiquetteColis etiquette(String email, Long id) {
        Livraison c = commande(partenaireActif(email), id, false);
        boolean enAttenteDeCollecte = c.getStatut() == StatutLivraison.PRETE || c.getStatut() == StatutLivraison.AFFECTEE;
        if (!enAttenteDeCollecte || c.getCodeCollecte() == null)
            throw MarketplaceException.conflit("L'étiquette est disponible quand la commande est prête, jusqu'à sa collecte.");
        return EtiquetteColis.from(c, CodeCollecte.contenuQr(c.getCodeSuivi(), c.getCodeCollecte()));
    }

    /** Precision de la base (microsecondes) : la reponse renvoie la meme valeur que les lectures suivantes. */
    private static Instant maintenant() { return Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS); }

    private static int minutes(TempsPreparationRequest r) {
        Integer minutes = r == null ? null : r.tempsPreparationMinutes();
        if (minutes == null || minutes < PREPARATION_MIN || minutes > PREPARATION_MAX)
            throw new IllegalArgumentException("Temps de préparation : de " + PREPARATION_MIN + " à " + PREPARATION_MAX + " minutes.");
        return minutes;
    }

    /** US-2B2 : refus motive (AUTRE exige un commentaire). Rejouer le meme refus ne change rien. */
    @Override
    @Transactional
    public CommandeDetail refuser(String email, Long id, RefusRequest r) {
        MotifRefus motif = r == null ? null : r.motif();
        String commentaire = r == null || r.commentaire() == null || r.commentaire().isBlank() ? null : r.commentaire().trim();
        if (motif == null) throw new IllegalArgumentException("Choisissez un motif de refus.");
        if (motif == MotifRefus.EXPIREE) throw new IllegalArgumentException("Ce motif est réservé au système.");
        if (motif == MotifRefus.AUTRE && commentaire == null) throw new IllegalArgumentException("Précisez le motif du refus.");
        if (commentaire != null && commentaire.length() > COMMENTAIRE_MAX)
            throw new IllegalArgumentException("Commentaire : " + COMMENTAIRE_MAX + " caractères maximum.");
        Partenaire p = partenaireActif(email);
        Livraison c = commande(p, id, true);
        if (c.getStatut() == StatutLivraison.REFUSEE) return vue(c);
        workflow.transition(c, StatutLivraison.REFUSEE, p, motif.libelle() + (commentaire == null ? "" : " : " + commentaire));
        c.setMotifRefus(motif);
        c.setCommentaireRefus(commentaire);
        return vue(c);
    }

    private CommandeDetail vue(Livraison c) {
        return CommandeDetail.from(c, historique.findAllByCommandeIdOrderByDateAscIdAsc(c.getId()));
    }

    /** Commande d'un autre partenaire : 404, sans reveler son existence. verrou : pour une decision. */
    Livraison commande(Partenaire p, Long id, boolean verrou) {
        return (verrou ? commandes.verrouiller(id) : commandes.findById(id))
                .filter(c -> c.getPartenaire() != null && c.getPartenaire().getId().equals(p.getId()))
                .orElseThrow(MarketplaceException::absent);
    }
}

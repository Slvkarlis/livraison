package com.fleetpulse.livraison.Service.InterfaceImpl;

import com.fleetpulse.livraison.Dto.ProspectDto.*;
import com.fleetpulse.livraison.Model.InvitationProspect;
import com.fleetpulse.livraison.Model.Prospect;
import com.fleetpulse.livraison.Model.enums.ActionAudit;
import com.fleetpulse.livraison.Model.enums.StatutProspect;
import com.fleetpulse.livraison.Repository.InvitationProspectRepository;
import com.fleetpulse.livraison.Repository.ProspectRepository;
import com.fleetpulse.livraison.Service.Interface.AuditService;
import com.fleetpulse.livraison.Service.Interface.InvitationService;
import com.fleetpulse.livraison.Service.Interface.MessagerieInvitation;
import com.fleetpulse.livraison.Service.Interface.RedacteurInvitation;
import com.fleetpulse.livraison.Service.MarketplaceException;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Invitation d'un commerce a devenir partenaire : brouillon propose (IA ou modele standard), relu et modifie par le
 * responsable, puis envoye a sa demande. Rien ne part sans son clic.
 * Aucune transaction n'est ouverte pendant les appels a Gemini et au serveur de messagerie.
 */
@Service
public class InvitationServiceImpl implements InvitationService {
    static final int MESSAGE_MAX = 4000;
    private static final Pattern EMAIL = Pattern.compile("^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\\.[A-Za-z0-9-]+)*\\.[A-Za-z]{2,}$");

    @Autowired private ProspectRepository prospects;
    @Autowired private InvitationProspectRepository invitations;
    @Autowired private RedacteurInvitation redacteur;
    @Autowired private MessagerieInvitation messagerie;
    @Autowired private AuditService audit;
    @Autowired private TransactionTemplate transaction;
    private final Set<Long> envoisEnCours = ConcurrentHashMap.newKeySet();

    private record Commerce(String nom, String categorie, String zone) { }

    @Override
    public BrouillonInvitation brouillon(Long id) {
        Commerce c = transaction.execute(t -> aInviter(id));
        var b = redacteur.rediger(c.nom(), c.categorie(), c.zone());
        return new BrouillonInvitation(b.sujet(), b.message(), b.source(), b.modele(), b.avertissement(),
                messagerie.mode().name(), messagerie.adresseDemoMasquee());
    }

    @Override
    public InvitationVue envoyer(Long id, EnvoiInvitation r, String auteur) {
        if (r == null) throw new IllegalArgumentException("Requête vide.");
        String destinataire = r.destinataire() == null || r.destinataire().isBlank() ? null : r.destinataire().strip();
        if (destinataire != null && (destinataire.length() > 160 || !EMAIL.matcher(destinataire).matches()))
            throw new IllegalArgumentException("Adresse email du commerce invalide.");
        // L'objet est un en-tete de l'email : une seule ligne
        String sujet = r.sujet() == null ? "" : r.sujet().replaceAll("\\s+", " ").strip();
        if (sujet.isEmpty() || sujet.length() > RedacteurInvitationImpl.SUJET_MAX)
            throw new IllegalArgumentException("Objet obligatoire (" + RedacteurInvitationImpl.SUJET_MAX + " caractères au plus).");
        String message = r.message() == null ? "" : r.message().strip();
        if (message.isEmpty() || message.length() > MESSAGE_MAX)
            throw new IllegalArgumentException("Message obligatoire (" + MESSAGE_MAX + " caractères au plus).");
        if (!envoisEnCours.add(id)) throw MarketplaceException.conflit("Un envoi est déjà en cours pour ce commerce.");
        try {
            Commerce c = transaction.execute(t -> aInviter(id));
            var mode = messagerie.envoyer(c.nom(), destinataire, sujet, message);
            return transaction.execute(t -> {
                Prospect p = prospects.findById(id).orElseThrow(MarketplaceException::absent);
                if (p.getStatut() == StatutProspect.A_CONTACTER) p.changerStatut(StatutProspect.CONTACTE, null, Instant.now());
                var envoyee = invitations.save(new InvitationProspect(id, destinataire, sujet, message, mode.name(), auteur));
                audit.enregistrer(ActionAudit.PROSPECT_INVITE, "PROSPECT", id, p.getNom() + " : email d'invitation (" + mode + ")");
                return InvitationVue.from(envoyee);
            });
        } finally { envoisEnCours.remove(id); }
    }

    @Override
    public List<InvitationVue> historique(Long id) {
        return invitations.findAllByProspectIdOrderByEnvoyeLeDesc(id).stream().map(InvitationVue::from).toList();
    }

    private Commerce aInviter(Long id) {
        Prospect p = prospects.findById(id).orElseThrow(MarketplaceException::absent);
        if (p.getStatut() != StatutProspect.A_CONTACTER)
            throw MarketplaceException.conflit("Ce commerce a déjà été contacté : l'invitation est réservée au premier contact.");
        return new Commerce(p.getNom(), p.getCategorie(), p.getZone() == null ? null : p.getZone().getNom());
    }
}

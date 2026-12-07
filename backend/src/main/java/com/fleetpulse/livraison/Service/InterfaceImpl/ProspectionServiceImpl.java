package com.fleetpulse.livraison.Service.InterfaceImpl;

import com.fleetpulse.livraison.Dto.ProspectDto.*;
import com.fleetpulse.livraison.Model.Prospect;
import com.fleetpulse.livraison.Model.Zone;
import com.fleetpulse.livraison.Model.enums.ActionAudit;
import com.fleetpulse.livraison.Model.enums.StatutProspect;
import com.fleetpulse.livraison.Repository.LivraisonRepository;
import com.fleetpulse.livraison.Repository.ProspectRepository;
import com.fleetpulse.livraison.Service.Distances;
import com.fleetpulse.livraison.Service.Interface.AuditService;
import com.fleetpulse.livraison.Service.Interface.ClientOverpass;
import com.fleetpulse.livraison.Service.Interface.ProspectionService;
import com.fleetpulse.livraison.Service.Interface.ServiceIa;
import com.fleetpulse.livraison.Service.Interface.ZoneService;
import com.fleetpulse.livraison.Service.MarketplaceException;
import java.time.Instant;
import java.util.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Prospection automatisee (Sprint 8).
 * US-801 : import de commerces depuis une source autorisee citee par le responsable (fichier ou saisie), ou trouves
 *          par la decouverte automatique (DecouverteProspectsService) dans OpenStreetMap, base ouverte sous licence ODbL
 *          interrogee par son API publique. Aucune collecte sur des sites tiers.
 * US-802 : score de potentiel (service d'IA, ou regle lisible si le service est indisponible).
 * US-803 : liste triee par score, et suivi du statut jusqu'a l'inscription ou le refus.
 */
@Service @Transactional
public class ProspectionServiceImpl implements ProspectionService {
    static final int LOT_MAX = 200;
    /** Rayon des concurrents proches (ia/CONTRATS.md, notebook de prospection). */
    static final double RAYON_CONCURRENCE_KM = 0.5;
    /** Source des commerces ajoutes par la decouverte automatique. */
    public static final String SOURCE_DECOUVERTE = "OPENSTREETMAP";
    static final List<String> SOURCES_ACCEPTEES = List.of("REGISTRE_COMMERCE", "PARTENAIRE_RECOMMANDE", "SAISIE_TERRAIN", "IMPORT_AUTORISE");

    @Autowired private ProspectRepository prospects;
    @Autowired private ZoneService zones;
    @Autowired private LivraisonRepository commandes;
    @Autowired private ServiceIa ia;
    @Autowired private AuditService audit;

    /** US-801 : import d'une liste de commerces ; chaque ligne est validee, les erreurs sont renvoyees sans tout bloquer. */
    @Override
    public ImportVue importer(ImportRequest r) {
        if (r == null || r.source() == null || !SOURCES_ACCEPTEES.contains(r.source().toUpperCase(Locale.ROOT)))
            throw new IllegalArgumentException("Source non autorisée. Sources acceptées : " + String.join(", ", SOURCES_ACCEPTEES) + ".");
        if (r.lignes() == null || r.lignes().isEmpty()) throw new IllegalArgumentException("Aucune ligne à importer.");
        if (r.lignes().size() > LOT_MAX) throw new IllegalArgumentException(LOT_MAX + " lignes au plus par import.");
        int crees = 0;
        List<String> erreurs = new ArrayList<>();
        // Lus une seule fois pour tout l'import (et non une fois par prospect)
        List<LivraisonRepository.ResumeCommande> recentes = commandes.resumesDepuis(Instant.now().minus(java.time.Duration.ofDays(60)));
        List<Prospect> existants = new ArrayList<>(prospects.findAll());
        for (int i = 0; i < r.lignes().size(); i++) {
            LigneImport l = r.lignes().get(i);
            String erreur = verifier(l);
            if (erreur != null) {
                erreurs.add("ligne " + (i + 1) + " : " + erreur);
                continue;
            }
            Zone zone = zones.trouver(l.latitude(), l.longitude()).orElse(null);
            Prospect p = new Prospect(l.nom().strip(), l.categorie().strip().toUpperCase(Locale.ROOT), l.adresse(),
                    l.latitude(), l.longitude(), r.source().toUpperCase(Locale.ROOT), zone);
            contexte(p, recentes, existants);
            prospects.save(p);
            existants.add(p);
            crees++;
        }
        audit.enregistrer(ActionAudit.PROSPECT_IMPORTE, "PROSPECT", null, crees + " prospects importés (" + r.source() + ")");
        return new ImportVue(crees, erreurs);
    }

    /** Ajoute les commerces trouves par la decouverte automatique (deja filtres et dedoublonnes). */
    @Override
    public int ajouterDecouverts(List<ClientOverpass.CommerceOsm> commerces, Zone zone, Long decouverteId) {
        if (commerces.isEmpty()) return 0;
        List<LivraisonRepository.ResumeCommande> recentes = commandes.resumesDepuis(Instant.now().minus(java.time.Duration.ofDays(60)));
        List<Prospect> existants = new ArrayList<>(prospects.findAll());
        // Tous ajoutes d'abord : deux commerces voisins trouves ensemble se comptent l'un l'autre comme concurrents
        List<Prospect> nouveaux = commerces.stream().map(c -> {
            Prospect p = new Prospect(c.nom(), c.categorie(), c.adresse(), c.latitude(), c.longitude(), SOURCE_DECOUVERTE, zone);
            p.decouvert(c.osmId(), decouverteId);
            p.coordonnees(c.telephone(), c.siteWeb(), c.horaires());
            return p;
        }).toList();
        existants.addAll(nouveaux);
        for (Prospect p : nouveaux) contexte(p, recentes, existants);
        prospects.saveAll(nouveaux);
        return nouveaux.size();
    }

    /** Met a jour telephone, site et horaires des prospects deja connus (meme objet OpenStreetMap) ; renvoie le nombre modifie. */
    @Override
    public int rafraichirCoordonnees(List<ClientOverpass.CommerceOsm> commerces) {
        Map<String, ClientOverpass.CommerceOsm> parOsm = new HashMap<>();
        for (var c : commerces) if (c.osmId() != null) parOsm.put(c.osmId(), c);
        if (parOsm.isEmpty()) return 0;
        List<Prospect> modifies = new ArrayList<>();
        for (Prospect p : prospects.findAllByOsmIdIn(parOsm.keySet())) {
            var c = parOsm.get(p.getOsmId());
            if (p.coordonnees(c.telephone(), c.siteWeb(), c.horaires())) modifies.add(p);
        }
        prospects.saveAll(modifies);
        return modifies.size();
    }

    /** Modele qui a donne le dernier score (ia:<modele> ou regle), pour le compte rendu de la decouverte. */
    @Override
    @Transactional(readOnly = true)
    public String dernierModeleScore() {
        return prospects.findAllByOrderByScoreDescIdAsc().stream().map(Prospect::getScoreModele).filter(Objects::nonNull).findFirst().orElse(null);
    }

    /**
     * Recalcule le score de tous les prospects non clos, par lots (un appel IA par lot, repris une fois en cas d'echec).
     * Tout ou rien : si un lot reste sans reponse, toute la liste passe a la regle, pour que les scores restent comparables.
     */
    @Override
    public int scorer() {
        List<Prospect> aScorer = prospects.findAllByOrderByScoreDescIdAsc().stream()
                .filter(p -> p.getStatut() != StatutProspect.INSCRIT && p.getStatut() != StatutProspect.REFUSE).toList();
        List<ServiceIa.ScoreIa> scores = new ArrayList<>();
        for (int debut = 0; debut < aScorer.size() && scores != null; debut += LOT_MAX) {
            List<Prospect> lot = aScorer.subList(debut, Math.min(aScorer.size(), debut + LOT_MAX));
            List<ServiceIa.ProspectIa> entrees = lot.stream().map(p -> new ServiceIa.ProspectIa(p.getCategorie(),
                    p.getDistanceClientsKm(), p.getClientsZone(), p.getCouvertureZonePct(), p.getConcurrentsProches())).toList();
            Optional<ServiceIa.ReponseScores> reponse = ia.scorerProspects(entrees);
            if (reponse.isEmpty() && ia.actif()) reponse = ia.scorerProspects(entrees);
            if (reponse.isPresent() && reponse.get().scores() != null && reponse.get().scores().size() == lot.size()) scores.addAll(reponse.get().scores());
            else scores = null;
        }
        for (int i = 0; i < aScorer.size(); i++) {
            Prospect p = aScorer.get(i);
            if (scores != null) p.noterScore(scores.get(i).score(), "ia:" + scores.get(i).modele());
            else p.noterScore(score(p), "regle");
        }
        return aScorer.size();
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProspectVue> liste(StatutProspect statut) {
        List<Prospect> liste = statut == null ? prospects.findAllByOrderByScoreDescIdAsc()
                : prospects.findAllByStatutOrderByScoreDescIdAsc(statut);
        return liste.stream().map(ProspectVue::from).toList();
    }

    /** US-803 : avancement du recrutement. Un refus est possible a tout moment, sauf apres inscription. */
    @Override
    public ProspectVue changerStatut(Long id, ChangementStatut r) {
        Prospect p = prospects.findById(id).orElseThrow(MarketplaceException::absent);
        if (r == null || r.statut() == null) throw new IllegalArgumentException("Indiquez le nouveau statut.");
        if (!p.getStatut().peutEvoluerVers(r.statut()))
            throw MarketplaceException.conflit("Passage impossible de " + p.getStatut() + " à " + r.statut() + ".");
        if (r.statut() == StatutProspect.REFUSE && (r.commentaire() == null || r.commentaire().isBlank()))
            throw new IllegalArgumentException("Indiquez le motif du refus.");
        String commentaire = r.commentaire() == null || r.commentaire().isBlank() ? null : r.commentaire().strip();
        p.changerStatut(r.statut(), commentaire, Instant.now());
        audit.enregistrer(ActionAudit.PROSPECT_STATUT_CHANGE, "PROSPECT", p.getId(), p.getNom() + " : " + r.statut());
        return ProspectVue.from(p);
    }

    /** US-806 : jeu d'entrainement du score : prospects dont l'issue est connue (inscrit ou refuse). */
    @Override
    @Transactional(readOnly = true)
    public List<LigneProspection> jeuProspection() {
        return prospects.findAllByStatutInOrderByStatutLeDesc(List.of(StatutProspect.INSCRIT, StatutProspect.REFUSE)).stream()
                .map(p -> new LigneProspection(p.getId(), p.getCategorie(), p.getDistanceClientsKm(), p.getClientsZone(),
                        p.getCouvertureZonePct(), p.getConcurrentsProches(), p.getStatut() == StatutProspect.INSCRIT))
                .toList();
    }

    // ---------------------------------------------------------------- regles

    private String verifier(LigneImport l) {
        if (l.nom() == null || l.nom().isBlank() || l.nom().length() > 120) return "nom requis (120 caractères au plus)";
        if (l.categorie() == null || l.categorie().isBlank()) return "catégorie requise";
        if (l.latitude() == null || l.longitude() == null) return "coordonnées requises";
        if (l.latitude() < -90 || l.latitude() > 90 || l.longitude() < -180 || l.longitude() > 180) return "coordonnées hors limites";
        return null;
    }

    /** Contexte fige a l'import : clients actifs de la zone, couverture, concurrents proches, distance moyenne. */
    private void contexte(Prospect p, List<LivraisonRepository.ResumeCommande> recentes, List<Prospect> existants) {
        if (p.getZone() == null) {
            p.contexte(0, 0, 0, 0);
            return;
        }
        Set<Long> clients = new HashSet<>();
        double sommeKm = 0;
        int n = 0;
        for (var c : recentes) {
            if (!p.getZone().getId().equals(c.getZoneId())) continue;
            if (c.getClientId() != null) clients.add(c.getClientId());
            sommeKm += Distances.km(p.getLatitude(), p.getLongitude(), c.getLatitude(), c.getLongitude());
            n++;
        }
        // ia/CONTRATS.md : commerces de meme categorie a moins de 500 m (et non toute la zone : avec les commerces
        // reels d'OpenStreetMap, un restaurant du centre en aurait plus de cent et son score tomberait a zero)
        int concurrents = (int) existants.stream()
                .filter(x -> x != p && x.getCategorie().equals(p.getCategorie())
                        && Distances.km(p.getLatitude(), p.getLongitude(), x.getLatitude(), x.getLongitude()) < RAYON_CONCURRENCE_KM).count();
        double couverture = Math.min(100, 100.0 * clients.size() / Math.max(1, clients.size() + 20));
        p.contexte(clients.size(), Math.round(couverture * 10) / 10.0, concurrents, n == 0 ? 0 : Math.round(sommeKm / n * 100) / 100.0);
    }

    /** Score de repli, identique a ia/fleetpulse_ia/prospection.py::score_regle. */
    static double score(Prospect p) {
        double s = 50.0;
        s += Math.min(20.0, p.getClientsZone() / 5.0);
        s += Math.max(0.0, 20.0 - p.getCouvertureZonePct() / 5.0);
        s -= Math.min(25.0, 5.0 * p.getConcurrentsProches());
        s -= Math.min(10.0, 2.0 * p.getDistanceClientsKm());
        return Math.round(Math.max(0.0, Math.min(100.0, s)) * 10) / 10.0;
    }
}

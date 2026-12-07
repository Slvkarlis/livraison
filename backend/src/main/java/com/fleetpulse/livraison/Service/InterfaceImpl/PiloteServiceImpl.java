package com.fleetpulse.livraison.Service.InterfaceImpl;

import com.fleetpulse.livraison.Model.Zone;
import com.fleetpulse.livraison.Model.enums.ActionAudit;
import com.fleetpulse.livraison.Model.enums.MotifRefus;
import com.fleetpulse.livraison.Model.enums.StatutLivraison;
import com.fleetpulse.livraison.Repository.LivraisonRepository;
import com.fleetpulse.livraison.Repository.ZoneRepository;
import com.fleetpulse.livraison.Service.Interface.AuditService;
import com.fleetpulse.livraison.Service.Interface.PiloteService;
import com.fleetpulse.livraison.Service.MarketplaceException;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * US-519 : pilote sur 1 a 3 zones. Le responsable choisit les zones ; le tableau de suivi ne porte que sur elles.
 * Les indicateurs sont calcules sur les commandes creees depuis la date donnee, sans donnee personnelle.
 */
@Service @Transactional
public class PiloteServiceImpl implements PiloteService {
    static final int ZONES_MAX = 3;

    @Autowired private ZoneRepository zones;
    @Autowired private LivraisonRepository commandes;
    @Autowired private AuditService audit;

    @Override
    public List<ZonePilote> zones() {
        return zones.findAllByOrderByIdAsc().stream().map(z -> new ZonePilote(z.getId(), z.getNom(), z.isPilote())).toList();
    }

    @Override
    public ZonePilote definir(Long zoneId, boolean pilote) {
        Zone z = zones.findById(zoneId).orElseThrow(MarketplaceException::absent);
        if (pilote && !z.isPilote()) {
            long actives = zones.findAll().stream().filter(Zone::isPilote).count();
            if (actives >= ZONES_MAX)
                throw MarketplaceException.conflit("Le pilote compte " + ZONES_MAX + " zones au plus. Retirez-en une avant d'en ajouter.");
        }
        z.setPilote(pilote);
        audit.enregistrer(ActionAudit.ZONE_MODIFIEE, "ZONE", z.getId(), z.getNom() + " : pilote=" + pilote);
        return new ZonePilote(z.getId(), z.getNom(), z.isPilote());
    }

    @Override
    @Transactional(readOnly = true)
    public List<KpiPilote> kpi(Instant depuis) {
        Instant debut = depuis == null ? Instant.now().minus(Duration.ofDays(30)) : depuis;
        List<KpiPilote> resultat = new java.util.ArrayList<>();
        List<LivraisonRepository.ResumeCommande> recentes = null;   // lues une seule fois, et seulement s'il y a une zone pilote
        for (Zone z : zones.findAllByOrderByIdAsc()) {
            if (!z.isPilote()) continue;
            if (recentes == null) recentes = commandes.resumesDepuis(debut);
            List<LivraisonRepository.ResumeCommande> cohorte = recentes.stream().filter(c -> z.getId().equals(c.getZoneId())).toList();
            int livrees = (int) cohorte.stream().filter(c -> c.getStatut() == StatutLivraison.LIVREE).count();
            int echecs = (int) cohorte.stream().filter(c -> c.getStatut() == StatutLivraison.ECHEC).count();
            int expirees = (int) cohorte.stream().filter(c -> c.getMotifRefus() == MotifRefus.EXPIREE).count();
            List<LivraisonRepository.ResumeCommande> livreesAvecDelai = cohorte.stream()
                    .filter(c -> c.getStatut() == StatutLivraison.LIVREE && c.getLivreeLe() != null && c.getDateCreation() != null).toList();
            Double delai = livreesAvecDelai.isEmpty() ? null : arrondi(livreesAvecDelai.stream()
                    .mapToDouble(c -> Duration.between(c.getDateCreation(), c.getLivreeLe()).toSeconds() / 60.0).average().orElse(0));
            List<LivraisonRepository.ResumeCommande> avecPromesse = cohorte.stream()
                    .filter(c -> c.getStatut() == StatutLivraison.LIVREE && c.getPromesseLivraison() != null && c.getLivreeLe() != null).toList();
            Double respect = avecPromesse.isEmpty() ? null : arrondi(100.0 * avecPromesse.stream()
                    .filter(c -> !c.getLivreeLe().isAfter(c.getPromesseLivraison())).count() / avecPromesse.size());
            resultat.add(new KpiPilote(z.getNom(), cohorte.size(), livrees, echecs, expirees, delai, respect));
        }
        return resultat;
    }

    static double arrondi(double v) { return Math.round(v * 100.0) / 100.0; }
}

package com.fleetpulse.livraison.Service.InterfaceImpl;

import com.fleetpulse.livraison.Dto.BiDto.*;
import com.fleetpulse.livraison.Model.Partenaire;
import com.fleetpulse.livraison.Repository.*;
import com.fleetpulse.livraison.Service.Interface.VentesPartenaireService;
import com.fleetpulse.livraison.Service.MessagesStatut;
import com.fleetpulse.livraison.Service.PeriodeBi;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import static com.fleetpulse.livraison.Service.InterfaceImpl.BiFinanceServiceImpl.argent;
import static com.fleetpulse.livraison.Service.InterfaceImpl.BiOperationsServiceImpl.nombre;

@Service @Transactional(readOnly = true)
public class VentesPartenaireServiceImpl implements VentesPartenaireService {
    static final int SERIE_JOURS_MAX = 93;

    @Autowired private PartenaireRepository partenaires;
    @Autowired private BiRepository agregats;

    @Override
    public VentesVue dashboard(String email, PeriodeBi periode) {
        Partenaire p = partenaireActif(email);
        Object[] total = agregats.ventesPartenaire(periode, p.getId());
        return new VentesVue(periode, argent(total[0]), nombre(total[1]), agregats.meilleursProduits(periode, p.getId()).stream()
                .map(r -> new ProduitVenduVue(nombre(r[0]), (String) r[1], nombre(r[2]), argent(r[3]))).toList());
    }

    /**
     * Serie quotidienne de la periode (jours sans vente a 0) en une seule requete : le graphique de l'application
     * partenaire n'appelle plus le tableau de bord jour par jour (jusqu'a 30 appels auparavant).
     */
    @Override
    public List<JourVentes> serie(String email, PeriodeBi periode) {
        Partenaire p = partenaireActif(email);
        if (ChronoUnit.DAYS.between(periode.debut(), periode.fin()) >= SERIE_JOURS_MAX)
            throw new IllegalArgumentException("Série quotidienne : " + SERIE_JOURS_MAX + " jours au plus.");
        Map<LocalDate, BigDecimal> montants = new HashMap<>();
        Map<LocalDate, Long> commandes = new HashMap<>();
        String hql = "select c.livreeLe, c.montantArticles from Livraison c where c.partenaire.id = :partenaireId"
                + " and c.statut = 'LIVREE' and c.livreeLe >= :depuis and c.livreeLe < :jusqua";
        for (Object[] r : agregats.periode(hql, periode, Map.of("partenaireId", p.getId()))) {
            LocalDate jour = ((Instant) r[0]).atZone(MessagesStatut.FUSEAU).toLocalDate();
            montants.merge(jour, r[1] == null ? BigDecimal.ZERO : new BigDecimal(r[1].toString()), BigDecimal::add);
            commandes.merge(jour, 1L, Long::sum);
        }
        List<JourVentes> serie = new ArrayList<>();
        for (LocalDate j = periode.debut(); !j.isAfter(periode.fin()); j = j.plusDays(1))
            serie.add(new JourVentes(j.toString(), argent(montants.get(j)), commandes.getOrDefault(j, 0L)));
        return serie;
    }

    private Partenaire partenaireActif(String email) {
        return partenaires.findByEmail(email).filter(Partenaire::isActif)
                .orElseThrow(() -> new AccessDeniedException("Un partenaire actif est requis."));
    }
}

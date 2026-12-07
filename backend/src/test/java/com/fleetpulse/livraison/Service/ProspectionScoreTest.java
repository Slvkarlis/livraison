package com.fleetpulse.livraison.Service;

import static com.fleetpulse.livraison.Injection.injecter;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.*;

import com.fleetpulse.livraison.Model.Prospect;
import com.fleetpulse.livraison.Repository.LivraisonRepository;
import com.fleetpulse.livraison.Repository.ProspectRepository;
import com.fleetpulse.livraison.Service.Interface.AuditService;
import com.fleetpulse.livraison.Service.Interface.ProspectionService;
import com.fleetpulse.livraison.Service.Interface.ServiceIa;
import com.fleetpulse.livraison.Service.Interface.ZoneService;
import com.fleetpulse.livraison.Service.InterfaceImpl.ProspectionServiceImpl;
import java.util.List;
import java.util.Optional;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

/** Score des prospects : tout ou rien, pour que les scores d'une meme liste restent comparables. */
class ProspectionScoreTest {
    final ProspectRepository prospects = mock(ProspectRepository.class);
    final ServiceIa ia = mock(ServiceIa.class);
    final ProspectionService service = injecter(new ProspectionServiceImpl(), "prospects", prospects, "zones", mock(ZoneService.class), "commandes", mock(LivraisonRepository.class), "ia", ia, "audit", mock(AuditService.class));

    List<Prospect> liste(int n) {
        List<Prospect> l = IntStream.range(0, n).mapToObj(i -> new Prospect("Commerce " + i, "RESTAURANT", null, 36.8, 10.18, "SAISIE_TERRAIN", null)).toList();
        when(prospects.findAllByOrderByScoreDescIdAsc()).thenReturn(l);
        return l;
    }

    static Optional<ServiceIa.ReponseScores> reponse(int n) {
        return Optional.of(new ServiceIa.ReponseScores(IntStream.range(0, n).mapToObj(i -> new ServiceIa.ScoreIa(70, "logistique")).toList(), "logistique"));
    }

    @Test void unLotSansReponseFaitPasserToutALaRegle() {
        List<Prospect> l = liste(250);   // deux lots : 200 puis 50
        when(ia.actif()).thenReturn(true);
        when(ia.scorerProspects(anyList())).thenReturn(reponse(200), Optional.empty(), Optional.empty());
        assertEquals(250, service.scorer());
        assertTrue(l.stream().allMatch(p -> "regle".equals(p.getScoreModele())), "aucun mélange modèle / règle");
        verify(ia, times(3)).scorerProspects(anyList());   // premier lot, puis second lot et sa reprise
    }

    @Test void repriseReussieGardeLeModele() {
        List<Prospect> l = liste(250);
        when(ia.actif()).thenReturn(true);
        when(ia.scorerProspects(anyList())).thenReturn(reponse(200), Optional.empty(), reponse(50));
        service.scorer();
        assertTrue(l.stream().allMatch(p -> "ia:logistique".equals(p.getScoreModele()) && p.getScore() == 70));
    }

    @Test void reponseIncompleteRefusee() {
        List<Prospect> l = liste(3);
        when(ia.actif()).thenReturn(true);
        when(ia.scorerProspects(anyList())).thenReturn(reponse(2));
        service.scorer();
        assertTrue(l.stream().allMatch(p -> "regle".equals(p.getScoreModele())), "nombre de scores différent du lot : règle");
    }
}

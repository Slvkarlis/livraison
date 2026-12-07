package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.DispatchDto.CycleVue;
import com.fleetpulse.livraison.Dto.DispatchDto.ForcerRequest;
import com.fleetpulse.livraison.Dto.DispatchDto.LotVue;
import com.fleetpulse.livraison.Dto.DispatchDto.OffreVue;
import com.fleetpulse.livraison.Dto.DispatchDto.RefusOffreRequest;
import com.fleetpulse.livraison.Dto.DispatchDto.SupervisionVue;
import com.fleetpulse.livraison.Model.Livraison;
import com.fleetpulse.livraison.Model.Livreur;
import java.util.Collection;
import java.util.List;

/** Sprint 4 : dispatch par lots, qui remplace l'affectation simple du Sprint 2 bis (conservee si app.dispatch.par-lots=false). */
public interface DispatchService {
    /** Publie apres validation : DiffusionTempsReel previent le coursier qu'une offre l'attend. */
    record OffreProposee(String livreurEmail, Long offreId, Long commandeId) { }

    void commandePrete(Livraison commande);

    void livreurDisponible(Livreur livreur, Collection<Long> zoneIds);

    void livreurIndisponible(Livreur livreur);

    CycleVue cycle();

    List<OffreVue> offres(String email);

    LotVue accepter(String email, Long offreId);

    void refuser(String email, Long offreId, RefusOffreRequest r);

    List<LotVue> lotsEnCours(String email);

    SupervisionVue supervision();

    SupervisionVue forcer(String email, Long commandeId, ForcerRequest r);
}

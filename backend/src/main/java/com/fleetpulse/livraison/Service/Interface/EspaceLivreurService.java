package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.EspaceLivreurDto.CollecteRequest;
import com.fleetpulse.livraison.Dto.EspaceLivreurDto.DisponibiliteRequest;
import com.fleetpulse.livraison.Dto.EspaceLivreurDto.DisponibiliteVue;
import com.fleetpulse.livraison.Dto.EspaceLivreurDto.MissionVue;
import java.util.List;

/** Espace du coursier (US-2B8) : se declarer disponible ou non, consulter ses missions de collecte. */
public interface EspaceLivreurService {
    DisponibiliteVue disponibilite(String email);

    DisponibiliteVue changerDisponibilite(String email, DisponibiliteRequest r);

    List<MissionVue> missions(String email);

    List<MissionVue> missionsLivrees(String email);

    MissionVue mission(String email, Long id);

    MissionVue confirmerCollecte(String email, Long id, CollecteRequest r);
}

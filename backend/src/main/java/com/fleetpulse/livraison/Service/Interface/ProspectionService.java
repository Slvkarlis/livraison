package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.ProspectDto.ChangementStatut;
import com.fleetpulse.livraison.Dto.ProspectDto.ImportRequest;
import com.fleetpulse.livraison.Dto.ProspectDto.ImportVue;
import com.fleetpulse.livraison.Dto.ProspectDto.LigneProspection;
import com.fleetpulse.livraison.Dto.ProspectDto.ProspectVue;
import com.fleetpulse.livraison.Model.Zone;
import com.fleetpulse.livraison.Model.enums.StatutProspect;
import java.util.List;

/** Prospection automatisee (Sprint 8). */
public interface ProspectionService {
    ImportVue importer(ImportRequest r);

    int ajouterDecouverts(List<ClientOverpass.CommerceOsm> commerces, Zone zone, Long decouverteId);

    int rafraichirCoordonnees(List<ClientOverpass.CommerceOsm> commerces);

    String dernierModeleScore();

    int scorer();

    List<ProspectVue> liste(StatutProspect statut);

    ProspectVue changerStatut(Long id, ChangementStatut r);

    List<LigneProspection> jeuProspection();
}

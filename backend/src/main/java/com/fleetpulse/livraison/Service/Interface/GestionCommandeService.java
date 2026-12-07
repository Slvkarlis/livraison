package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.GestionCommandeDto.MotifRequest;
import com.fleetpulse.livraison.Dto.GestionCommandeDto.RemiseManuelleRequest;
import com.fleetpulse.livraison.Dto.GestionCommandeDto.SuiviResponsable;

/** US-311 : le responsable intervient sur une commande bloquee. */
public interface GestionCommandeService {
    SuiviResponsable suivi(Long id);

    SuiviResponsable annuler(String email, Long id, MotifRequest r);

    SuiviResponsable validerCollecte(String email, Long id, MotifRequest r);

    SuiviResponsable validerRemise(String email, Long id, RemiseManuelleRequest r);
}

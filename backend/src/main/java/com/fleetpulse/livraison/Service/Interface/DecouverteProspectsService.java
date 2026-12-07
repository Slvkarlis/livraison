package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.ProspectDto.DecouverteVue;
import com.fleetpulse.livraison.Dto.ProspectDto.EtatDecouverte;
import com.fleetpulse.livraison.Model.DecouverteProspects.Declencheur;

/** Decouverte automatique des prospects. */
public interface DecouverteProspectsService {
    DecouverteVue lancer(Declencheur declencheur);

    void lancerSiLibre(Declencheur declencheur);

    boolean enRetard();

    EtatDecouverte etat();
}

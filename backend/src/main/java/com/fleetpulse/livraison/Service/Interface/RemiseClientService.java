package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.RemiseDto.CodeRemiseEnvoye;
import com.fleetpulse.livraison.Dto.RemiseDto.QrRemiseVue;

/** Cote client de la remise : QR dynamique (US-305) et renvoi du code de secours (US-310), seulement colis en route. */
public interface RemiseClientService {
    QrRemiseVue qr(String email, Long id);

    CodeRemiseEnvoye renvoyerCode(String email, Long id);
}

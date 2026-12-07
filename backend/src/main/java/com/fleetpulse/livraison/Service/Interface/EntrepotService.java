package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.EntrepotDto.EchantillonEta;
import com.fleetpulse.livraison.Dto.EntrepotDto.EvenementVue;
import com.fleetpulse.livraison.Dto.EntrepotDto.ExportEntrepot;
import com.fleetpulse.livraison.Model.enums.TypeEvenement;
import java.time.Instant;
import java.util.List;

/** US-401 : entrepot de donnees alimentant les modeles d'IA. */
public interface EntrepotService {
    void enregistrer(TypeEvenement type, Long commandeId, Long livreurId, Long zoneId, Long lotId, Double valeur, String code,
            String details);

    List<EvenementVue> evenements(Instant depuis, TypeEvenement type, Integer limite);

    List<EchantillonEta> jeuEta(Instant depuis);

    ExportEntrepot exporter(Instant depuis);
}

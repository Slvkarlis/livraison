package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.FinanceDto.EcritureVue;
import com.fleetpulse.livraison.Dto.FinanceDto.FinanceCommandeVue;
import com.fleetpulse.livraison.Model.FinanceCommande;
import com.fleetpulse.livraison.Model.Livraison;
import com.fleetpulse.livraison.Model.enums.TypeEcriture;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/** US-501 / US-503 : comptabilisation d'une commande a sa livraison. */
public interface ComptabiliteService {
    FinanceCommande comptabiliser(Livraison c);

    void ecrire(TypeEcriture type, BigDecimal montant, Long commandeId, Long partenaireId, Long livreurId, Long depotId,
            Long closingId, String libelle, Instant date);

    List<EcritureVue> ecritures(Long commandeId, Long partenaireId, Long livreurId, TypeEcriture type, Instant depuis,
            Integer limite);

    FinanceCommandeVue detail(Long commandeId);
}

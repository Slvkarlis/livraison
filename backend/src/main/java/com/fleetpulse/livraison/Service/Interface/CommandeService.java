package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.LivraisonResponse;
import com.fleetpulse.livraison.Dto.MarketplaceDto.AnnulationRequest;
import com.fleetpulse.livraison.Dto.MarketplaceDto.DevisVue;
import com.fleetpulse.livraison.Dto.MarketplaceDto.PanierRequest;
import java.util.List;

/** Commandes du client : devis, creation, historique et annulation. */
public interface CommandeService {
    DevisVue devis(String email, PanierRequest r);

    LivraisonResponse commander(String email, PanierRequest r);

    List<com.fleetpulse.livraison.Dto.CommandePartenaireDto.HistoriqueVue> historique(String email, Long id);

    LivraisonResponse annuler(String email, Long id, AnnulationRequest r);
}

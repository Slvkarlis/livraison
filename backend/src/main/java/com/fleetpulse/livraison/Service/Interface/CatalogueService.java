package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.MarketplaceDto.CommerceRequest;
import com.fleetpulse.livraison.Dto.MarketplaceDto.CommerceVue;
import com.fleetpulse.livraison.Dto.MarketplaceDto.ProduitRequest;
import com.fleetpulse.livraison.Dto.MarketplaceDto.ProduitVue;
import com.fleetpulse.livraison.Dto.MarketplaceDto.VitrineRequest;
import com.fleetpulse.livraison.Model.AdresseLivraison;
import com.fleetpulse.livraison.Model.Partenaire;
import java.util.List;

/** Vitrine et produits du commerce, recherche des commerces par le client. */
public interface CatalogueService {
    Partenaire titulaire(String email);

    CommerceVue moi(String email);

    CommerceVue ouverture(String email, CommerceRequest r);

    CommerceVue modifierVitrine(String email, VitrineRequest r);

    List<ProduitVue> mesProduits(String email);

    ProduitVue enregistrer(String email, Long id, ProduitRequest r);

    List<CommerceVue> rechercher(String email, Long adresseId, String categorie, String recherche);

    List<ProduitVue> catalogue(String email, Long id, Long adresseId);

    AdresseLivraison adresse(String email, Long id);
}

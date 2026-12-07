package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.QuartierDto.Activation;
import com.fleetpulse.livraison.Dto.QuartierDto.Commerce;
import com.fleetpulse.livraison.Dto.QuartierDto.GroupeAdmin;
import com.fleetpulse.livraison.Dto.QuartierDto.GroupeProche;
import com.fleetpulse.livraison.Dto.QuartierDto.Preference;
import com.fleetpulse.livraison.Dto.QuartierDto.Statistiques;
import com.fleetpulse.livraison.Model.GroupeQuartier;
import com.fleetpulse.livraison.Model.Livraison;
import com.fleetpulse.livraison.Model.Lot;
import com.fleetpulse.livraison.Model.Partenaire;
import com.fleetpulse.livraison.Model.enums.StatutLivraison;
import com.fleetpulse.livraison.Service.EstimationArrivee.Point;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Livraison de quartier : groupes de voisins, prix reduit et commerces participants. */
public interface QuartierService {
    record MembreActualise(String email, Long commandeId, StatutLivraison statut) { }

    record GroupeChange(Long groupeId, List<MembreActualise> membres) {
        public GroupeChange(Long groupeId) { this(groupeId, List.of()); }
    }

    boolean autorise(Partenaire p);

    Optional<GroupeQuartier> disponible(Partenaire p, Long zoneId, double lat, double lng, Instant maintenant);

    BigDecimal prixAdhesion(GroupeQuartier g, BigDecimal normal);

    void inscrire(Livraison c, Long groupeAnnonce, BigDecimal normal, BigDecimal annonce, Instant maintenant);

    int fermerExpires(Instant maintenant);

    void securiserLot(Lot lot, Point position, Instant depart);

    List<GroupeProche> proches(String email, Long adresseId);

    Preference preference(String email);

    Preference preference(String email, Preference r);

    Commerce activer(Long id, Activation r);

    List<Commerce> commerces();

    List<GroupeAdmin> lister();

    Statistiques statistiques();
}

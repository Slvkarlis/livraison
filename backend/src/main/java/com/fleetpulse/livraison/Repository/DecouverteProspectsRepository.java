package com.fleetpulse.livraison.Repository;

import com.fleetpulse.livraison.Model.DecouverteProspects;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DecouverteProspectsRepository extends JpaRepository<DecouverteProspects, Long> {
    Optional<DecouverteProspects> findTopByOrderByDebutDesc();
    Optional<DecouverteProspects> findTopByStatutInOrderByDebutDesc(List<DecouverteProspects.Statut> statuts);
    List<DecouverteProspects> findTop8ByOrderByDebutDesc();
    List<DecouverteProspects> findAllByStatut(DecouverteProspects.Statut statut);
}

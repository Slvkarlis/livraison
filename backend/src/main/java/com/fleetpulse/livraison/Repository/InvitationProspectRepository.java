package com.fleetpulse.livraison.Repository;

import com.fleetpulse.livraison.Model.InvitationProspect;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InvitationProspectRepository extends JpaRepository<InvitationProspect, Long> {
    List<InvitationProspect> findAllByProspectIdOrderByEnvoyeLeDesc(Long prospectId);
}

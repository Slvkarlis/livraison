package com.fleetpulse.livraison.Repository;

import com.fleetpulse.livraison.Model.MeteoJour;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MeteoJourRepository extends JpaRepository<MeteoJour, LocalDate> {
    List<MeteoJour> findAllByJourBetween(LocalDate debut, LocalDate fin);
}

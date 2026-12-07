package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.AssignVehiculeRequest;
import com.fleetpulse.livraison.Dto.CreateLivreurRequest;
import com.fleetpulse.livraison.Dto.CreateVehiculeRequest;
import com.fleetpulse.livraison.Dto.LivreurResponse;
import com.fleetpulse.livraison.Dto.VehiculeResponse;
import java.util.List;
import java.util.Optional;

/** Gestion des coursiers par le responsable : liste, creation, modification, activation. */
public interface AdminService {
    class DuplicateDataException extends RuntimeException {
    }

    List<LivreurResponse> listLivreurs();

    LivreurResponse createLivreur(CreateLivreurRequest request);

    Optional<LivreurResponse> updateLivreur(Long id, CreateLivreurRequest request);

    boolean deactivateLivreur(Long id);

    boolean activateLivreur(Long id);

    List<VehiculeResponse> listVehicules();

    Optional<VehiculeResponse> findVehicule(Long id);

    VehiculeResponse createVehicule(CreateVehiculeRequest request);

    Optional<VehiculeResponse> updateVehicule(Long id, CreateVehiculeRequest request);

    boolean deactivateVehicule(Long id);

    boolean activateVehicule(Long id);

    Optional<LivreurResponse> assignVehicule(Long livreurId, AssignVehiculeRequest request);

    boolean unassignVehicule(Long livreurId);
}

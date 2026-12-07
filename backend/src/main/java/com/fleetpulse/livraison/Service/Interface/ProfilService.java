package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.ProfilResponse;
import java.util.Optional;

/** Profil de l'utilisateur connecte. */
public interface ProfilService {
    Optional<ProfilResponse> findByEmail(String email);
}

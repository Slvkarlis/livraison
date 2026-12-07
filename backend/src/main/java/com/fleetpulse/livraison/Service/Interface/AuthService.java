package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.CandidatureLivreurRequest;
import com.fleetpulse.livraison.Dto.CompteResponse;
import com.fleetpulse.livraison.Dto.DemandeCodeRequest;
import com.fleetpulse.livraison.Dto.DemandeReinitialisationRequest;
import com.fleetpulse.livraison.Dto.InscriptionPartenaireRequest;
import com.fleetpulse.livraison.Dto.InscriptionTelephoneRequest;
import com.fleetpulse.livraison.Dto.LoginRequest;
import com.fleetpulse.livraison.Dto.LoginResponse;
import com.fleetpulse.livraison.Dto.RefreshRequest;
import com.fleetpulse.livraison.Dto.ReinitialisationRequest;
import com.fleetpulse.livraison.Dto.SignupRequest;
import org.springframework.http.HttpStatus;

/** Connexion, inscription et renouvellement de session. */
public interface AuthService {
    LoginResponse login(LoginRequest request);

    LoginResponse login(LoginRequest request, String ip);

    LoginResponse rafraichir(RefreshRequest request);

    void deconnecter(RefreshRequest request);

    HttpStatus signup(SignupRequest request);

    void demanderCodeInscription(DemandeCodeRequest request);

    LoginResponse inscrireParTelephone(InscriptionTelephoneRequest request);

    CompteResponse inscrirePartenaire(InscriptionPartenaireRequest request);

    CompteResponse candidaterLivreur(CandidatureLivreurRequest request);

    void demanderReinitialisation(DemandeReinitialisationRequest request);

    void reinitialiserMotDePasse(ReinitialisationRequest request);
}

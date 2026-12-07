package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.CompteResponse;
import com.fleetpulse.livraison.Dto.CreateResponsableRequest;
import com.fleetpulse.livraison.Dto.DossierRequest;
import com.fleetpulse.livraison.Model.Utilisateur;
import com.fleetpulse.livraison.Model.enums.Role;
import com.fleetpulse.livraison.Model.enums.StatutCompte;
import java.util.List;
import org.springframework.security.core.Authentication;

/** Cycle de vie des comptes : decisions du Responsable sur les dossiers (US-105, US-106), suspension et reactivation avec motif (US-109), comptes Responsable par sous-role (US-103), correction d'un dossier par son auteur. */
public interface CompteService {
    /** Compte inexistant (404). */
    class CompteIntrouvableException extends RuntimeException {
    }

    /** Changement de statut impossible depuis le statut actuel (409). */
    class TransitionInvalideException extends RuntimeException {
        public TransitionInvalideException(String message) {
            super(message);
        }
    }

    /** Email ou telephone deja utilise par un autre compte (409). */
    class DonneeDejaUtiliseeException extends RuntimeException {
        public DonneeDejaUtiliseeException(String message) {
            super(message);
        }
    }

    List<CompteResponse> lister(Role role, StatutCompte statut);

    List<CompteResponse> dossiersOuverts();

    CompteResponse detail(Long id);

    CompteResponse valider(Long id);

    CompteResponse refuser(Long id, String motif);

    CompteResponse demanderComplement(Long id, String motif);

    CompteResponse suspendre(Long id, String motif, Authentication auteur);

    CompteResponse reactiver(Long id, String motif, Authentication auteur);

    CompteResponse creerResponsable(CreateResponsableRequest request);

    CompteResponse monDossier(String email);

    CompteResponse corrigerDossier(String email, DossierRequest request);

    String verifierIdentite(String nom, String prenom, String email, String motDePasse);

    void verifierDisponibilite(String email, String telephone);

    void verifierDossier(Utilisateur utilisateur);

    void remplirIdentite(Utilisateur utilisateur, String nom, String prenom, String email, String telephone, String motDePasse);
}

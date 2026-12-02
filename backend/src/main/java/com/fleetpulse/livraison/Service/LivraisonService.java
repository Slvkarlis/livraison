package com.fleetpulse.livraison.Service;

import com.fleetpulse.livraison.Dto.LivraisonResponse;
import com.fleetpulse.livraison.Model.enums.StatutLivraison;
import com.fleetpulse.livraison.Repository.LivraisonRepository;
import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// Les commandes sont creees par CommandeService (catalogue, paiement a la livraison uniquement).
@Service
public class LivraisonService {
    @Autowired
    private LivraisonRepository livraisonRepository;

    /** Fenetre de la vue responsable : l'historique complet (plusieurs milliers de commandes) prenait pres d'une minute. */
    static final int JOURS_VUE_RESPONSABLE = 7;
    static final java.util.Set<StatutLivraison> TERMINEES = java.util.EnumSet.of(StatutLivraison.LIVREE, StatutLivraison.ECHEC,
            StatutLivraison.RETOURNEE, StatutLivraison.REFUSEE, StatutLivraison.ANNULEE);

    @Transactional(readOnly = true)
    /** Commandes des 7 derniers jours et toutes les commandes encore en cours, de la plus recente a la plus ancienne. */
    public List<LivraisonResponse> listAll() {
        return livraisonRepository.recentesOuEnCours(java.time.Instant.now().minus(java.time.Duration.ofDays(JOURS_VUE_RESPONSABLE)), TERMINEES).stream()
                .map(LivraisonResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public List<LivraisonResponse> listForClient(String clientEmail) {
        return livraisonRepository.findAllByClientEmailOrderByDateCreationDesc(clientEmail).stream()
                .map(LivraisonResponse::from).toList();
    }
}

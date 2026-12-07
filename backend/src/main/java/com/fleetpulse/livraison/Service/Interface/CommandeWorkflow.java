package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Model.Livraison;
import com.fleetpulse.livraison.Model.Utilisateur;
import com.fleetpulse.livraison.Model.enums.StatutLivraison;

/** Seul point de changement du statut d'une commande. */
public interface CommandeWorkflow {
    void creer(Livraison commande, Utilisateur acteur);

    void transition(Livraison commande, StatutLivraison cible, Utilisateur acteur, String motif);

    void noter(Livraison commande, Utilisateur acteur, String motif);
}

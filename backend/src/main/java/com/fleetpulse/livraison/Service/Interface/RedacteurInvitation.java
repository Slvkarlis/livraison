package com.fleetpulse.livraison.Service.Interface;

/** Propose l'email d'invitation d'un commerce : redige par Gemini (API Google, offre gratuite), sinon modele standard. */
public interface RedacteurInvitation {
    /** source : IA ou MODELE. modele : nom du modele d'IA. avertissement : pourquoi l'IA n'a pas servi. */
    record Brouillon(String sujet, String message, String source, String modele, String avertissement) { }

    Brouillon rediger(String nom, String categorie, String zone);
}

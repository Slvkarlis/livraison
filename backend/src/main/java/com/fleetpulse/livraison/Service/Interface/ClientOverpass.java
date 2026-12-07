package com.fleetpulse.livraison.Service.Interface;

import java.util.List;

/** Commerces d'une emprise geographique, lus sur OpenStreetMap par l'API Overpass (gratuite, sans cle). */
public interface ClientOverpass {
    /**
     * Un commerce trouve. nom vide si l'objet OSM n'a pas de nom. telephone, siteWeb et horaires : coordonnees
     * publiques du commerce saisies dans OpenStreetMap (null si absentes) ; siteWeb ne garde que http(s).
     */
    record CommerceOsm(String osmId, String nom, String categorie, String adresse, double latitude, double longitude,
                              String telephone, String siteWeb, String horaires) {
        public CommerceOsm(String osmId, String nom, String categorie, String adresse, double latitude, double longitude) {
            this(osmId, nom, categorie, adresse, latitude, longitude, null, null, null);
        }
    }

    boolean actif();

    List<CommerceOsm> commerces(double sud, double ouest, double nord, double est);
}

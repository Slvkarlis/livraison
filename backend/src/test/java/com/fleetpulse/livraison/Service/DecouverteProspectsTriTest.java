package com.fleetpulse.livraison.Service;

import static com.fleetpulse.livraison.Injection.injecter;
import static org.junit.jupiter.api.Assertions.*;

import com.fleetpulse.livraison.Model.Zone;
import com.fleetpulse.livraison.Service.Interface.ClientOverpass.CommerceOsm;
import com.fleetpulse.livraison.Service.InterfaceImpl.ClientOverpassImpl;
import com.fleetpulse.livraison.Service.InterfaceImpl.DecouverteProspectsServiceImpl.Repere;
import com.fleetpulse.livraison.Service.InterfaceImpl.DecouverteProspectsServiceImpl;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.locationtech.jts.geom.Coordinate;
import org.locationtech.jts.geom.GeometryFactory;

/** Decouverte automatique : lecture de la reponse OpenStreetMap et tri des commerces trouves (sans reseau). */
class DecouverteProspectsTriTest {

    static Zone zone() {
        Zone z = new Zone();
        z.setNom("Zone test");
        GeometryFactory g = new GeometryFactory();
        z.definirPolygone(g.createPolygon(new Coordinate[] {
                new Coordinate(10.0, 36.0), new Coordinate(10.1, 36.0), new Coordinate(10.1, 36.1), new Coordinate(10.0, 36.1), new Coordinate(10.0, 36.0) }));
        return z;
    }

    static CommerceOsm c(String osm, String nom, double lat, double lng) { return new CommerceOsm(osm, nom, "RESTAURANT", null, lat, lng); }

    @Test void lectureOverpassNoeudsEtCentresDesChemins() {
        String corps = """
                {"elements":[
                 {"type":"node","id":1,"lat":36.05,"lon":10.05,"tags":{"name":"Boulangerie Lumière","shop":"bakery","addr:street":"Rue de Rome","addr:housenumber":"12","addr:city":"Tunis"}},
                 {"type":"way","id":2,"center":{"lat":36.06,"lon":10.06},"tags":{"name:fr":"Café du Port","name":"مقهى","amenity":"cafe"}},
                 {"type":"node","id":3,"lat":36.07,"lon":10.07,"tags":{"amenity":"pharmacy"}},
                 {"type":"relation","id":4,"tags":{"name":"Sans centre","shop":"supermarket"}}
                ]}""";
        List<CommerceOsm> l = injecter(new ClientOverpassImpl(), "urls", "http://127.0.0.1:1", "delaiMs", 1000, "reessaiMs", 0).lire(corps);
        assertEquals(3, l.size(), "la relation sans coordonnées est ignorée");
        assertEquals(new CommerceOsm("node/1", "Boulangerie Lumière", "BOULANGERIE", "12 Rue de Rome, Tunis", 36.05, 10.05), l.get(0));
        assertEquals("Café du Port", l.get(1).nom(), "le nom français est préféré");
        assertEquals("way/2", l.get(1).osmId());
        assertEquals("RESTAURANT", l.get(1).categorie());
        assertEquals("", l.get(2).nom());
        assertEquals("PHARMACIE", l.get(2).categorie());
    }

    @Test void coordonneesPubliquesDuCommerce() {
        String corps = """
                {"elements":[
                 {"type":"node","id":1,"lat":36.05,"lon":10.05,"tags":{"name":"A","shop":"bakery","phone":"+216 71 000 000;+216 98 000 000","website":"boulangerie-a.tn","opening_hours":"Mo-Sa 06:00-20:00"}},
                 {"type":"node","id":2,"lat":36.05,"lon":10.05,"tags":{"name":"B","amenity":"cafe","contact:phone":"71 111 111","contact:website":"https://cafe-b.tn/menu"}},
                 {"type":"node","id":3,"lat":36.05,"lon":10.05,"tags":{"name":"C","amenity":"cafe","website":"javascript:alert(1)"}}
                ]}""";
        List<CommerceOsm> l = injecter(new ClientOverpassImpl(), "urls", "http://127.0.0.1:1", "delaiMs", 1000, "reessaiMs", 0).lire(corps);
        assertEquals("+216 71 000 000", l.get(0).telephone(), "premier numéro seulement");
        assertEquals("https://boulangerie-a.tn", l.get(0).siteWeb(), "domaine nu complété en https");
        assertEquals("Mo-Sa 06:00-20:00", l.get(0).horaires());
        assertEquals("71 111 111", l.get(1).telephone());
        assertEquals("https://cafe-b.tn/menu", l.get(1).siteWeb());
        assertNull(l.get(1).horaires());
        assertNull(l.get(2).siteWeb(), "seuls les liens http(s) sont gardés");
        assertNull(l.get(2).telephone());
    }

    @Test void requeteCouvreLesCategoriesDuNotebook() {
        String q = ClientOverpassImpl.requete(36.0, 10.0, 36.1, 10.1);
        assertTrue(q.startsWith("[out:json][timeout:60][bbox:36.000000,10.000000,36.100000,10.100000];"));
        assertTrue(q.contains("nwr[\"amenity\"~\"^(cafe|fast_food|ice_cream|pharmacy|restaurant)$\"];"));
        assertTrue(q.contains("bakery") && q.contains("supermarket") && q.endsWith("out center tags;"));
    }

    @Test void normalisationDesNoms() {
        assertEquals("patisserie elamel", DecouverteProspectsServiceImpl.normaliser("  Pâtisserie  Él-Amel "));
        assertEquals(DecouverteProspectsServiceImpl.normaliser("Café du Port"), DecouverteProspectsServiceImpl.normaliser("CAFE DU PORT"));
    }

    @Test void triNouveauxDoublonsPartenairesSansNomHorsZone() {
        Set<String> osmConnus = new HashSet<>(Set.of("node/9"));
        List<Repere> connus = new ArrayList<>(List.of(new Repere("pizzeria test", 36.07, 10.07)));
        List<Repere> partenaires = List.of(new Repere("chez amira", 36.08, 10.08), new Repere("autre enseigne", 36.09, 10.09));
        var tri = DecouverteProspectsServiceImpl.trier(List.of(
                c("node/1", "Boulangerie Lumière", 36.05, 10.05),     // nouveau
                c("node/1", "Boulangerie Lumière", 36.05, 10.05),     // meme objet renvoye deux fois
                c("node/9", "Déjà importé", 36.02, 10.02),            // objet OSM deja connu
                c("node/3", "Pizzeria TEST", 36.0702, 10.0702),       // meme nom a ~28 m d'un prospect importe a la main
                c("node/4", "Chez Amira", 36.0803, 10.0801),          // partenaire, meme nom a ~35 m
                c("node/5", "Kiosque", 36.09005, 10.09005),           // a ~7 m d'un partenaire, autre nom
                c("node/6", "", 36.03, 10.03),                        // sans nom
                c("node/7", "Hors zone", 37.5, 11.5),                 // hors du polygone
                c("node/8", "Pizzeria Test", 36.04, 10.04)            // meme nom, mais a plus de 3 km : autre commerce
        ), zone(), osmConnus, connus, partenaires);
        assertEquals(List.of("node/1", "node/8"), tri.nouveaux().stream().map(CommerceOsm::osmId).toList());
        assertEquals(8, tri.dansZone());
        assertEquals(3, tri.doublons());
        assertEquals(2, tri.dejaPartenaires());
        assertEquals(1, tri.sansNom());
        assertTrue(osmConnus.contains("node/8"), "les nouveaux sont connus pour les zones suivantes");
    }
}

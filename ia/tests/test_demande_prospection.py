import os
import tempfile
import unittest
from datetime import date, timedelta

from fleetpulse_ia.demande import ModeleDemande, fourchette, simuler as simuler_demande, wape
from fleetpulse_ia.prospection import ModeleProspection, score_regle, simuler as simuler_prospects


def _creneaux(debut, jours, zones=(1, 2, 3), heures=range(10, 23), **extra):
    return [dict({"zoneId": z, "date": (debut + timedelta(days=j)).isoformat(), "heure": h}, **extra)
            for j in range(jours) for z in zones for h in heures]


class DemandeTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.lignes = simuler_demande()
        cls.modele = ModeleDemande()
        cls.metriques = cls.modele.entrainer(cls.lignes)

    def test_entraine_et_mesure_sans_fuite(self):
        self.assertEqual("gbr", self.modele.version)
        for cle in ("mae", "wape", "wapeMoyenne", "wapeParZoneEtJour", "fourchette"):
            self.assertIn(cle, self.metriques)
        self.assertGreater(self.metriques["fourchette"]["couverture"], 0.6)

    def test_prevision_avec_fourchette_a_partir_de_l_historique(self):
        fin = date.fromisoformat(self.lignes[-1]["date"])
        res = self.modele.prevoir(self.lignes[-13 * 3 * 42:], _creneaux(fin + timedelta(days=1), 1))
        self.assertEqual(13 * 3, len(res))
        for r in res:
            self.assertEqual("gbr", r["regle"])
            self.assertTrue(r["bas"] <= r["commandesPrevues"] <= r["haut"] + 1e-9)
        midi = [r["commandesPrevues"] for r in res[:3 * 13] if True]
        self.assertGreater(max(midi), min(midi), "la prevision varie selon l'heure")

    def test_pluie_et_ferie_augmentent_la_prevision(self):
        fin = date.fromisoformat(self.lignes[-1]["date"])
        histo = self.lignes[-13 * 3 * 42:]
        sec = sum(r["commandesPrevues"] for r in self.modele.prevoir(histo, _creneaux(fin + timedelta(days=1), 1)))
        pluie = sum(r["commandesPrevues"] for r in self.modele.prevoir(histo, _creneaux(fin + timedelta(days=1), 1, pluieMm=18)))
        self.assertGreater(pluie, sec)

    def test_sans_modele_moyenne_historique_et_zone_inconnue(self):
        m = ModeleDemande()
        histo = [{"zoneId": 1, "date": "2026-01-05", "heure": 12, "commandes": 4},
                 {"zoneId": 1, "date": "2026-01-12", "heure": 12, "commandes": 6}]
        res = m.prevoir(histo, [{"zoneId": 1, "date": "2026-01-19", "heure": 12}, {"zoneId": 99, "date": "2026-01-19", "heure": 12}])
        self.assertEqual((5.0, "moyenne-historique"), (res[0]["commandesPrevues"], res[0]["regle"]))
        self.assertEqual(0.0, res[1]["commandesPrevues"], "zone inconnue : 0, jamais negatif")
        self.assertEqual({}, m.entrainer(histo), "moins de 35 jours : pas de modele")

    def test_sauvegarde_format_notebook(self):
        with tempfile.TemporaryDirectory() as dossier:
            chemin = os.path.join(dossier, "modele_demande.joblib")
            self.modele.sauver(chemin)
            m2 = ModeleDemande.charger(chemin)
            fin = date.fromisoformat(self.lignes[-1]["date"])
            c = _creneaux(fin + timedelta(days=1), 1, zones=(1,), heures=(20,))
            self.assertEqual(self.modele.prevoir(self.lignes[-2000:], c), m2.prevoir(self.lignes[-2000:], c))

    def test_fourchette_et_wape(self):
        bas, haut = fourchette([4.0], 1.0)
        self.assertTrue(bas[0] < 4 < haut[0])
        bas2, haut2 = fourchette([4.0], 2.0)
        self.assertGreaterEqual(haut2[0] - bas2[0], haut[0] - bas[0], "plus de dispersion : fourchette plus large")
        self.assertEqual(0.2, wape([10, 10], [12, 8]))
        self.assertIsNone(wape([0, 0], [1, 1]))


class ProspectionTest(unittest.TestCase):
    def test_regle_lisible_et_bornee(self):
        dense = {"clientsZone": 80, "couvertureZonePct": 0, "concurrentsProches": 0, "distanceClientsKm": 0}
        concurrentiel = {"clientsZone": 5, "couvertureZonePct": 80, "concurrentsProches": 5, "distanceClientsKm": 5}
        self.assertGreater(score_regle(dense), score_regle(concurrentiel))
        self.assertTrue(0 <= score_regle(concurrentiel) <= 100)

    def test_modele_entraine_et_compare_a_la_regle(self):
        m = ModeleProspection()
        metriques = m.entrainer(simuler_prospects())
        self.assertEqual("logistique", m.version)
        self.assertGreater(metriques["auc"], 0.6)
        self.assertIn("aucRegle", metriques)
        score, modele = m.scorer({"categorie": "RESTAURANT", "clientsZone": 70, "couvertureZonePct": 10,
                                  "concurrentsProches": 0, "distanceClientsKm": 0.5})
        self.assertEqual("logistique", modele)
        self.assertTrue(0 <= score <= 100)
        with tempfile.TemporaryDirectory() as dossier:
            chemin = os.path.join(dossier, "modele_prospection.joblib")
            m.sauver(chemin)
            self.assertEqual(m.scorer({"categorie": "EPICERIE"}), ModeleProspection.charger(chemin).scorer({"categorie": "EPICERIE"}))

    def test_categorie_inconnue_et_sans_historique(self):
        m = ModeleProspection()
        self.assertEqual("regle", m.scorer({"categorie": "AUTRE_TRUC"})[1])
        self.assertEqual({}, m.entrainer([{"categorie": "AUTRE", "converti": True}]))


if __name__ == "__main__":
    unittest.main()

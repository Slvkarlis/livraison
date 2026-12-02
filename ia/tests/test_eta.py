import os
import tempfile
import unittest

from fleetpulse_ia.eta import MIN_ECHANTILLONS, Caracteristiques, ModeleEta, regle_trajet_min, simuler


class TestEta(unittest.TestCase):
    def test_regles_sans_entrainement(self):
        m = ModeleEta()
        c = Caracteristiques(3, 10, 1.4, 20, 12, 2)
        preparation, trajet, version = m.predire(c)
        self.assertEqual((preparation, version), (10, "regles"))
        self.assertAlmostEqual(trajet, regle_trajet_min(c), places=2)
        self.assertIsNone(m.predire_avec_marge(c)[2], "pas de marge calibree sans modele : le backend garde sa regle")

    def test_apprentissage_controle_honnete_et_marge(self):
        m = ModeleEta()
        metriques = m.entrainer(simuler(1500, graine=1))
        self.assertEqual(m.version, "gbr")
        total = metriques["maeMinutes"]["total"]
        self.assertLess(total["modele"], total["regle"], "sur les commandes recentes, le modele bat la regle")
        self.assertGreater(metriques["promesse"]["couverture"], 0.65)
        _, _, marge, _ = m.predire_avec_marge(Caracteristiques(3, 15, 2.0, 20, 20, 6))
        self.assertGreater(marge, 0)

    def test_la_pluie_rallonge_le_trajet(self):
        m = ModeleEta()
        m.entrainer(simuler(1500, graine=2))
        sec = m.predire(Caracteristiques(3, 15, 4.0, 20, 15, 3, 1, 0.0))[1]
        mouille = m.predire(Caracteristiques(3, 15, 4.0, 20, 15, 3, 1, 18.0))[1]
        self.assertGreater(mouille, sec)

    def test_trop_peu_de_donnees_reste_aux_regles(self):
        m = ModeleEta()
        m.entrainer(simuler(MIN_ECHANTILLONS - 1))
        self.assertEqual(m.version, "regles")

    def test_sauvegarde_au_format_notebook_et_rechargement(self):
        m = ModeleEta()
        m.entrainer(simuler(400))
        with tempfile.TemporaryDirectory() as dossier:
            chemin = os.path.join(dossier, "modele_eta.joblib")
            m.sauver(chemin)
            c = Caracteristiques(3, 15, 2.0, 20, 13, 5)
            self.assertEqual(ModeleEta.charger(chemin).predire_avec_marge(c), m.predire_avec_marge(c))

    def test_caracteristiques_incompatibles_refusees(self):
        with self.assertRaises(ValueError):
            ModeleEta.depuis_paquet({"caracteristiques": {"preparation": ["annonce"], "trajet": ["distance"]}})


if __name__ == "__main__":
    unittest.main()

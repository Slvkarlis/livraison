"""US-802 : score de potentiel des commerces prospects (0-100).

Meme algorithme et meme format (.joblib) que le notebook ia/notebooks/FleetPulse_Prospection.ipynb :
regression logistique (variables standardisees + categorie en indicatrices) apprise sur les prospects dont l'issue est
connue (INSCRIT = 1, REFUSE = 0), evaluee par validation croisee contre la regle lisible du back-office.

Sans historique suffisant (40 prospects, les deux issues, 5 au moins de chaque), le score est la regle lisible,
identique a ProspectionService.java : base 50 + clients de la zone + zone peu couverte - concurrence - distance.
"""
import datetime
import pickle
import random

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

MIN_LIGNES = 40
CATEGORIES = ["BOULANGERIE", "RESTAURANT", "EPICERIE", "PHARMACIE", "AUTRE"]
NUM = ["clientsZone", "couvertureZonePct", "concurrentsProches", "distanceClientsKm"]
COLONNES = NUM + [f"cat_{c.lower()}" for c in CATEGORIES[:-1]]     # AUTRE = reference


def score_regle(p):
    """Score lisible 0-100 utilise sans modele entraine."""
    s = 50.0
    s += min(20.0, float(p.get("clientsZone") or 0) / 5)
    s += max(0.0, 20.0 - float(p.get("couvertureZonePct") or 0) / 5)
    s -= min(25.0, 5.0 * float(p.get("concurrentsProches") or 0))
    s -= min(10.0, 2.0 * float(p.get("distanceClientsKm") or 0))
    return round(max(0.0, min(100.0, s)), 1)


def _categorie(p):
    c = str(p.get("categorie") or "AUTRE").upper()
    return c if c in CATEGORIES else "AUTRE"


def _x(lignes):
    d = pd.DataFrame(lignes)
    x = pd.DataFrame({c: pd.to_numeric(d[c], errors="coerce").fillna(0).astype(float) if c in d else 0.0 for c in NUM}, index=d.index)
    cats = d.apply(_categorie, axis=1) if len(d) else pd.Series(dtype=str)
    for c in CATEGORIES[:-1]:
        x[f"cat_{c.lower()}"] = (cats == c).astype(float)
    return x[COLONNES]


def _precision_top(y, score, k=10):
    ordre = np.argsort(-np.asarray(score))[:k]
    return round(float(np.asarray(y)[ordre].mean()), 3)


class ModeleProspection:
    def __init__(self):
        self.modele = None
        self.version = "regle"
        self.metriques = {}

    def entrainer(self, lignes, graine=7):
        lignes = [l for l in lignes if l.get("converti") is not None]
        y = np.array([1 if l["converti"] else 0 for l in lignes])
        if len(lignes) < MIN_LIGNES or min(y.sum(), len(y) - y.sum()) < 5:
            return dict(self.metriques)
        x = _x(lignes)
        modele = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000, class_weight="balanced"))
        cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=graine)
        proba = cross_val_predict(modele, x, y, cv=cv, method="predict_proba")[:, 1]
        regle = np.array([score_regle(l) for l in lignes])
        self.metriques = {"lignes": len(lignes), "inscrits": int(y.sum()), "sklearn": sklearn.__version__,
                          "auc": round(float(roc_auc_score(y, proba)), 3), "aucRegle": round(float(roc_auc_score(y, regle)), 3),
                          "precisionTop10": _precision_top(y, proba), "precisionTop10Regle": _precision_top(y, regle)}
        self.modele = modele.fit(x, y)
        self.version = "logistique"
        return dict(self.metriques)

    def scorer(self, p):
        """(score 0-100, modele) : probabilite d'inscription x 100, ou la regle lisible."""
        if self.modele is None:
            return score_regle(p), "regle"
        return round(100 * float(self.modele.predict_proba(_x([p]))[0][1]), 1), "logistique"

    # ---------------------------------------------------------------- persistance (format du notebook)
    def paquet(self):
        return {"type": "prospection", "version": 2, "cree_le": datetime.datetime.now().isoformat(timespec="seconds"),
                "colonnes": COLONNES, "categories": CATEGORIES, "modele": self.modele, "metriques": self.metriques}

    def sauver(self, chemin):
        joblib.dump(self.paquet(), chemin)

    @staticmethod
    def depuis_paquet(p):
        if p.get("colonnes") not in (None, COLONNES):
            raise ValueError("modele de prospection : colonnes differentes de celles du service")
        m = ModeleProspection()
        m.modele, m.metriques = p.get("modele"), p.get("metriques") or {}
        m.version = "logistique" if m.modele is not None else "regle"
        return m

    @staticmethod
    def charger(chemin):
        if chemin.endswith(".pkl"):
            with open(chemin, "rb") as f:
                return pickle.load(f)
        return ModeleProspection.depuis_paquet(joblib.load(chemin))


def simuler(n=320, graine=42):
    """Prospects deja contactes, simules : proximite des clients et faible concurrence favorisent l'inscription."""
    import math
    r = random.Random(graine)
    effet = {"RESTAURANT": 0.9, "BOULANGERIE": 0.4, "EPICERIE": 0.0, "PHARMACIE": -0.9, "AUTRE": -1.3}
    lignes = []
    for _ in range(n):
        cat = r.choice(CATEGORIES)
        distance, clients, couverture, conc = r.uniform(0.2, 5), r.randint(5, 80), r.uniform(0, 80), r.randint(0, 6)
        logit = 0.04 * clients - 0.45 * conc - 0.3 * distance - 0.02 * couverture + effet[cat] - 0.4
        lignes.append({"categorie": cat, "distanceClientsKm": round(distance, 2), "clientsZone": clients,
                       "couvertureZonePct": round(couverture, 1), "concurrentsProches": conc,
                       "converti": r.random() < 1 / (1 + math.exp(-logit))})
    return lignes

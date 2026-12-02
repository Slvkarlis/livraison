"""US-406 : ETA predictive = preparation predite + trajet predit, et marge de promesse calibree.

Meme algorithme et meme format de fichier (.joblib) que le notebook ia/notebooks/FleetPulse_ETA.ipynb :
un modele entraine dans Colab se charge tel quel dans le service, et le bouton « Reentrainer » du back-office
(POST /v1/entrainement) produit le meme fichier.

- Deux regresseurs HistGradientBoosting (perte absolue = prediction mediane) : preparation reelle, trajet commerce -> client.
- Ponctualite de chaque commerce = rapport moyen reel / annonce, borne 0,8-1,5 (comme EstimationLivraisonService.java).
- Marge de promesse par calibration conforme : quantile 80 % des ecarts reel - predit sur des commandes mises de cote,
  separement aux heures de pointe et hors pointe. ETA + marge = delai tenu environ 8 fois sur 10.
- Sans modele (pas assez d'historique) : regles (annonce x ponctualite, distance x detour / vitesse de zone).
"""
import datetime
import math
import pickle
import random
from dataclasses import dataclass

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.metrics import mean_absolute_error

from .geo import FACTEUR_DETOUR

MIN_ECHANTILLONS = 30
QUANTILE_PROMESSE = 0.8
X_PREP = ["annonce", "ponctualite", "heure_sin", "heure_cos", "jour", "weekend", "pointe", "pluie_mm"]
X_TRAJET = ["distance", "vitesse", "regle_trajet", "heure_sin", "heure_cos", "jour", "weekend", "pointe", "taille_lot", "pluie_mm"]


@dataclass
class Caracteristiques:
    partenaire_id: int | None
    preparation_annoncee_min: float
    distance_km: float
    vitesse_zone_kmh: float
    heure: int
    jour_semaine: int
    taille_lot: int = 1
    pluie_mm: float = 0.0


def pointe(heure):
    """Heures de repas : trafic plus dense et cuisines plus chargees."""
    return 1.0 if heure in (12, 13, 19, 20, 21) else 0.0


def regle_trajet_min(c):
    return c.distance_km * FACTEUR_DETOUR / max(c.vitesse_zone_kmh, 1) * 60


def _cadre(lignes, ponctualite):
    """Lignes au format EchantillonEta (dicts) -> caracteristiques, colonnes identiques au notebook."""
    d = pd.DataFrame(lignes)
    for col, defaut in (("tailleLot", 1), ("pluieMm", 0.0), ("vitesseZoneKmh", 20.0), ("partenaireId", None)):
        if col not in d:
            d[col] = defaut
    x = pd.DataFrame(index=d.index)
    angle = 2 * np.pi * d["heure"].astype(float) / 24
    x["heure_sin"], x["heure_cos"] = np.sin(angle), np.cos(angle)
    x["jour"] = d["jourSemaine"].astype(float)
    x["weekend"] = (d["jourSemaine"] >= 6).astype(float)
    x["pointe"] = d["heure"].map(pointe)
    x["annonce"] = d["preparationAnnonceeMin"].astype(float)
    x["ponctualite"] = d["partenaireId"].map(lambda p: ponctualite.get(int(p), 1.0) if p is not None and not pd.isna(p) else 1.0)
    x["distance"] = d["distanceKm"].astype(float)
    x["vitesse"] = d["vitesseZoneKmh"].fillna(20).astype(float)
    x["regle_trajet"] = x["distance"] * FACTEUR_DETOUR / x["vitesse"].clip(lower=1) * 60
    x["taille_lot"] = d["tailleLot"].fillna(1).astype(float)
    x["pluie_mm"] = d["pluieMm"].fillna(0).astype(float)
    return x


def _ajuster(x, y, graine=7):
    m = ~pd.isna(y)
    return HistGradientBoostingRegressor(loss="absolute_error", max_iter=300, learning_rate=0.05, max_leaf_nodes=15,
                                         min_samples_leaf=20, l2_regularization=1.0, early_stopping=False,
                                         random_state=graine).fit(x[m], y[m])


def _ponctualites(d):
    ok = d.dropna(subset=["preparationReelleMin", "preparationAnnonceeMin"])
    ok = ok[ok["preparationAnnonceeMin"] > 0]
    if ok.empty:
        return {}
    ratio = (ok["preparationReelleMin"] / ok["preparationAnnonceeMin"]).groupby(ok["partenaireId"]).mean()
    return {int(k): float(v) for k, v in ratio.clip(0.8, 1.5).items()}


class ModeleEta:
    def __init__(self):
        self.preparation = None
        self.trajet = None
        self.ponctualite = {}
        self.marges = {}             # 0 = hors pointe, 1 = pointe : minutes ajoutees a l'ETA pour la promesse
        self.version = "regles"
        self.metriques = {}

    @property
    def mae(self):                   # compatibilite avec /sante
        return self.metriques.get("maeMinutes", {})

    # ---------------------------------------------------------------- entrainement
    def entrainer(self, echantillons, graine=7):
        """echantillons : dicts au format EchantillonEta du backend, ordonnes du plus ancien au plus recent."""
        d = pd.DataFrame(echantillons)
        if d.empty or "distanceKm" not in d:
            return {}
        if "commandeId" in d:
            d = d.sort_values("commandeId")
        d = d[~((d.get("preparationReelleMin", 0) > 120) | (d.get("trajetReelMin", 0) > 120))].reset_index(drop=True)
        complets = d.dropna(subset=["preparationReelleMin", "trajetReelMin", "preparationAnnonceeMin"])
        if len(complets) < MIN_ECHANTILLONS:
            self.ponctualite = _ponctualites(d)
            return {}
        # 1) controle honnete : 80 % anciens pour apprendre, 20 % recents pour mesurer
        coupe = int(len(d) * 0.8)
        train, test = d.iloc[:coupe], d.iloc[coupe:]
        ponct = _ponctualites(train)
        xtr, xte = _cadre(train.to_dict("records"), ponct), _cadre(test.to_dict("records"), ponct)
        mp, mt = _ajuster(xtr[X_PREP], train["preparationReelleMin"], graine), _ajuster(xtr[X_TRAJET], train["trajetReelMin"], graine)
        pp, pt = mp.predict(xte[X_PREP]).clip(0), mt.predict(xte[X_TRAJET]).clip(0)
        regle_p = xte["annonce"] * xte["ponctualite"]
        reel = test["preparationReelleMin"] + test["trajetReelMin"]
        # 2) marges calibrees sur la fin de l'entrainement (jamais sur le controle)
        c = int(len(train) * 0.75)
        cal = train.iloc[c:]
        xcal = _cadre(cal.to_dict("records"), ponct)
        cp, ct = _ajuster(xtr.iloc[:c][X_PREP], train.iloc[:c]["preparationReelleMin"], graine), \
            _ajuster(xtr.iloc[:c][X_TRAJET], train.iloc[:c]["trajetReelMin"], graine)
        ecart = cal["preparationReelleMin"] + cal["trajetReelMin"] - (cp.predict(xcal[X_PREP]).clip(0) + ct.predict(xcal[X_TRAJET]).clip(0))
        marges = {int(k): float(v) for k, v in ecart.groupby(xcal["pointe"].values).quantile(QUANTILE_PROMESSE).items()}
        promesse = pp + pt + xte["pointe"].map(marges).fillna(max(marges.values(), default=5.0)).to_numpy()
        ok = ~pd.isna(reel)
        self.metriques = {
            "lignes": int(len(d)), "lignesControle": int(len(test)), "sklearn": sklearn.__version__,
            "maeMinutes": {"preparation": {"modele": _mae(test["preparationReelleMin"], pp), "regle": _mae(test["preparationReelleMin"], regle_p)},
                           "trajet": {"modele": _mae(test["trajetReelMin"], pt), "regle": _mae(test["trajetReelMin"], xte["regle_trajet"])},
                           "total": {"modele": _mae(reel, pp + pt), "regle": _mae(reel, regle_p + xte["regle_trajet"])}},
            "promesse": {"quantile": QUANTILE_PROMESSE, "couverture": round(float((reel[ok] <= promesse[ok.to_numpy()]).mean()), 3)},
        }
        # 3) modele final sur tout l'historique
        self.ponctualite = _ponctualites(d)
        xall = _cadre(d.to_dict("records"), self.ponctualite)
        self.preparation = _ajuster(xall[X_PREP], d["preparationReelleMin"], graine)
        self.trajet = _ajuster(xall[X_TRAJET], d["trajetReelMin"], graine)
        self.marges = marges
        self.version = "gbr"
        return dict(self.metriques)

    # ---------------------------------------------------------------- prediction
    def predire(self, c):
        """(preparation_min, trajet_min, version). Jamais negatif ; regles si un sous-modele manque."""
        prep, trajet, _, version = self.predire_avec_marge(c)
        return prep, trajet, version

    def predire_avec_marge(self, c):
        """(preparation_min, trajet_min, marge_min ou None, version)."""
        ligne = {"partenaireId": c.partenaire_id, "preparationAnnonceeMin": c.preparation_annoncee_min, "distanceKm": c.distance_km,
                 "vitesseZoneKmh": c.vitesse_zone_kmh, "heure": c.heure, "jourSemaine": c.jour_semaine, "tailleLot": c.taille_lot,
                 "pluieMm": c.pluie_mm}
        x = _cadre([ligne], self.ponctualite)
        if self.preparation is not None:
            prep = float(self.preparation.predict(x[X_PREP])[0])
        else:
            prep = c.preparation_annoncee_min * self.ponctualite.get(c.partenaire_id, 1.0)
        trajet = float(self.trajet.predict(x[X_TRAJET])[0]) if self.trajet is not None else regle_trajet_min(c)
        marge = self.marges.get(int(pointe(c.heure))) if self.marges else None
        return max(0.0, round(prep, 2)), max(0.0, round(trajet, 2)), None if marge is None else round(max(0.0, marge), 2), self.version

    # ---------------------------------------------------------------- persistance (format du notebook)
    def paquet(self):
        return {"type": "eta", "version": 2, "cree_le": datetime.datetime.now().isoformat(timespec="seconds"),
                "sklearn": sklearn.__version__, "caracteristiques": {"preparation": X_PREP, "trajet": X_TRAJET},
                "facteur_detour": FACTEUR_DETOUR, "ponctualite": self.ponctualite, "preparation": self.preparation,
                "trajet": self.trajet, "marges_promesse_min": self.marges, "metriques": self.metriques}

    def sauver(self, chemin):
        joblib.dump(self.paquet(), chemin)

    @staticmethod
    def depuis_paquet(p):
        m = ModeleEta()
        if p.get("caracteristiques", {}).get("preparation") not in (None, X_PREP) or \
                p.get("caracteristiques", {}).get("trajet") not in (None, X_TRAJET):
            raise ValueError("modele ETA : caracteristiques differentes de celles du service (notebook plus ancien ?)")
        m.preparation, m.trajet = p.get("preparation"), p.get("trajet")
        m.ponctualite = {int(k): float(v) for k, v in (p.get("ponctualite") or {}).items()}
        m.marges = {int(k): float(v) for k, v in (p.get("marges_promesse_min") or {}).items()}
        m.metriques = p.get("metriques") or {}
        m.version = "gbr" if m.preparation is not None or m.trajet is not None else "regles"
        return m

    @staticmethod
    def charger(chemin):
        if chemin.endswith(".pkl"):           # ancien format (Sprint 4)
            with open(chemin, "rb") as f:
                return pickle.load(f)
        return ModeleEta.depuis_paquet(joblib.load(chemin))


def _mae(y, p):
    y, p = np.asarray(y, dtype=float), np.asarray(p, dtype=float)
    m = ~(np.isnan(y) | np.isnan(p))
    return round(float(mean_absolute_error(y[m], p[m])), 2) if m.any() else None


def simuler(n=1500, graine=42):
    """Historique simule (demarrage a froid) : commerces plus ou moins ponctuels, heures de pointe et pluie plus lentes."""
    r = random.Random(graine)
    ponctualite = {p: r.uniform(0.85, 1.4) for p in range(1, 16)}
    meteo = {j: r.choice([0.0, 0.0, 0.0, 8.0, 18.0]) for j in range(400)}
    echantillons = []
    for i in range(n):
        jour_abs = i * 120 // n
        p = r.randint(1, 15)
        heure = r.choice(range(10, 23))
        annonce = r.choice([5, 10, 15, 20, 25, 30])
        prep = annonce * ponctualite[p] * (1.2 if pointe(heure) else 1.0) + r.gauss(0, 2.5)
        distance = r.uniform(0.4, 7)
        vitesse = r.choice([15, 20, 25])
        pluie = meteo[jour_abs]
        lot = r.choice([1, 1, 1, 2, 3])
        trajet = (distance * FACTEUR_DETOUR / vitesse * 60 * (1.3 if pointe(heure) else 1.0) * (1 + pluie / 60)
                  * r.uniform(0.85, 1.2) + 2.5 * (lot - 1) + r.gauss(0, 1.5))
        echantillons.append({"commandeId": i + 1, "partenaireId": p, "zoneId": 1 + p % 3, "heure": heure, "jourSemaine": jour_abs % 7 + 1,
                             "preparationAnnonceeMin": annonce, "preparationReelleMin": round(max(1.0, prep), 2),
                             "distanceKm": round(distance, 3), "vitesseZoneKmh": vitesse, "tailleLot": lot, "pluieMm": pluie,
                             "trajetReelMin": round(max(1.0, trajet), 2)})
    return echantillons

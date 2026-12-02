"""US-804 / US-805 : prevision du nombre de commandes par zone et par heure, avec une fourchette a 80 %.

Meme algorithme et meme format (.joblib) que le notebook ia/notebooks/FleetPulse_Demande.ipynb.

Caracteristiques (toutes connues 7 jours a l'avance, aucune fuite) :
  zone (categorie), heure, jour, weekend, ferie, pluie_mm,
  moyenne_historique (toutes les semaines passees, meme zone x jour x heure),
  moyenne_4_semaines (memes creneaux 7, 14, 21 et 28 jours avant), tendance_zone (niveau de la zone 7 a 13 jours avant).
Modele : HistGradientBoosting a perte de Poisson (comptages). Fourchette : loi de Poisson autour de la prevision,
elargie en binomiale negative si les donnees sont plus dispersees (calibre sur 4 semaines glissantes).

Pour prevoir, le service recoit l'historique recent (au moins 5 semaines) et les creneaux a prevoir. Sans modele,
la prevision est la moyenne historique du meme creneau (repli lisible).

`partenairesActifs` (ancien export) n'est jamais utilise : il etait calcule a partir des commandes du creneau (fuite).
"""
import datetime
import math
import pickle
import random
from collections import defaultdict

import joblib
import numpy as np
import pandas as pd
import sklearn
from scipy.stats import nbinom, poisson
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.metrics import mean_absolute_error

MIN_JOURS = 35
HEURES = list(range(10, 23))
NIVEAU_FOURCHETTE = 0.8
COLONNES = ["zone", "heure", "jour", "weekend", "ferie", "pluie_mm", "moyenne_historique", "moyenne_4_semaines", "tendance_zone"]


def wape(reel, prevu):
    """Erreur totale rapportee au volume total ; None si le volume est nul."""
    reel, prevu = list(reel), list(prevu)
    total = sum(reel)
    return round(sum(abs(r - p) for r, p in zip(reel, prevu)) / total, 4) if total else None


def _grille(lignes, zones=None):
    """Grille complete zone x jour x heure (0 commande la ou rien n'est enregistre)."""
    d = pd.DataFrame(lignes)
    d["date"] = pd.to_datetime(d["date"])
    zones = sorted(set(d["zoneId"].astype(int)) | set(zones or []))
    jours = pd.date_range(d["date"].min(), d["date"].max())
    g = pd.MultiIndex.from_product([jours, HEURES, zones], names=["date", "heure", "zoneId"]).to_frame(index=False)
    g = g.merge(d, on=["date", "heure", "zoneId"], how="left", suffixes=("", "_x"))
    g["commandes"] = g["commandes"].fillna(0).astype(float)
    g["jourSemaine"] = g["date"].dt.isocalendar().day.astype(int)
    g["ferie"] = g["ferie"].fillna(False).astype(bool) if "ferie" in g else False
    g["pluieMm"] = g["pluieMm"].fillna(0.0).astype(float) if "pluieMm" in g else 0.0
    return g[["zoneId", "date", "heure", "jourSemaine", "ferie", "pluieMm", "commandes"]]


def _historique(d):
    """Ajoute les moyennes passees ; d doit etre une grille complete (lignes consecutives = jours consecutifs)."""
    d = d.sort_values(["zoneId", "heure", "date"]).copy()
    g = d.groupby(["zoneId", "heure"])["commandes"]
    d["moyenne_4_semaines"] = (g.shift(7) + g.shift(14) + g.shift(21) + g.shift(28)) / 4
    d["moyenne_historique"] = d.groupby(["zoneId", "heure", d["date"].dt.day_of_week])["commandes"].transform(
        lambda s: s.shift(1).expanding().mean())
    jour_zone = d.groupby(["zoneId", "date"])["commandes"].sum(min_count=1).rename("total").reset_index().sort_values(["zoneId", "date"])
    jour_zone["tendance_zone"] = jour_zone.groupby("zoneId")["total"].transform(
        lambda s: s.shift(7).rolling(7, min_periods=3).mean()) / len(HEURES)
    d = d.merge(jour_zone[["zoneId", "date", "tendance_zone"]], on=["zoneId", "date"], how="left")
    return d.sort_values(["date", "heure", "zoneId"]).reset_index(drop=True)


def _x(d, zones):
    x = pd.DataFrame(index=d.index)
    code = {z: i for i, z in enumerate(zones)}
    x["zone"] = d["zoneId"].map(code).astype(float)
    x["heure"] = d["heure"].astype(float)
    x["jour"] = d["jourSemaine"].astype(float)
    x["weekend"] = (d["jourSemaine"] >= 6).astype(float)
    x["ferie"] = d["ferie"].astype(float)
    x["pluie_mm"] = d["pluieMm"].astype(float)
    for c in ("moyenne_historique", "moyenne_4_semaines", "tendance_zone"):
        x[c] = d[c].astype(float)
    return x[COLONNES]


def _ajuster(x, y, graine=7):
    return HistGradientBoostingRegressor(loss="poisson", max_iter=250, learning_rate=0.05, max_leaf_nodes=8, min_samples_leaf=120,
                                         l2_regularization=5.0, categorical_features=[COLONNES.index("zone")],
                                         early_stopping=False, random_state=graine).fit(x, y)


def fourchette(mu, phi, niveau=NIVEAU_FOURCHETTE):
    """Bornes basse et haute d'un comptage de moyenne mu (Poisson, ou binomiale negative si phi > 1)."""
    bas_q, haut_q = (1 - niveau) / 2, 1 - (1 - niveau) / 2
    mu = np.clip(np.asarray(mu, dtype=float), 1e-6, None)
    if phi <= 1.05:
        return poisson.ppf(bas_q, mu), poisson.ppf(haut_q, mu)
    n = mu / (phi - 1)
    return nbinom.ppf(bas_q, n, n / (n + mu)), nbinom.ppf(haut_q, n, n / (n + mu))


class ModeleDemande:
    def __init__(self):
        self.modele = None
        self.zones = []
        self.dispersion = 1.0
        self.version = "moyennes"
        self.metriques = {}

    def entrainer(self, lignes, graine=7):
        """Lignes au format `demande` (CONTRATS.md). Controle sur les 14 derniers jours, puis modele final sur tout."""
        if not lignes:
            return {}
        d = _historique(_grille(lignes))
        self.zones = sorted(d["zoneId"].unique().tolist())
        if d["date"].nunique() < MIN_JOURS:
            return {}
        x = _x(d, self.zones)
        fin = d["date"].max()
        train, test = d["date"] <= fin - pd.Timedelta(days=14), d["date"] > fin - pd.Timedelta(days=14)
        m = _ajuster(x[train], d.loc[train, "commandes"], graine)
        prevu = m.predict(x[test]).clip(0)
        moy = d.loc[test, "moyenne_historique"].fillna(0)
        phi = self._dispersion(d[train], x[train], graine)
        bas, haut = fourchette(prevu, phi)
        reel = d.loc[test, "commandes"].to_numpy()
        jour = d.loc[test, ["zoneId", "date"]].assign(reel=reel, prevu=prevu, moy=moy.to_numpy()).groupby(["zoneId", "date"]).sum()
        self.metriques = {
            "lignes": int(len(d)), "jours": int(d["date"].nunique()), "zones": [int(z) for z in self.zones], "sklearn": sklearn.__version__,
            "mae": round(float(mean_absolute_error(reel, prevu)), 3), "wape": wape(reel, prevu),
            "wapeMoyenne": wape(reel, moy), "wapeParZoneEtJour": wape(jour["reel"], jour["prevu"]),
            "wapeParZoneEtJourMoyenne": wape(jour["reel"], jour["moy"]),
            "fourchette": {"niveau": NIVEAU_FOURCHETTE, "couverture": round(float(((reel >= bas) & (reel <= haut)).mean()), 3)},
        }
        self.dispersion = self._dispersion(d, x, graine)
        self.modele = _ajuster(x, d["commandes"], graine)
        self.version = "gbr"
        return dict(self.metriques)

    @staticmethod
    def _dispersion(d, x, graine, semaines=4):
        """Plus petit elargissement dont la fourchette contient le reel au niveau voulu, sur 4 semaines glissantes."""
        reels, moyennes = [], []
        fin = d["date"].max()
        for k in range(semaines, 0, -1):
            debut_k, fin_k = fin - pd.Timedelta(days=7 * k), fin - pd.Timedelta(days=7 * (k - 1))
            avant, sem = d["date"] <= debut_k, (d["date"] > debut_k) & (d["date"] <= fin_k)
            if avant.sum() < 100 or not sem.any():
                continue
            moyennes.append(_ajuster(x[avant], d.loc[avant, "commandes"], graine).predict(x[sem]))
            reels.append(d.loc[sem, "commandes"].to_numpy())
        if not reels:
            return 1.0
        y, mu = np.concatenate(reels), np.concatenate(moyennes)
        for phi in np.arange(1.0, 4.01, 0.05):
            b, h = fourchette(mu, phi)
            if ((y >= b) & (y <= h)).mean() >= NIVEAU_FOURCHETTE:
                return round(float(phi), 2)
        return 4.0

    def prevoir(self, historique, creneaux):
        """historique : [{zoneId, date, heure, commandes}] (lignes a 0 facultatives) ; creneaux : [{zoneId, date, heure, ferie?, pluieMm?}].
        Retourne [{commandesPrevues, bas, haut, regle}] dans l'ordre des creneaux."""
        if not creneaux:
            return []
        futur = [{"zoneId": int(c["zoneId"]), "date": c["date"], "heure": int(c["heure"]), "commandes": np.nan,
                  "ferie": bool(c.get("ferie", False)), "pluieMm": float(c.get("pluieMm") or 0)} for c in creneaux]
        passe = [{"zoneId": int(h["zoneId"]), "date": h["date"], "heure": int(h["heure"]), "commandes": float(h.get("commandes") or 0),
                  "ferie": bool(h.get("ferie", False)), "pluieMm": float(h.get("pluieMm") or 0)} for h in historique or []]
        grille = _grille(passe + futur, zones=[c["zoneId"] for c in futur])
        # _grille met 0 la ou il n'y a rien : remettre NaN sur les creneaux a prevoir (et jours futurs non demandes)
        dates_futures = {pd.Timestamp(c["date"]) for c in futur}
        dernier_passe = max((pd.Timestamp(h["date"]) for h in passe), default=None)
        inconnu = grille["date"].isin(dates_futures) | (grille["date"] > dernier_passe if dernier_passe is not None else True)
        grille.loc[inconnu, "commandes"] = np.nan
        for c in futur:   # meteo et ferie annonces pour les creneaux a prevoir
            m = (grille["zoneId"] == c["zoneId"]) & (grille["date"] == pd.Timestamp(c["date"])) & (grille["heure"] == c["heure"])
            grille.loc[m, "ferie"] = c["ferie"]
            grille.loc[m, "pluieMm"] = c["pluieMm"]
        d = _historique(grille).set_index(["zoneId", "date", "heure"])
        lignes = d.loc[[(c["zoneId"], pd.Timestamp(c["date"]), c["heure"]) for c in futur]].reset_index()
        connues = lignes["zoneId"].isin(self.zones)
        prevu = lignes["moyenne_historique"].fillna(0).to_numpy(dtype=float, copy=True)
        regles = np.array(["moyenne-historique"] * len(lignes), dtype=object)
        if self.modele is not None and connues.any():
            p = self.modele.predict(_x(lignes[connues], self.zones)).clip(0)
            prevu[connues.to_numpy()] = p
            regles[connues.to_numpy()] = "gbr"
        bas, haut = fourchette(np.clip(prevu, 0.01, None), self.dispersion if self.modele is not None else 1.0)
        return [{"commandesPrevues": round(float(v), 2), "bas": float(b), "haut": float(h), "regle": str(r)}
                for v, b, h, r in zip(prevu, bas, haut, regles)]

    # ---------------------------------------------------------------- persistance (format du notebook)
    def paquet(self):
        return {"type": "demande", "version": 2, "cree_le": datetime.datetime.now().isoformat(timespec="seconds"),
                "colonnes": COLONNES, "zones": [int(z) for z in self.zones], "heures": HEURES, "modele": self.modele,
                "dispersion": self.dispersion, "niveau_fourchette": NIVEAU_FOURCHETTE, "metriques": self.metriques}

    def sauver(self, chemin):
        joblib.dump(self.paquet(), chemin)

    @staticmethod
    def depuis_paquet(p):
        if p.get("colonnes") not in (None, COLONNES):
            raise ValueError("modele de demande : colonnes differentes de celles du service (notebook plus ancien ?)")
        m = ModeleDemande()
        m.modele, m.zones = p.get("modele"), [int(z) for z in p.get("zones") or []]
        m.dispersion = float(p.get("dispersion") or 1.0)
        m.metriques = p.get("metriques") or {}
        m.version = "gbr" if m.modele is not None else "moyennes"
        return m

    @staticmethod
    def charger(chemin):
        if chemin.endswith(".pkl"):
            raise ValueError("ancien modele de demande (.pkl) : reentrainer avec le notebook ou /v1/entrainement/demande")
        return ModeleDemande.depuis_paquet(joblib.load(chemin))


def simuler(jours=120, graine=42, debut="2026-06-01"):
    """Historique simule (demarrage a froid) : pics de midi et du soir, week-end, pluie, chocs caches."""
    r = random.Random(graine)
    dates = [datetime.date.fromisoformat(debut) + datetime.timedelta(days=i) for i in range(jours)]
    niveau = {1: 3.0, 2: 1.8, 3: 1.0}
    profil = {h: 0.5 + 1.6 * math.exp(-((h - 12.7) / 1.2) ** 2) + 2.2 * math.exp(-((h - 20.2) / 1.5) ** 2) for h in HEURES}
    lignes, choc = [], 0.0
    for j in dates:
        choc = 0.7 * choc + r.gauss(0, 0.15)
        pluie = round(r.uniform(5, 20), 1) if r.random() < 0.08 else 0.0
        for zone, base in niveau.items():
            for h in HEURES:
                mu = base * profil[h] * math.exp(choc) * (1.35 if j.isoweekday() >= 6 else 1.0) * (1 + 0.012 * pluie)
                n = _poisson(r, mu)
                lignes.append({"zoneId": zone, "date": j.isoformat(), "heure": h, "jourSemaine": j.isoweekday(), "ferie": False,
                               "pluieMm": pluie, "commandes": n})
    return lignes


def _poisson(r, lam):
    l, k, p = math.exp(-lam), 0, 1.0
    while True:
        p *= r.random()
        if p <= l:
            return k
        k += 1

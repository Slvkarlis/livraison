"""API HTTP du service d'IA (FastAPI). Contrat partage avec ServiceIa.java.

Lancer : uvicorn fleetpulse_ia.app:app --port 8090   (puis APP_IA_URL=http://localhost:8090 cote backend)
"""
import logging
import os

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from . import __version__
from .demande import ModeleDemande, simuler as simuler_demande
from .eta import Caracteristiques, ModeleEta, simuler
from .prospection import ModeleProspection, simuler as simuler_prospects
from .lots import Commande, regrouper

DOSSIER = os.environ.get("FLEETPULSE_MODELES", "modeles")   # y deposer les modele_*.joblib produits par les notebooks
os.makedirs(DOSSIER, exist_ok=True)
CHEMIN_MODELE = os.environ.get("FLEETPULSE_MODELE_ETA", os.path.join(DOSSIER, "modele_eta.joblib"))
CHEMIN_DEMANDE = os.environ.get("FLEETPULSE_MODELE_DEMANDE", os.path.join(DOSSIER, "modele_demande.joblib"))
CHEMIN_PROSPECTION = os.environ.get("FLEETPULSE_MODELE_PROSPECTION", os.path.join(DOSSIER, "modele_prospection.joblib"))
journal = logging.getLogger("fleetpulse_ia")


def _charger_ou_simuler(chemin, classe, simulation):
    """Modele entraine (notebook Colab ou bouton Reentrainer) s'il existe ; sinon demarrage a froid sur un historique simule."""
    if os.path.exists(chemin):
        try:
            return classe.charger(chemin)
        except Exception as e:   # fichier d'une autre version : le service demarre quand meme
            journal.warning("Modele %s illisible (%s) : historique simule utilise", chemin, e)
    modele = classe()
    modele.entrainer(simulation())
    return modele


app = FastAPI(title="FleetPulse IA", version=__version__)
etat = {"modele": _charger_ou_simuler(CHEMIN_MODELE, ModeleEta, simuler),
        "demande": _charger_ou_simuler(CHEMIN_DEMANDE, ModeleDemande, simuler_demande),
        "prospection": _charger_ou_simuler(CHEMIN_PROSPECTION, ModeleProspection, simuler_prospects)}


class CaracteristiquesEta(BaseModel):
    partenaireId: int | None = None
    preparationAnnonceeMin: float = Field(ge=0, le=600)
    distanceKm: float = Field(ge=0, le=500)
    vitesseZoneKmh: float = Field(gt=0, le=200)
    heure: int = Field(ge=0, le=23)
    jourSemaine: int = Field(ge=1, le=7)
    tailleLot: int = Field(default=1, ge=1, le=10)
    pluieMm: float = Field(default=0, ge=0, le=500)


class PositionIa(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


class CommandeIa(BaseModel):
    id: int
    zoneId: int | None = None
    commerce: PositionIa
    client: PositionIa
    preteDepuisSecondes: int = 0


class DemandeLots(BaseModel):
    commandes: list[CommandeIa]
    voisines: dict[str, list[int]] = {}
    rayonKm: float = Field(default=1.5, gt=0)
    vitesseKmh: float = Field(default=20, gt=0)
    aBordMaxMinutes: int = Field(default=35, gt=0)


@app.post("/v1/entrainement/demande")
def entrainement_demande(lignes: list[dict]):
    """US-806 : reentraine le modele de demande sur un jeu exporte (contrat CONTRATS.md)."""
    modele = ModeleDemande()
    metriques = modele.entrainer(lignes)
    if modele.version != "gbr":
        raise HTTPException(status_code=422, detail="historique insuffisant (35 jours au moins) : le modele actuel est conserve")
    modele.sauver(CHEMIN_DEMANDE)
    etat["demande"] = modele
    return {"modele": modele.version, "lignes": len(lignes), "metriques": metriques}


@app.post("/v1/entrainement/prospection")
def entrainement_prospection(prospects: list[dict]):
    """US-806 : reentraine le score de prospection sur les prospects dont l'issue est connue."""
    modele = ModeleProspection()
    metriques = modele.entrainer(prospects)
    if modele.version != "logistique":
        raise HTTPException(status_code=422, detail="historique insuffisant (40 prospects, les deux issues) : le modele actuel est conserve")
    modele.sauver(CHEMIN_PROSPECTION)
    etat["prospection"] = modele
    return {"modele": modele.version, "prospects": len(prospects), "metriques": metriques}


@app.get("/sante")
def sante():
    return {"statut": "ok", "version": __version__, "modeleEta": etat["modele"].version, "mae": etat["modele"].mae,
            "metriquesEta": etat["modele"].metriques,
            "modeleDemande": etat["demande"].version, "metriquesDemande": etat["demande"].metriques,
            "modeleProspection": etat["prospection"].version, "metriquesProspection": etat["prospection"].metriques}


@app.post("/v1/eta")
def eta(c: CaracteristiquesEta):
    """US-406 : preparation et trajet predits, et marge de promesse calibree (ETA + marge tenue ~8 fois sur 10)."""
    preparation, trajet, marge, modele = etat["modele"].predire_avec_marge(Caracteristiques(
        c.partenaireId, c.preparationAnnonceeMin, c.distanceKm, c.vitesseZoneKmh, c.heure, c.jourSemaine, c.tailleLot, c.pluieMm))
    return {"preparationMin": preparation, "trajetMin": trajet, "margeMin": marge, "modele": modele}


class CreneauIa(BaseModel):
    zoneId: int
    date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    heure: int = Field(ge=0, le=23)
    ferie: bool = False
    pluieMm: float = Field(default=0, ge=0, le=500)


class HistoriqueIa(BaseModel):
    zoneId: int
    date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    heure: int = Field(ge=0, le=23)
    commandes: int = Field(ge=0)
    ferie: bool = False
    pluieMm: float = Field(default=0, ge=0, le=500)


class RequeteDemande(BaseModel):
    creneaux: list[CreneauIa]
    historique: list[HistoriqueIa] = []


class ProspectIa(BaseModel):
    categorie: str = "AUTRE"
    distanceClientsKm: float = Field(default=0, ge=0, le=500)
    clientsZone: int = Field(default=0, ge=0)
    couvertureZonePct: float = Field(default=0, ge=0, le=100)
    concurrentsProches: int = Field(default=0, ge=0)


@app.post("/v1/demande/predire")
def demande_predire(d: RequeteDemande):
    """US-804 : commandes attendues par zone et creneau, avec la fourchette a 80 % (bas, haut).
    L'historique recent (5 semaines au moins, creneaux a 0 facultatifs) sert aux moyennes passees du modele."""
    if len(d.creneaux) > 500:
        raise HTTPException(status_code=413, detail="500 creneaux au plus par appel")
    if len(d.historique) > 50000:
        raise HTTPException(status_code=413, detail="historique trop long (50 000 lignes au plus)")
    resultats = etat["demande"].prevoir([h.model_dump() for h in d.historique], [c.model_dump() for c in d.creneaux])
    for c, r in zip(d.creneaux, resultats):
        r.update({"zoneId": c.zoneId, "date": c.date, "heure": c.heure})
    return {"previsions": resultats, "modele": etat["demande"].version, "metriques": etat["demande"].metriques}


@app.post("/v1/prospection/score")
def prospection_score(prospects: list[ProspectIa]):
    """US-802 : score de potentiel 0-100 pour chaque prospect."""
    if len(prospects) > 500:
        raise HTTPException(status_code=413, detail="500 prospects au plus par appel")
    scores = []
    for p in prospects:
        score, modele = etat["prospection"].scorer(p.model_dump())
        scores.append({"score": score, "modele": modele})
    return {"scores": scores, "modele": etat["prospection"].version, "metriques": etat["prospection"].metriques}


@app.post("/v1/lots")
def lots(d: DemandeLots):
    if len(d.commandes) > 200:
        raise HTTPException(status_code=413, detail="200 commandes au plus par appel")
    commandes = [Commande(c.id, c.zoneId, (c.commerce.latitude, c.commerce.longitude), (c.client.latitude, c.client.longitude),
                          c.preteDepuisSecondes) for c in d.commandes]
    voisines = {int(z): set(ids) for z, ids in d.voisines.items()}
    resultat = regrouper(commandes, voisines, d.rayonKm, d.vitesseKmh, d.aBordMaxMinutes * 60)
    return {"lots": [{"commandes": [c.id for c in contenu], "itineraire": tournee.code() if tournee else []}
                     for contenu, tournee in resultat], "moteur": "economies"}


@app.post("/v1/entrainement")
@app.post("/v1/entrainement/eta")
def entrainement(echantillons: list[dict]):
    """Recalibre le modele d'ETA avec le jeu exporte par le backend (EchantillonEta)."""
    modele = ModeleEta()
    metriques = modele.entrainer(echantillons)
    if modele.version == "regles":
        raise HTTPException(status_code=422, detail="historique insuffisant : le modele actuel est conserve")
    modele.sauver(CHEMIN_MODELE)
    etat["modele"] = modele
    return {"modele": modele.version, "echantillons": len(echantillons), "metriques": metriques}

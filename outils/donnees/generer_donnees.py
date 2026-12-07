#!/usr/bin/env python3
"""FleetPulse : generateur de donnees SIMULEES (bibliotheque standard uniquement).

Produit, a partir d'une meme histoire simulee :
  - export.json          : jeux d'entrainement IA (formats de ia/CONTRATS.md), pour les notebooks ;
  - seed_fleetpulse.sql  : la meme histoire pour MySQL (comptes, zones, commerces, commandes, finance, notes, prospects) ;
  - verifier_seed.sql    : requetes de controle et valeurs attendues ;
  - resume.json          : chiffres cles de la simulation.

Usage :
  python3 generer_donnees.py                    # historique de 120 jours jusqu'a hier (heure de Tunis)
  python3 generer_donnees.py --fin 2026-12-04   # historique jusqu'au 4 decembre inclus
Options : --jours 120 --commandes-par-jour 70 --graine 2026 --sortie sortie

Toutes les donnees sont FICTIVES : a presenter comme une simulation, jamais comme des donnees reelles.
"""
import argparse
import hashlib
import json
import math
import os
import random
from collections import defaultdict
from datetime import date, datetime, timedelta

# ============================================================================ parametres
TUNIS = timedelta(hours=1)          # Africa/Tunis = UTC+1 toute l'annee (pas d'heure d'ete)
FACTEUR_DETOUR = 1.3                # EstimationArrivee.FACTEUR_DETOUR
TAUX_COMMISSION = 12                # CalculsFinanciers.TAUX_PAR_DEFAUT (%)
HEURE_DEBUT, HEURE_FIN = 10, 22     # PrevisionService
ADMIN = "admin@fleetpulse.tn"
SEUIL_CASH = 500                    # TypeAlerte.CASH_COURSIER par defaut

ZONES = [  # id, nom, (lat min, lat max, lon min, lon max), frais, vitesse km/h, poids de demande, couverture %
    (1, "Tunis Centre – Lafayette", (36.792, 36.826, 10.160, 10.196), "4.500", 16.0, 1.25, 62.0),
    (2, "Ennasr – El Menzah", (36.836, 36.872, 10.138, 10.186), "5.000", 22.0, 1.05, 48.0),
    (3, "Les Berges du Lac", (36.826, 36.852, 10.214, 10.262), "5.000", 24.0, 0.80, 35.0),
    (4, "La Marsa", (36.868, 36.902, 10.296, 10.340), "5.500", 20.0, 0.70, 28.0),
]
BAREME = ("2.200", "0.400")         # base, prix par km (par zone)

CATALOGUES = {
    "tunisien": [("Couscous poulet", "14.500"), ("Couscous agneau", "19.000"), ("Brik à l'œuf", "3.500"), ("Ojja merguez", "11.000"),
                 ("Lablabi", "6.500"), ("Salade méchouia", "7.000"), ("Citronnade", "3.000"), ("Eau minérale 1,5 L", "1.500")],
    "pizza": [("Pizza Margherita", "13.000"), ("Pizza Neptune", "16.500"), ("Pizza 4 fromages", "19.500"), ("Calzone", "17.000"),
              ("Frites", "4.000"), ("Boisson gazeuse", "2.500")],
    "grill": [("Makloub escalope", "9.500"), ("Chapati thon", "6.000"), ("Baguette farcie", "7.500"), ("Grillade mixte", "22.000"),
              ("Frites", "4.000"), ("Boisson gazeuse", "2.500")],
    "sushi": [("Plateau 12 pièces", "32.000"), ("California rolls (8)", "18.000"), ("Ramen poulet", "22.000"), ("Gyoza (6)", "12.000"),
              ("Thé glacé", "4.000")],
    "burger": [("Classic burger", "15.000"), ("Double cheese burger", "21.000"), ("Chicken burger", "16.000"), ("Frites maison", "5.000"),
               ("Milkshake", "9.000")],
    "healthy": [("Bowl poulet quinoa", "19.000"), ("Salade César", "16.000"), ("Wrap végétarien", "13.000"), ("Smoothie", "9.500")],
    "bistrot": [("Pâtes aux fruits de mer", "28.000"), ("Entrecôte", "39.000"), ("Salade niçoise", "17.000"), ("Tiramisu", "9.000")],
    "poisson": [("Loup grillé", "38.000"), ("Spaghetti fruits de mer", "26.000"), ("Salade tunisienne", "6.000"), ("Fricassé (3)", "6.000")],
    "mlewi": [("Mlewi thon", "3.500"), ("Mlewi fromage œuf", "4.500"), ("Malfouf", "5.000"), ("Thé à la menthe", "1.500")],
    "cafe": [("Croque-monsieur", "9.000"), ("Crêpe chocolat", "8.500"), ("Jus d'orange", "5.500"), ("Cappuccino", "4.500")],
    "boulangerie": [("Pain de mie", "3.200"), ("Croissant", "1.200"), ("Pain au chocolat", "1.400"), ("Baguette tradition", "0.800"),
                    ("Tarte aux fruits", "18.000"), ("Gâteau 6 parts", "35.000")],
    "patisserie": [("Baklawa (boîte 500 g)", "28.000"), ("Kaak warka (boîte)", "22.000"), ("Makroudh (boîte)", "15.000"),
                   ("Bambalouni", "1.000"), ("Millefeuille", "3.500")],
    "epicerie": [("Lait 1 L", "1.450"), ("Œufs (12)", "5.400"), ("Eau minérale 6 × 1,5 L", "4.800"), ("Huile d'olive 1 L", "18.000"),
                 ("Café moulu 250 g", "9.500"), ("Pâtes 500 g", "1.300"), ("Thon (boîte)", "4.200"), ("Harissa", "2.500"),
                 ("Yaourts (4)", "2.800"), ("Dattes 500 g", "6.500")],
    "pharmacie": [("Paracétamol 1 g (boîte)", "2.900"), ("Gel hydroalcoolique", "4.500"), ("Crème solaire SPF 50", "32.000"),
                  ("Thermomètre digital", "15.000"), ("Vitamine C", "12.000"), ("Masques (boîte de 50)", "9.000")],
}
# nom, zone, categorie affichee, catalogue, popularite
COMMERCES = [
    ("Chez Amira", 1, "Restaurant", "tunisien", 1.6), ("Pizza Lafayette", 1, "Restaurant", "pizza", 1.4),
    ("Le Bon Couscous", 1, "Restaurant", "tunisien", 1.0), ("Sandwicherie Bab Bhar", 1, "Restaurant", "grill", 1.2),
    ("Pâtisserie El Yasmine", 1, "Boulangerie", "patisserie", 0.8), ("Boulangerie Lafayette", 1, "Boulangerie", "boulangerie", 0.7),
    ("Épicerie du Centre", 1, "Épicerie", "epicerie", 1.1), ("Pharmacie de la Liberté", 1, "Pharmacie", "pharmacie", 0.45),
    ("Ennasr Grill", 2, "Restaurant", "grill", 1.4), ("Sushi Zen Ennasr", 2, "Restaurant", "sushi", 1.0),
    ("Mlewi Ennasr", 2, "Restaurant", "mlewi", 1.0), ("Café Jardin", 2, "Restaurant", "cafe", 0.8),
    ("Boulangerie El Menzah", 2, "Boulangerie", "boulangerie", 0.7), ("Supérette Ennasr 2", 2, "Épicerie", "epicerie", 1.1),
    ("Pharmacie El Menzah", 2, "Pharmacie", "pharmacie", 0.4),
    ("Lac Burger Co", 3, "Restaurant", "burger", 1.4), ("Le Bistrot du Lac", 3, "Restaurant", "bistrot", 0.8),
    ("Healthy Bowl Lac", 3, "Restaurant", "healthy", 1.0), ("Fresh Market Lac", 3, "Épicerie", "epicerie", 1.0),
    ("Pâtisserie Les Berges", 3, "Boulangerie", "patisserie", 0.6),
    ("Poisson Marsa Plage", 4, "Restaurant", "poisson", 1.0), ("Pizzeria de la Corniche", 4, "Restaurant", "pizza", 1.2),
    ("Bambalouni Marsa", 4, "Boulangerie", "patisserie", 0.8), ("Épicerie Marsa Corniche", 4, "Épicerie", "epicerie", 0.9),
    ("Pharmacie de la Marsa", 4, "Pharmacie", "pharmacie", 0.4),
]
ANNONCES = {"Restaurant": [15, 20, 20, 25, 30], "Boulangerie": [5, 10, 10, 15], "Épicerie": [10, 10, 15], "Pharmacie": [5, 10]}
HORAIRES = {"Restaurant": (11 * 60, 23 * 60), "Boulangerie": (7 * 60, 21 * 60), "Épicerie": (8 * 60, 22 * 60 + 30),
            "Pharmacie": (9 * 60, 22 * 60)}
COURSIERS = [  # prenom, nom, zone principale
    ("Karim", "Bouaziz", 1), ("Sami", "Trabelsi", 1), ("Yasmine", "Tlili", 1), ("Amine", "Ben Ali", 1),
    ("Aziz", "Mansour", 2), ("Nour", "Hammami", 2), ("Walid", "Kefi", 2),
    ("Oussama", "Jlassi", 3), ("Mehdi", "Gharbi", 3), ("Rania", "Sassi", 3),
    ("Hamza", "Chebbi", 4), ("Skander", "Mejri", 4),
]
PRENOMS = ["Mohamed", "Ahmed", "Ali", "Youssef", "Omar", "Ines", "Mariem", "Sarra", "Amira", "Salma", "Khalil", "Hedi", "Fatma",
           "Rim", "Nesrine", "Bilel", "Wassim", "Aymen", "Hana", "Leila", "Rami", "Malek", "Asma", "Emna", "Tarek", "Selim", "Dorra",
           "Ons", "Firas", "Ghada", "Houssem", "Meriem", "Nizar", "Olfa", "Sonia", "Zied", "Yosra", "Achref", "Chaima", "Imen"]
NOMS = ["Ben Salem", "Ayari", "Hajji", "Dridi", "Mabrouk", "Khelifi", "Saidi", "Toumi", "Jebali", "Ferchichi", "Baccouche",
        "Ouertani", "Zouari", "Karoui", "Mzoughi", "Bouzid", "Rezgui", "Hamdi", "Nasri", "Belhaj", "Chaabane", "Guesmi", "Lahmar",
        "Mrad", "Sfaxi", "Triki", "Ben Amor", "Daoud", "Ghorbel", "Jaziri"]
RUES = {1: ["Rue de Marseille", "Avenue de Paris", "Rue d'Angleterre", "Avenue Habib Bourguiba", "Rue Ibn Khaldoun", "Rue de Palestine",
            "Avenue de la Liberté", "Rue Charles de Gaulle"],
        2: ["Avenue Hédi Nouira", "Rue Mustapha Abdessalem", "Avenue de l'UMA", "Rue El Moez", "Avenue Taieb Mhiri", "Rue de l'Erable"],
        3: ["Rue du Lac Biwa", "Rue du Lac Léman", "Avenue de la Bourse", "Rue du Lac Turkana", "Rue du Lac Victoria"],
        4: ["Avenue Habib Bourguiba", "Rue du Maroc", "Rue Taieb Mhiri", "Avenue de la Corniche", "Rue Hédi Chaker", "Rue du Saf Saf"]}
VILLE = {1: "Tunis", 2: "Ennasr", 3: "Les Berges du Lac", 4: "La Marsa"}
PROFIL_HEURE = {10: 0.35, 11: 0.6, 12: 1.6, 13: 1.7, 14: 0.9, 15: 0.45, 16: 0.4, 17: 0.5, 18: 0.75, 19: 1.4, 20: 1.75, 21: 1.4, 22: 0.6}
AFFINITE = {  # attrait d'une categorie selon l'heure
    "Restaurant": {h: (1.3 if h in (12, 13, 19, 20, 21) else 0.8) for h in range(10, 23)},
    "Boulangerie": {h: (1.8 if h in (10, 11) else 1.2 if h in (16, 17, 18) else 0.6) for h in range(10, 23)},
    "Épicerie": {h: (1.4 if h in (10, 11, 17, 18) else 0.9) for h in range(10, 23)},
    "Pharmacie": {h: 1.0 for h in range(10, 23)},
}
JOUR_SEMAINE = {1: 0.9, 2: 0.92, 3: 0.95, 4: 1.0, 5: 1.08, 6: 1.25, 7: 1.15}


def feries(annees):
    """Memes dates que les notebooks (fetes fixes + fetes religieuses approximatives)."""
    fixes = ["01-01", "01-14", "03-20", "04-09", "05-01", "07-25", "08-13", "10-15", "12-17"]
    religieuses = {2026: ["2026-03-20", "2026-03-21", "2026-05-27", "2026-05-28", "2026-06-16", "2026-08-25"],
                   2027: ["2027-03-10", "2027-03-11", "2027-05-17", "2027-05-18", "2027-06-06", "2027-08-15"]}
    res = set()
    for a in annees:
        res |= {date.fromisoformat(f"{a}-{md}") for md in fixes}
        res |= {date.fromisoformat(d) for d in religieuses.get(a, [])}
    return res


# ============================================================================ outils
def km(a, b):
    lat1, lon1, lat2, lon2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 6371.0088 * 2 * math.asin(math.sqrt(h))   # Distances.km utilise le rayon moyen terrestre


def argent(x):
    """Arrondi au millime le plus proche, demi vers le haut (BigDecimal HALF_UP)."""
    from decimal import Decimal, ROUND_HALF_UP
    return Decimal(str(x)).quantize(Decimal("0.001"), rounding=ROUND_HALF_UP)


def minutes(debut, fin):
    if debut is None or fin is None:
        return None
    return round((fin - debut).total_seconds() / 60.0, 2)


def utc(jour, h, mi=0, s=0):
    """Heure locale de Tunis -> UTC (naif)."""
    return datetime(jour.year, jour.month, jour.day) + timedelta(hours=h, minutes=mi, seconds=s) - TUNIS


def local(t):
    return t + TUNIS


# ============================================================================ simulation
def simuler(fin, nb_jours, par_jour, graine):
    r = random.Random(graine)
    jours = [fin - timedelta(days=nb_jours - 1 - i) for i in range(nb_jours)]
    jours_feries = feries({j.year for j in jours}) & set(jours)
    facteur_ferie = {}
    for j in jours_feries:
        facteur_ferie[j] = 1.45 if (j.month, j.day) == (8, 13) else 1.4 if (j.month, j.day) == (8, 25) else 1.3
    # Episodes de pluie (automne et hiver surtout), 1 a 3 jours
    pluie = {}
    i = 0
    while i < len(jours):
        j = jours[i]
        proba = 0.10 if j.month in (10, 11, 12, 1, 2, 3) else 0.08 if j.month == 9 else 0.02
        if r.random() < proba:
            duree = r.choice([1, 2, 2, 3])
            for k in range(duree):
                if i + k < len(jours):
                    pluie[jours[i + k]] = r.uniform(0.6, 1.0)   # intensite
            i += duree + 2
        else:
            i += 1

    # ---------------------------------------------------------------- monde statique
    zones = {}
    for zid, nom, (la0, la1, lo0, lo1), frais, vitesse, poids, couv in ZONES:
        zones[zid] = {"id": zid, "nom": nom, "bbox": (la0, la1, lo0, lo1), "frais": frais, "vitesse": vitesse, "poids": poids,
                      "couverture": couv}

    def point(zid, marge=0.0015):
        la0, la1, lo0, lo1 = zones[zid]["bbox"]
        return (round(r.uniform(la0 + marge, la1 - marge), 6), round(r.uniform(lo0 + marge, lo1 - marge), 6))

    uid = 100
    partenaires, produits = [], []
    pid_produit = 1
    for nom, zid, cat, catalogue, pop in COMMERCES:
        uid += 1
        pos = point(zid, 0.004)
        rue = r.choice(RUES[zid])
        p = {"id": uid, "nom": nom, "zone": zid, "categorie": cat, "pos": pos, "popularite": pop,
             "ponctualite": r.uniform(0.92, 1.18), "annonces": ANNONCES[cat], "horaires": HORAIRES[cat],
             "adresse": f"{r.randint(2, 120)} {rue}, {VILLE[zid]}", "produits": []}
        for nom_p, prix in CATALOGUES[catalogue]:
            pr = {"id": pid_produit, "partenaire": uid, "nom": nom_p, "prix": argent(prix)}
            produits.append(pr)
            p["produits"].append(pr)
            pid_produit += 1
        partenaires.append(p)
    par_zone_partenaires = defaultdict(list)
    for p in partenaires:
        par_zone_partenaires[p["zone"]].append(p)

    coursiers = []
    for i, (prenom, nom, zid) in enumerate(COURSIERS):
        uid += 1
        coursiers.append({"id": uid, "prenom": prenom, "nom": nom, "zone": zid, "vitesse": r.uniform(0.9, 1.12),
                          "repos": (i * 3) % 7 + 1, "vehicule": i + 1})
    par_zone_coursiers = defaultdict(list)
    for c in coursiers:
        par_zone_coursiers[c["zone"]].append(c)

    clients = []
    nb_clients = 1600
    poids_zone = [z["poids"] for z in zones.values()]
    for i in range(nb_clients):
        uid += 1
        zid = r.choices(list(zones), weights=poids_zone)[0]
        pos = point(zid)
        clients.append({"id": uid, "prenom": r.choice(PRENOMS), "nom": r.choice(NOMS), "zone": zid, "pos": pos,
                        "activite": r.lognormvariate(0, 0.9),
                        "adresse": f"{r.randint(1, 160)} {r.choice(RUES[zid])}, {VILLE[zid]}"})
    clients_par_zone = defaultdict(list)
    for c in clients:
        clients_par_zone[c["zone"]].append(c)

    # ---------------------------------------------------------------- commandes
    somme_poids = sum(z["poids"] for z in zones.values())
    somme_profil = sum(PROFIL_HEURE.values())
    moy_semaine = sum(JOUR_SEMAINE.values()) / 7
    commandes = []
    for jour in jours:
        bruit_jour = r.lognormvariate(0, 0.08)
        f_jour = JOUR_SEMAINE[jour.isoweekday()] / moy_semaine * facteur_ferie.get(jour, 1.0) * bruit_jour
        for zid, z in zones.items():
            base = par_jour * z["poids"] / somme_poids * f_jour
            for h in range(HEURE_DEBUT, HEURE_FIN + 1):
                f_pluie = 1.0
                if jour in pluie:
                    f_pluie = 1 + pluie[jour] * (0.45 if h >= 18 else 0.25)
                lam = base * PROFIL_HEURE[h] / somme_profil * f_pluie
                n = _poisson(r, lam)
                for _ in range(n):
                    t = utc(jour, h, r.randint(0, 59), r.randint(0, 59))
                    minute_jour = h * 60
                    ouverts = [p for p in par_zone_partenaires[zid] if p["horaires"][0] <= minute_jour < p["horaires"][1]]
                    p = r.choices(ouverts, weights=[q["popularite"] * AFFINITE[q["categorie"]][h] for q in ouverts])[0]
                    cl = r.choices(clients_par_zone[zid], weights=[c["activite"] for c in clients_par_zone[zid]])[0]
                    commandes.append({"creee": t, "jour": jour, "heure": h, "zone": zid, "partenaire": p, "client": cl,
                                      "pluie": pluie.get(jour, 0.0)})
    commandes.sort(key=lambda c: c["creee"])
    for i, c in enumerate(commandes):
        c["id"] = i + 1
        c["code"] = "FP-" + hashlib.sha1(f"{graine}-{i}".encode()).hexdigest()[:12].upper()
        _panier(r, c)

    # ---------------------------------------------------------------- decision du commerce, preparation
    for c in commandes:
        p, h = c["partenaire"], c["heure"]
        pointe = h in (12, 13, 19, 20, 21)
        x = r.random()
        p_refus = 0.03 + (0.025 if pointe else 0) + 0.02 * c["pluie"]
        if x < 0.012:
            c["statut"] = "ANNULEE"
            c["annulee"] = c["creee"] + timedelta(seconds=r.randint(20, 90))
            c["motif_annulation"] = r.choice(["Changement d'avis", "Erreur dans le panier", "Commande en double"])
            continue
        if x < 0.012 + 0.006:
            c["statut"] = "REFUSEE"
            c["motif_refus"] = "EXPIREE"
            continue
        if x < 0.018 + p_refus:
            c["statut"] = "REFUSEE"
            c["motif_refus"] = r.choices(["TROP_DE_COMMANDES", "RUPTURE", "FERMETURE", "AUTRE"],
                                         weights=[3 if pointe else 1, 3, 1, 1])[0]
            c["commentaire_refus"] = "Commande trop volumineuse" if c["motif_refus"] == "AUTRE" else None
            continue
        c["acceptee"] = c["creee"] + timedelta(seconds=int(min(115, 12 + r.lognormvariate(3.4, 0.5))))
        annonce = r.choice(p["annonces"])
        c["annonce"] = annonce
        reel = annonce * p["ponctualite"] * (1.15 if pointe else 1.0) * (1 + 0.06 * c["pluie"]) * r.lognormvariate(0, 0.12) + r.gauss(0, 1.0)
        c["prete"] = c["acceptee"] + timedelta(minutes=max(2.0, reel))
        if r.random() < 0.004:
            c["statut"] = "ANNULEE"
            c["annulee"] = c["acceptee"] + timedelta(minutes=r.uniform(2, 8))
            c["motif_annulation"] = "Annulée par le service : adresse hors couverture"
            c["annulee_service"] = True
            c.pop("prete")
            continue
        c["statut"] = "A_LIVRER"

    # ---------------------------------------------------------------- dispatch : lots et tournees
    lots = []
    etat = {c["id"]: {"libre": None, "pos": None} for c in coursiers}
    a_livrer = [c for c in commandes if c["statut"] == "A_LIVRER"]
    for c in a_livrer:
        c["dispatch"] = max(c["prete"] - timedelta(minutes=8), c["acceptee"] + timedelta(minutes=1))
    a_livrer.sort(key=lambda c: c["dispatch"])
    deja = set()
    for i, c in enumerate(a_livrer):
        if c["id"] in deja:
            continue
        jour, zid = c["jour"], c["zone"]
        lot_cmds = [c]
        deja.add(c["id"])
        for d in a_livrer[i + 1:i + 40]:
            if len(lot_cmds) == 3:
                break
            if d["id"] in deja or d["zone"] != zid or d["dispatch"] > c["dispatch"] + timedelta(minutes=12):
                continue
            meme_commerce = d["partenaire"] is c["partenaire"]
            if (meme_commerce or km(d["partenaire"]["pos"], c["partenaire"]["pos"]) <= 1.6) \
                    and km(d["client"]["pos"], c["client"]["pos"]) <= 2.8 and r.random() < 0.8:
                lot_cmds.append(d)
                deja.add(d["id"])
        # coursier : ceux de la zone en service, le plus tot disponible ; renfort d'une autre zone si attente > 15 min
        en_service = [k for k in par_zone_coursiers[zid] if k["repos"] != jour.isoweekday()]
        candidats = en_service or par_zone_coursiers[zid]

        def dispo(k):
            l = etat[k["id"]]["libre"]
            return c["dispatch"] if l is None or l < c["dispatch"] else l
        k = min(candidats, key=lambda q: (dispo(q), r.random()))      # a egalite : au hasard (charge equilibree)
        if dispo(k) > c["dispatch"] + timedelta(minutes=15):
            autres = [q for q in coursiers if q["zone"] != zid and q["repos"] != jour.isoweekday()]
            k2 = min(autres, key=lambda q: (dispo(q), r.random()))
            if dispo(k2) + timedelta(minutes=10) < dispo(k):
                k = k2
        depart = dispo(k)
        accepte = depart + timedelta(seconds=r.randint(10, 60))
        pos = etat[k["id"]]["pos"] if etat[k["id"]]["pos"] and etat[k["id"]]["libre"] and etat[k["id"]]["libre"] > depart - timedelta(minutes=30) \
            else point(k["zone"])
        z = zones[zid]
        h = local(accepte).hour
        f_vitesse = k["vitesse"] * (0.82 if h in (12, 13, 18, 19, 20) else 1.0) * (1 - 0.35 * c["pluie"])

        def trajet(a, b):
            v = z["vitesse"] * f_vitesse * r.lognormvariate(0, 0.1)
            return timedelta(minutes=km(a, b) * FACTEUR_DETOUR / max(v, 5) * 60)
        t = accepte
        # collectes : meme commerce d'abord, puis le plus proche
        collectes = sorted(lot_cmds, key=lambda x: km(pos, x["partenaire"]["pos"]))
        itin = []
        dist_lot = 0.0
        precedent = pos
        for x in collectes:
            if x["partenaire"]["pos"] != precedent:
                t += trajet(precedent, x["partenaire"]["pos"])
                dist_lot += km(precedent, x["partenaire"]["pos"]) * FACTEUR_DETOUR
            t = max(t, x["prete"]) + timedelta(minutes=r.uniform(0.5, 2.0))
            x["recuperee"] = t
            precedent = x["partenaire"]["pos"]
            itin.append(f"C:{x['id']}")
        # livraisons : plus proche voisin
        restant = list(lot_cmds)
        while restant:
            x = min(restant, key=lambda y: km(precedent, y["client"]["pos"]))
            restant.remove(x)
            t += trajet(precedent, x["client"]["pos"])
            dist_lot += km(precedent, x["client"]["pos"]) * FACTEUR_DETOUR
            if r.random() < 0.012:
                x["statut"] = "ECHEC"
                t += timedelta(minutes=r.uniform(8, 15))
                x["echec"] = t
                x["motif_echec"] = r.choices(["INJOIGNABLE", "ADRESSE_INTROUVABLE", "REFUS_MARCHANDISE", "REFUS_PAIEMENT", "INCIDENT"],
                                             weights=[5, 2, 1, 1, 1])[0]
            else:
                t += timedelta(minutes=r.uniform(1.5, 4.0))
                x["livree"] = t
                x["statut"] = "LIVREE"
            precedent = x["client"]["pos"]
            itin.append(f"L:{x['id']}")
        etat[k["id"]] = {"libre": t, "pos": precedent}
        lot = {"id": len(lots) + 1, "livreur": k, "itineraire": ";".join(itin), "distance": round(dist_lot, 3),
               "duree": max(1, int((t - accepte).total_seconds() // 60)), "cree": c["dispatch"], "accepte": accepte,
               "taille": len(lot_cmds)}
        lots.append(lot)
        for x in lot_cmds:
            x["lot"] = lot
            x["livreur"] = k
            x["affectee"] = accepte
            regle = km(x["partenaire"]["pos"], x["client"]["pos"]) * FACTEUR_DETOUR / z["vitesse"] * 60
            x["promesse"] = x["acceptee"] + timedelta(minutes=x["annonce"] + regle + 8)

    # ---------------------------------------------------------------- encaissement, decisions d'echec
    fin_histoire = utc(fin, 23, 59, 59)
    for c in commandes:
        if c["statut"] == "LIVREE":
            c["encaisse"] = c["total"]
            c["ecart"] = argent(0)
            if r.random() < 0.004:
                manque = argent(r.choice([0.5, 1.0, 2.0]))
                c["encaisse"] = c["total"] - manque
                c["ecart"] = -manque
                c["motif_ecart"] = "Client sans monnaie suffisante"
            c["remise"] = r.choices(["QR", "CODE", "MANUELLE"], weights=[85, 12, 3])[0]
        if c["statut"] == "ECHEC":
            if c["echec"] > fin_histoire - timedelta(days=2):
                c["decision"] = None                       # a arbitrer par le responsable
            else:
                c["decision"] = r.choices(["RETOUR_PARTENAIRE", "PERTE"], weights=[9, 1])[0]
                c["decision_le"] = c["echec"] + timedelta(hours=r.uniform(1, 20))
                if c["decision"] == "RETOUR_PARTENAIRE":
                    c["statut"] = "RETOURNEE"

    # ---------------------------------------------------------------- finance (ComptabiliteService)
    finances, ledger = [], []
    for c in commandes:
        if c["statut"] != "LIVREE":
            continue
        p, k = c["partenaire"], c["livreur"]
        articles = c["articles"]
        commission = argent(articles * TAUX_COMMISSION / 100)
        mission = round(km(p["pos"], c["client"]["pos"]) * FACTEUR_DETOUR * 1000) / 1000.0
        remuneration = argent(argent(BAREME[0]) + argent(BAREME[1]) * argent(mission))
        compta = c["livree"] + timedelta(seconds=r.randint(1, 4))
        f = {"id": len(finances) + 1, "commande": c, "partenaire": p, "livreur": k, "zone": p["zone"], "articles": articles,
             "commission": commission, "net": articles - commission, "frais": c["frais"], "encaisse": c["encaisse"],
             "ecart": c["ecart"], "remuneration": remuneration, "distance": mission, "livree": c["livree"], "compta": compta,
             "depot": None, "closing_p": None, "closing_c": None}
        finances.append(f)
        ref = c["code"]
        ledger += [("GMV", articles, c["id"], p["id"], None, None, None, f"{ref} : articles vendus", compta),
                   ("COMMISSION", commission, c["id"], p["id"], None, None, None, f"{ref} : commission {TAUX_COMMISSION}.00 %", compta),
                   ("NET_PARTENAIRE", f["net"], c["id"], p["id"], None, None, None, f"{ref} : net dû au commerce", compta),
                   ("FRAIS_LIVRAISON", c["frais"], c["id"], p["id"], None, None, None, f"{ref} : frais de livraison", compta),
                   ("CASH_COURSIER", c["encaisse"], c["id"], p["id"], k["id"], None, None, f"{ref} : espèces encaissées par le livreur", compta),
                   ("REMUNERATION_COURSIER", remuneration, c["id"], None, k["id"], None, None, f"{ref} : mission de {mission} km", compta)]
        if c["ecart"] != 0:
            ledger.append(("ECART_ENCAISSEMENT", abs(c["ecart"]), c["id"], p["id"], k["id"], None, None,
                           f"{ref} : manque à l'encaissement ({c['motif_ecart']})", compta))

    # ---------------------------------------------------------------- depots de cash (CaisseService) et closings (ClosingService)
    karim = coursiers[0]
    depots, closings, releves_p, releves_c = [], [], [], []
    evenements = []
    cash_dernier_jour = defaultdict(lambda: argent(0))
    for f in finances:
        if local(f["compta"]).date() == fin:
            cash_dernier_jour[f["livreur"]["id"]] += f["encaisse"]
    travailles = [j for j in jours if j.isoweekday() != karim["repos"]]
    cash_karim = defaultdict(lambda: argent(0))
    for f in finances:
        if f["livreur"] is karim:
            cash_karim[local(f["compta"]).date()] += f["encaisse"]
    n = 3                                  # au moins 3 jours sans depot, et au-dessus du seuil d'alerte (500 DT)
    while n < 6 and sum((cash_karim[j] for j in travailles[-n:]), argent(0)) < SEUIL_CASH * 1.1:
        n += 1
    jours_karim = travailles[-n:]
    dernier_lundi = max(j for j in jours if j.isoweekday() == 1)
    for jour in jours:
        for k in coursiers:
            if k["repos"] == jour.isoweekday():
                continue
            if k is karim and jour in jours_karim:
                continue                                    # depots en retard : alerte de cash a la demonstration
            if jour == fin and k is not karim and cash_dernier_jour[k["id"]] < 450 and r.random() < 0.75:
                continue                                    # photo prise en fin de journee : certains n'ont pas encore depose
            evenements.append((utc(jour, 23, r.randint(30, 55), r.randint(0, 59)), "depot", k))
        # La derniere semaine terminee reste a cloturer : le closing se valide pendant la demonstration
        if jour.isoweekday() == 1 and jour > jours[0] + timedelta(days=6) and jour != dernier_lundi:
            evenements.append((utc(jour, 10, r.randint(0, 25)), "closing", jour - timedelta(days=7)))
    evenements.sort(key=lambda e: e[0])
    for quand, type_, objet in evenements:
        if type_ == "depot":
            k = objet
            en_main = [f for f in finances if f["livreur"] is k and f["depot"] is None and f["compta"] <= quand]
            if not en_main:
                continue
            attendu = sum((f["encaisse"] for f in en_main), argent(0))
            x = r.random()
            ecart = argent(-r.choice([0.5, 1, 2, 3.5, 5, 12])) if x < 0.03 else argent(r.choice([0.5, 1, 2])) if x < 0.04 else argent(0)
            d = {"id": len(depots) + 1, "livreur": k, "attendu": attendu, "recu": attendu + ecart, "ecart": ecart,
                 "motif": None if ecart == 0 else ("Erreur de rendu de monnaie" if ecart < 0 else "Pourboire laissé dans la caisse"),
                 "nb": len(en_main), "date": quand, "cle": f"seed-depot-{len(depots) + 1:05d}"}
            d["recu_no"] = f"RC-{local(quand).year}-{d['id']:06d}"
            depots.append(d)
            for f in en_main:
                f["depot"] = d
                ledger.append(("DEPOT_CASH", f["encaisse"], f["commande"]["id"], f["partenaire"]["id"], k["id"], d["id"], None,
                               f"{d['recu_no']} : cash de {f['commande']['code']} déposé", quand))
            if ecart != 0:
                ledger.append(("ECART_DEPOT", abs(ecart), None, None, k["id"], d["id"], None,
                               f"{d['recu_no']} : {'manque' if ecart < 0 else 'surplus'} au dépôt ({d['motif']})", quand))
        else:
            lundi = objet
            debut, fin_sem = utc(lundi, 0), utc(lundi + timedelta(days=7), 0)
            a_reverser = [f for f in finances if f["depot"] is not None and f["closing_p"] is None and f["livree"] < fin_sem]
            a_payer = [f for f in finances if f["closing_c"] is None and f["livree"] < fin_sem]
            cl = {"id": len(closings) + 1, "semaine": lundi, "debut": debut, "fin": fin_sem, "valide": quand}
            par_p, par_k = defaultdict(list), defaultdict(list)
            for f in a_reverser:
                par_p[f["partenaire"]["id"]].append(f)
            for f in a_payer:
                par_k[f["livreur"]["id"]].append(f)
            tot_rev, tot_rem = argent(0), argent(0)
            for pid, fs in par_p.items():
                rel = {"id": len(releves_p) + 1, "closing": cl, "partenaire": pid, "nb": len(fs),
                       "ventes": sum((f["articles"] for f in fs), argent(0)), "commission": sum((f["commission"] for f in fs), argent(0)),
                       "net": sum((f["net"] for f in fs), argent(0))}
                releves_p.append(rel)
                tot_rev += rel["net"]
            for kid, fs in par_k.items():
                rel = {"id": len(releves_c) + 1, "closing": cl, "livreur": kid, "nb": len(fs),
                       "distance": round(sum(f["distance"] for f in fs) * 1000) / 1000.0,
                       "remuneration": sum((f["remuneration"] for f in fs), argent(0))}
                releves_c.append(rel)
                tot_rem += rel["remuneration"]
            cl.update({"tot_rev": tot_rev, "tot_rem": tot_rem, "nb_p": len(a_reverser), "nb_m": len(a_payer)})
            closings.append(cl)
            reference = f"Closing semaine du {lundi.isoformat()}"
            for f in a_reverser:
                f["closing_p"] = cl
                ledger.append(("REVERSEMENT_PARTENAIRE", f["net"], f["commande"]["id"], f["partenaire"]["id"], None, None, cl["id"],
                               f"{reference} : {f['commande']['code']}", quand))
            for f in a_payer:
                f["closing_c"] = cl
                ledger.append(("PAIEMENT_COURSIER", f["remuneration"], f["commande"]["id"], None, f["livreur"]["id"], None, cl["id"],
                               f"{reference} : mission {f['commande']['code']}", quand))
    ledger.sort(key=lambda e: e[8])

    # ---------------------------------------------------------------- notes (NotationService : client -> commerce, client -> coursier)
    notations = []
    for c in commandes:
        if c["statut"] != "LIVREE" or r.random() > 0.38:
            continue
        retard = (c["livree"] - c["promesse"]).total_seconds() / 60
        lente = (c["prete"] - c["acceptee"]).total_seconds() / 60 > c["annonce"] * 1.3
        quand = c["livree"] + timedelta(minutes=r.uniform(10, 300))
        np_ = max(1, min(5, round(r.gauss(4.5 - (0.9 if lente else 0) - (0.5 if retard > 10 else 0), 0.7))))
        nk = max(1, min(5, round(r.gauss(4.7 - (0.8 if retard > 10 else 0), 0.55))))
        notations.append((np_, _commentaire(r, np_), c["client"]["id"], c["partenaire"]["id"], c["id"], quand))
        notations.append((nk, None, c["client"]["id"], c["livreur"]["id"], c["id"], quand + timedelta(seconds=5)))
    notations.sort(key=lambda n: n[5])

    # ---------------------------------------------------------------- prospects (US-801 a US-803)
    debut_30 = utc(fin, 0) - timedelta(days=30)
    actifs_zone = {zid: len({c["client"]["id"] for c in commandes if c["zone"] == zid and c["creee"] >= debut_30}) for zid in zones}
    prospects = []
    cats = ["BOULANGERIE", "RESTAURANT", "EPICERIE", "PHARMACIE", "AUTRE"]
    effet = {"RESTAURANT": 0.9, "BOULANGERIE": 0.4, "EPICERIE": 0.0, "PHARMACIE": -0.9, "AUTRE": -1.3}
    noms_p = {"BOULANGERIE": ["Boulangerie", "Pâtisserie"], "RESTAURANT": ["Restaurant", "Café", "Pizzeria", "Fast-food", "Grill"],
              "EPICERIE": ["Épicerie", "Supérette", "Primeur"], "PHARMACIE": ["Pharmacie", "Parapharmacie"],
              "AUTRE": ["Fleuriste", "Librairie", "Boucherie"]}
    suffixes = ["Ennour", "El Amen", "Essalem", "El Baraka", "Ezzahra", "Le Jasmin", "Carthage", "Les Oliviers", "Bel Air", "Du Coin",
                "Elissa", "Dar El Jeld", "La Médina", "Sidi Bou", "Les Pins", "Le Phare", "El Kods", "Errahma", "Ibn Sina", "Hannibal"]
    for i in range(340):
        zid = r.choices(list(zones), weights=[1.0, 1.0, 0.8, 1.0])[0]
        cat = r.choices(cats, weights=[3, 6, 4, 1.5, 1])[0]
        pos = point(zid)
        clients_zone = actifs_zone[zid]
        couverture = round(max(5, min(95, zones[zid]["couverture"] + r.gauss(0, 4))), 1)
        concurrents = min(8, _poisson(r, 2.0))
        distance = round(r.uniform(0.2, 3.2), 2)
        logit = 1.2 + 0.004 * clients_zone - 0.035 * couverture - 0.45 * concurrents - 0.5 * distance + effet[cat]
        proba = 1 / (1 + math.exp(-logit))
        cree = utc(jours[0], 9) + timedelta(days=r.uniform(0, len(jours) - 20))
        u = r.random()
        if u < 0.62:                                          # contacte et clos
            statut = "INSCRIT" if r.random() < proba else "REFUSE"
            statut_le = cree + timedelta(days=r.uniform(3, 18))
        elif u < 0.72:
            statut, statut_le = r.choice(["CONTACTE", "INTERESSE"]), cree + timedelta(days=r.uniform(1, 10))
        else:
            statut, statut_le = "A_CONTACTER", cree
        statut_le = min(statut_le, fin_histoire - timedelta(hours=2))
        nom = f"{r.choice(noms_p[cat])} {r.choice(suffixes)}"
        regle = _score_regle(clients_zone, couverture, concurrents, distance)
        prospects.append({"id": i + 1, "nom": nom, "categorie": cat, "pos": pos, "zone": zid, "source":
                          r.choice(["IMPORT_AUTORISE", "SAISIE_TERRAIN", "PARTENAIRE_RECOMMANDE"]), "clients": clients_zone,
                          "couverture": couverture, "concurrents": concurrents, "distance": distance, "statut": statut,
                          "score": regle, "statut_le": statut_le, "cree": cree,
                          "adresse": f"{r.randint(1, 140)} {r.choice(RUES[zid])}, {VILLE[zid]}"})

    return {"jours": jours, "feries": jours_feries, "pluie": pluie, "zones": zones, "partenaires": partenaires, "produits": produits,
            "coursiers": coursiers, "clients": clients, "commandes": commandes, "lots": lots, "finances": finances,
            "ledger": ledger, "depots": depots, "closings": closings, "releves_p": releves_p, "releves_c": releves_c,
            "notations": notations, "prospects": prospects, "fin": fin, "graine": graine}


def _poisson(r, lam):
    if lam <= 0:
        return 0
    l, k, p = math.exp(-lam), 0, 1.0
    while True:
        p *= r.random()
        if p <= l:
            return k
        k += 1


def _panier(r, c):
    p = c["partenaire"]
    nb = r.choices([1, 2, 3, 4, 5, 6], weights=[2, 4, 3, 2, 1, 1] if p["categorie"] == "Épicerie" else [5, 5, 2, 0.5, 0, 0])[0]
    nb = min(nb, len(p["produits"]))
    lignes = []
    for pr in r.sample(p["produits"], nb):
        q = r.choices([1, 2, 3, 4], weights=[8, 2.5, 0.7, 0.3])[0]
        if pr["prix"] < 2:
            q = r.choice([2, 3, 4, 6])
        lignes.append({"produit": pr, "quantite": q, "sous_total": argent(pr["prix"] * q)})
    from decimal import Decimal
    c["lignes"] = lignes
    c["articles"] = sum((l["sous_total"] for l in lignes), Decimal("0.000"))
    c["frais"] = argent(ZONES[p["zone"] - 1][3])
    c["total"] = c["articles"] + c["frais"]


def _commentaire(r, note):
    if r.random() > 0.25:
        return None
    if note >= 5:
        return r.choice(["Parfait, merci !", "Très bon, comme d'habitude.", "Rapide et chaud.", "Excellent service."])
    if note == 4:
        return r.choice(["Bon, un peu d'attente.", "Bien, rien à redire.", "Bonne qualité."])
    return r.choice(["Commande arrivée froide.", "Trop d'attente.", "Il manquait la sauce.", "Pas à la hauteur cette fois."])


def _score_regle(clients, couverture, concurrents, distance):
    s = 50.0 + min(20.0, clients / 5) + max(0.0, 20.0 - couverture / 5) - min(25.0, 5.0 * concurrents) - min(10.0, 2.0 * distance)
    return round(max(0.0, min(100.0, s)), 1)


# ============================================================================ export IA (memes regles que le backend)
def pluie_mm(m, jour):
    """Cumul de pluie du jour (mm), tel qu'un service meteo le fournirait ; 0 hors episode."""
    i = m["pluie"].get(jour)
    return round(4 + 16 * i, 1) if i else 0.0


def export_ia(m):
    eta = []
    for c in sorted((c for c in m["commandes"] if c["statut"] == "LIVREE"), key=lambda c: c["livree"]):
        p = c["partenaire"]
        acc = local(c["acceptee"])
        eta.append({"commandeId": c["id"], "partenaireId": p["id"], "zoneId": p["zone"], "heure": acc.hour,
                    "jourSemaine": acc.isoweekday(), "preparationAnnonceeMin": c["annonce"],
                    "preparationReelleMin": minutes(c["acceptee"], c["prete"]),
                    "distanceKm": round(km(p["pos"], c["client"]["pos"]) * 1000) / 1000.0,
                    "vitesseZoneKmh": m["zones"][p["zone"]]["vitesse"], "tailleLot": c["lot"]["taille"],
                    "attenteCollecteMin": minutes(c["prete"], c["recuperee"]), "trajetReelMin": minutes(c["recuperee"], c["livree"]),
                    "pluieMm": pluie_mm(m, acc.date())})
    compte = defaultdict(int)
    for c in m["commandes"]:
        t = local(c["creee"])
        compte[(c["partenaire"]["zone"], t.date(), t.hour)] += 1
    # partenairesOuverts : commerces de la zone ouverts sur le creneau d'apres leurs horaires (meme regle que PrevisionService.ouverts)
    horaires_zone = defaultdict(list)
    for p in m["partenaires"]:
        horaires_zone[p["zone"]].append(p["horaires"])
    demande = []
    for zid in sorted(m["zones"]):
        for jour in m["jours"]:
            for h in range(HEURE_DEBUT, HEURE_FIN + 1):
                ouverts = sum(1 for o, f in horaires_zone[zid] if o <= h * 60 < f)
                demande.append({"zoneId": zid, "date": jour.isoformat(), "heure": h, "jourSemaine": jour.isoweekday(),
                                "ferie": jour in m["feries"], "partenairesOuverts": ouverts, "commandes": compte.get((zid, jour, h), 0),
                                "pluieMm": pluie_mm(m, jour)})
    prospection = [{"id": p["id"], "categorie": p["categorie"], "distanceClientsKm": p["distance"], "clientsZone": p["clients"],
                    "couvertureZonePct": p["couverture"], "concurrentsProches": p["concurrents"], "converti": p["statut"] == "INSCRIT"}
                   for p in sorted(m["prospects"], key=lambda p: p["statut_le"], reverse=True) if p["statut"] in ("INSCRIT", "REFUSE")]
    return {"eta": eta, "demande": demande, "prospection": prospection}


# ============================================================================ SQL
def _sql(v):
    from decimal import Decimal
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "1" if v else "0"
    if isinstance(v, Decimal):
        return format(v, "f")
    if isinstance(v, (int, float)):
        return repr(v)
    if isinstance(v, datetime):
        return "'" + v.strftime("%Y-%m-%d %H:%M:%S.%f") + "'"
    if isinstance(v, date):
        return "'" + v.isoformat() + "'"
    if isinstance(v, Raw):
        return v.texte
    return "'" + str(v).replace("\\", "\\\\").replace("'", "''") + "'"


class Raw:
    def __init__(self, texte):
        self.texte = texte


def inserer(out, table, colonnes, lignes, attendues, par=400):
    manquantes = [c for c in attendues.get(table, []) if c not in colonnes]
    if manquantes:
        raise SystemExit(f"{table} : colonnes obligatoires non fournies {manquantes}")
    for i in range(0, len(lignes), par):
        out.write(f"INSERT INTO `{table}` ({', '.join('`' + c + '`' for c in colonnes)}) VALUES\n")
        out.write(",\n".join("(" + ", ".join(_sql(v) for v in l) + ")" for l in lignes[i:i + par]))
        out.write(";\n")


def ecrire_sql(m, chemin, schema):
    from decimal import Decimal
    tables = {e["table"]: e for e in schema.values()}
    # colonnes obligatoires par table (hors heritage : le parent porte ses propres colonnes)
    attendues = {t: [c["colonne"] for c in e["champs"] if c["obligatoire"]] for t, e in tables.items()}
    for e in schema.values():
        if e["parent"]:
            attendues[e["table"]] = [c["colonne"] for c in e["champs"] if c["obligatoire"]] + ["id"]
    H = Raw("@fp_hash")
    debut_compte = utc(m["jours"][0], 8) - timedelta(days=20)
    import io
    out = io.StringIO()
    if True:
        out.write("-- FleetPulse : donnees SIMULEES (generer_donnees.py). A presenter comme une simulation.\n")
        out.write(f"-- Historique du {m['jours'][0]} au {m['fin']} (heure de Tunis), graine {m['graine']}.\n")
        out.write("-- Base NEUVE uniquement : demarrer une fois le backend (tables creees, compte admin cree), l'arreter, puis :\n")
        out.write("--   docker compose exec -T mysql mysql -uroot -pfleetpulse livraison < outils/donnees/sortie/seed_fleetpulse.sql\n")
        out.write("-- Tous les comptes simules ont le mot de passe du compte admin (admin12345 par defaut).\n\n")
        out.write("SET NAMES utf8mb4;\nSET time_zone = '+00:00';\n\n")
        # ---- verifications prealables
        out.write("DROP PROCEDURE IF EXISTS fp_seed_verifier;\nDELIMITER //\nCREATE PROCEDURE fp_seed_verifier()\nBEGIN\n")
        out.write("  DECLARE manque TEXT;\n")
        out.write("  DROP TEMPORARY TABLE IF EXISTS fp_attendu;\n  CREATE TEMPORARY TABLE fp_attendu (t VARCHAR(64), c VARCHAR(64));\n")
        out.write("@@VERIF@@")
        out.write("  SELECT GROUP_CONCAT(CONCAT(a.t, '.', a.c) SEPARATOR ', ') INTO manque FROM fp_attendu a\n"
                  "    LEFT JOIN information_schema.columns s ON s.table_schema = DATABASE() AND s.table_name = a.t AND s.column_name = a.c\n"
                  "    WHERE s.column_name IS NULL;\n")
        out.write("  IF manque IS NOT NULL THEN\n    SET manque = CONCAT('Colonnes absentes : ', LEFT(manque, 100));\n"
                  "    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = manque;\n  END IF;\n")
        out.write("  IF (SELECT COUNT(*) FROM livraison) > 0 OR (SELECT COUNT(*) FROM zone) > 0 THEN\n"
                  "    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Base non vide : utiliser une base neuve (zones et commandes vides).';\n  END IF;\n")
        out.write(f"  IF (SELECT COUNT(*) FROM utilisateur WHERE email = '{ADMIN}') = 0 THEN\n"
                  "    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Compte admin absent : demarrer le backend une fois avant le seed.';\n  END IF;\n")
        out.write("  IF (SELECT COUNT(*) FROM utilisateur WHERE id >= 100 AND id < 2000) > 0 THEN\n"
                  "    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Des comptes occupent deja les identifiants 100 a 1999.';\n  END IF;\n")
        out.write("  DROP TEMPORARY TABLE fp_attendu;\nEND//\nDELIMITER ;\nCALL fp_seed_verifier();\nDROP PROCEDURE fp_seed_verifier;\n\n")
        out.write(f"SET @fp_hash = (SELECT mot_de_passe_hash FROM utilisateur WHERE email = '{ADMIN}');\n\nSTART TRANSACTION;\n\n")

        # ---- zones et baremes
        lignes = []
        for z in m["zones"].values():
            la0, la1, lo0, lo1 = z["bbox"]
            wkt = f"POLYGON (({lo0} {la0}, {lo1} {la0}, {lo1} {la1}, {lo0} {la1}, {lo0} {la0}))"
            lignes.append((z["id"], z["nom"], wkt, Decimal(z["frais"]), la0, la1, lo0, lo1, z["vitesse"], z["id"] in (1, 2, 3)))
        inserer(out, "zone", ["id", "nom", "polygone", "frais_livraison", "min_latitude", "max_latitude", "min_longitude",
                              "max_longitude", "vitesse_moyenne_kmh", "pilote"], lignes, attendues)
        inserer(out, "bareme_zone", ["id", "zone_id", "base", "par_km", "modifie_le", "modifie_par"],
                [(z["id"], z["id"], Decimal(BAREME[0]), Decimal(BAREME[1]), debut_compte, ADMIN) for z in m["zones"].values()], attendues)
        # ---- vehicules
        inserer(out, "vehicule", ["id", "immatriculation", "type", "capacite_kg", "consommation_litres100_km", "actif"],
                [(k["vehicule"], f"{180 + k['vehicule'] * 7} TU {4100 + k['vehicule'] * 37}", "Scooter", 25.0, 3.0, True)
                 for k in m["coursiers"]], attendues)
        # ---- utilisateurs
        u = []
        for i, c in enumerate(m["clients"]):
            u.append((c["id"], c["nom"], c["prenom"], f"client{i + 1:04d}@demo.fleetpulse.tn", f"+216 2{(i * 7919) % 10000000:07d}", True, H,
                      "CLIENT", "ACTIF", debut_compte + timedelta(days=(i % 60))))
        for p in m["partenaires"]:
            slug = "".join(ch for ch in _ascii(p["nom"]).lower() if ch.isalnum())[:24]
            u.append((p["id"], p["nom"], "Gérant", f"{slug}@partenaire.fleetpulse.tn", f"+216 7{p['id'] * 1013 % 10000000:07d}", True, H,
                      "PARTENAIRE", "ACTIF", debut_compte))
        for k in m["coursiers"]:
            email = f"{_ascii(k['prenom']).lower()}.{_ascii(k['nom']).lower().replace(' ', '')}@livreur.fleetpulse.tn"
            u.append((k["id"], k["nom"], k["prenom"], email, f"+216 5{k['id'] * 2017 % 10000000:07d}", True, H, "LIVREUR", "ACTIF",
                      debut_compte))
        inserer(out, "utilisateur", ["id", "nom", "prenom", "email", "telephone", "telephone_verifie", "mot_de_passe_hash", "role",
                                     "statut", "date_creation"], u, attendues)
        inserer(out, "client", ["id", "recevoir_invitations_quartier"], [(c["id"], True) for c in m["clients"]], attendues)
        # Chez Amira, commerce de la demo, ouvre a 8 h (soutenance possible le matin) ; l'historique simule garde 11 h
        inserer(out, "partenaire", ["id", "groupes_quartier_actifs", "nom_commerce", "categorie", "adresse", "latitude", "longitude",
                                    "matricule_fiscal", "zone_id", "ouvert", "heure_ouverture", "heure_fermeture", "jours_ouverts",
                                    "expirations_consecutives"],
                [(p["id"], False, p["nom"], p["categorie"], p["adresse"], p["pos"][0], p["pos"][1], f"{1400000 + p['id']}/A/M/000",
                  p["zone"], True, 8 * 60 if p["nom"] == "Chez Amira" else p["horaires"][0], p["horaires"][1], 127, 0) for p in m["partenaires"]], attendues)
        fin_dt = utc(m["fin"], 22)
        # Coursiers en ligne au debut de la demo : personne a Tunis Centre (Karim se met disponible pendant la demo et
        # recoit donc l'offre) ni a La Marsa (alertes de couverture visibles dans Previsions) ; Ennasr et le Lac sont
        # couverts par des coursiers sans affectation secondaire vers Tunis Centre (i % 3 != 0).
        en_ligne = {i for i, k in enumerate(m["coursiers"]) if k["zone"] in (2, 3) and i % 3 != 0}
        inserer(out, "livreur", ["id", "vehicule_id", "numero_identite", "vehicule_declare", "disponible", "derniere_latitude",
                                 "derniere_longitude", "disponibilite_miseajour_le", "derniere_position_le"],
                [(k["id"], k["vehicule"], f"0{8000000 + k['id'] * 131}", "Scooter 125 cm3", i in en_ligne,
                  _centre(m, k["zone"])[0], _centre(m, k["zone"])[1], fin_dt, fin_dt) for i, k in enumerate(m["coursiers"])], attendues)
        aff = [(i + 1, k["id"], k["zone"], "PRINCIPALE", debut_compte) for i, k in enumerate(m["coursiers"])]
        voisines = {1: 2, 2: 1, 3: 1, 4: 3}
        aff += [(len(m["coursiers"]) + i + 1, k["id"], voisines[k["zone"]], "SECONDAIRE", debut_compte)
                for i, k in enumerate(m["coursiers"]) if i % 3 == 0]
        inserer(out, "affectation_zone", ["id", "livreur_id", "zone_id", "type", "date_creation"], aff, attendues)
        inserer(out, "produit", ["id", "partenaire_id", "nom", "prix", "disponible"],
                [(p["id"], p["partenaire"], p["nom"], p["prix"], True) for p in m["produits"]], attendues)
        # ---- lots
        inserer(out, "lot", ["id", "statut", "livreur_id", "itineraire", "distance_km", "duree_minutes", "source", "cree_le", "accepte_le"],
                [(l["id"], "ACCEPTE", l["livreur"]["id"], l["itineraire"], l["distance"], l["duree"], "IA", l["cree"], l["accepte"])
                 for l in m["lots"]], attendues)
        # ---- commandes
        cols = ["id", "code_suivi", "adresse", "latitude", "longitude", "creneau_debut", "creneau_fin", "statut", "mode_paiement",
                "statut_paiement", "carte_annulee", "type_livraison", "mode_livraison", "distance_km", "frais_livraison",
                "supplement_immediat", "montantacollecter", "date_creation", "client_id", "partenaire_id", "nom_partenaire", "nom_zone",
                "montant_articles", "total", "temps_preparation_minutes", "acceptee_le", "motif_refus", "commentaire_refus",
                "prete_prevue_le", "nb_ajustements_preparation", "preparation_debut_le", "prete_le", "livreur_id", "affectee_le",
                "motif_echec", "commentaire_echec", "echec_le", "decision_echec", "decision_echec_le", "code_collecte", "recuperee_le",
                "livree_le", "montant_encaisse", "ecart_encaissement", "motif_ecart", "mode_remise", "annulee_le", "motif_annulation",
                "annulee_par_service", "lot_id", "quartier_seule", "voisins_quartier", "promesse_livraison", "source_promesse"]
        lignes = []
        alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
        for c in m["commandes"]:
            p, cl = c["partenaire"], c["client"]
            st = c["statut"]
            livree = st == "LIVREE"
            k = c.get("livreur")
            code = "".join(alphabet[int(ch, 16) * 7 % len(alphabet)] for ch in c["code"][3:9]) if c.get("recuperee") else None
            lignes.append((c["id"], c["code"], cl["adresse"], cl["pos"][0], cl["pos"][1], c["creee"], c["creee"], st, "COD",
                           "ENCAISSE" if livree else "A_LA_LIVRAISON", False, "IMMEDIATE", "PRIVEE",
                           round(km(p["pos"], cl["pos"]) * FACTEUR_DETOUR, 3), float(c["frais"]), 0.0, float(c["total"]), c["creee"],
                           cl["id"], p["id"], p["nom"], m["zones"][p["zone"]]["nom"], c["articles"], c["total"], c.get("annonce"),
                           c.get("acceptee"), c.get("motif_refus"), c.get("commentaire_refus"),
                           c["acceptee"] + timedelta(minutes=c["annonce"]) if c.get("acceptee") else None,
                           0 if c.get("acceptee") else None, c.get("acceptee"), c.get("prete"), k["id"] if k else None, c.get("affectee"),
                           c.get("motif_echec"), "Client injoignable après trois appels" if c.get("motif_echec") == "INJOIGNABLE" else None,
                           c.get("echec"), c.get("decision"), c.get("decision_le"), code, c.get("recuperee"), c.get("livree"),
                           c.get("encaisse"), c.get("ecart"), c.get("motif_ecart"), c.get("remise"), c.get("annulee"),
                           c.get("motif_annulation"), c.get("annulee_service", False) if st == "ANNULEE" else None,
                           c["lot"]["id"] if c.get("lot") else None, False, 0, c.get("promesse"), "REGLES" if c.get("promesse") else None))
        inserer(out, "livraison", cols, lignes, attendues, par=300)
        lignes, lid = [], 1
        for c in m["commandes"]:
            for l in c["lignes"]:
                lignes.append((lid, c["id"], l["produit"]["id"], l["produit"]["nom"], l["quantite"], l["produit"]["prix"], l["sous_total"]))
                lid += 1
        inserer(out, "ligne_commande", ["id", "commande_id", "produit_id", "nom_produit", "quantite", "prix_unitaire", "sous_total"],
                lignes, attendues, par=800)
        # ---- caisse, closings, finance, ledger
        inserer(out, "depot_cash", ["id", "numero_recu", "livreur_id", "montant_attendu", "montant_recu", "ecart", "motif_ecart",
                                    "statut", "nb_commandes", "date", "enregistre_par", "cle_idempotence"],
                [(d["id"], d["recu_no"], d["livreur"]["id"], d["attendu"], d["recu"], d["ecart"], d["motif"],
                  "RAPPROCHE" if d["ecart"] == 0 else "ECART", d["nb"], d["date"], ADMIN, d["cle"]) for d in m["depots"]], attendues)
        inserer(out, "closing", ["id", "semaine", "debut", "fin", "valide_le", "valide_par", "total_reversements", "total_remunerations",
                                 "nb_commandes_partenaires", "nb_missions"],
                [(c["id"], c["semaine"], c["debut"], c["fin"], c["valide"], ADMIN, c["tot_rev"], c["tot_rem"], c["nb_p"], c["nb_m"])
                 for c in m["closings"]], attendues)
        inserer(out, "finance_commande", ["id", "commande_id", "partenaire_id", "livreur_id", "zone_id", "montant_articles",
                                          "taux_commission", "commission", "net_partenaire", "frais_livraison", "montant_encaisse",
                                          "ecart_encaissement", "remuneration_coursier", "distance_km", "livree_le", "comptabilise_le",
                                          "depot_id", "closing_partenaire_id", "closing_coursier_id"],
                [(f["id"], f["commande"]["id"], f["partenaire"]["id"], f["livreur"]["id"], f["zone"], f["articles"],
                  Decimal(f"{TAUX_COMMISSION}.00"), f["commission"], f["net"], f["frais"], f["encaisse"], f["ecart"], f["remuneration"],
                  f["distance"], f["livree"], f["compta"], f["depot"]["id"] if f["depot"] else None,
                  f["closing_p"]["id"] if f["closing_p"] else None, f["closing_c"]["id"] if f["closing_c"] else None)
                 for f in m["finances"]], attendues)
        inserer(out, "ecriture_ledger", ["id", "type", "montant", "commande_id", "partenaire_id", "livreur_id", "depot_id", "closing_id",
                                         "libelle", "date"],
                [(i + 1,) + e for i, e in enumerate(m["ledger"])], attendues, par=1000)
        inserer(out, "releve_reversement", ["id", "closing_id", "partenaire_id", "nb_commandes", "ventes", "commission", "net"],
                [(x["id"], x["closing"]["id"], x["partenaire"], x["nb"], x["ventes"], x["commission"], x["net"]) for x in m["releves_p"]],
                attendues)
        inserer(out, "releve_coursier", ["id", "closing_id", "livreur_id", "nb_missions", "distance_km", "remuneration"],
                [(x["id"], x["closing"]["id"], x["livreur"], x["nb"], x["distance"], x["remuneration"]) for x in m["releves_c"]], attendues)
        inserer(out, "notation", ["id", "note", "commentaire", "auteur_id", "cible_id", "commande_id", "date"],
                [(i + 1,) + n for i, n in enumerate(m["notations"])], attendues, par=800)
        inserer(out, "prospect", ["id", "nom", "categorie", "adresse", "latitude", "longitude", "source", "zone_id", "clients_zone",
                                  "couverture_zone_pct", "concurrents_proches", "distance_clients_km", "statut", "score", "score_modele",
                                  "statut_le", "cree_le"],
                [(p["id"], p["nom"], p["categorie"], p["adresse"], p["pos"][0], p["pos"][1], p["source"], p["zone"], p["clients"],
                  p["couverture"], p["concurrents"], p["distance"], p["statut"], p["score"], "regle", p["statut_le"], p["cree"])
                 for p in m["prospects"]], attendues)
        # Pluie simulee du jour, lue par MeteoService avant Open-Meteo (journal permanent, source SIMULATION)
        out.write(f"DELETE FROM `meteo_jour` WHERE `jour` BETWEEN '{m['jours'][0]}' AND '{m['fin']}';\n")
        inserer(out, "meteo_jour", ["jour", "pluie_mm", "source", "releve_le"],
                [(j, pluie_mm(m, j), "SIMULATION", utc(j, 23, 59)) for j in m["jours"]], attendues)
        out.write("\nCOMMIT;\n")
    verif = sorted({(t, c) for t, cols in _colonnes_utilisees().items() for c in cols})
    lignes_verif = "".join("  INSERT INTO fp_attendu VALUES " + ", ".join(f"('{t}','{c}')" for t, c in verif[i:i + 60]) + ";\n"
                           for i in range(0, len(verif), 60))
    with open(chemin, "w", encoding="utf-8") as f:
        f.write(out.getvalue().replace("@@VERIF@@", lignes_verif, 1))
    return _colonnes_utilisees()


_COLS = defaultdict(set)


def _colonnes_utilisees():
    return _COLS


_inserer_original = inserer


def inserer(out, table, colonnes, lignes, attendues, par=400):  # noqa: F811 - memorise les colonnes pour la verification
    _COLS[table].update(colonnes)
    return _inserer_original(out, table, colonnes, lignes, attendues, par)


def _ascii(s):
    import unicodedata
    return unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()


def _centre(m, zid):
    la0, la1, lo0, lo1 = m["zones"][zid]["bbox"]
    return (round((la0 + la1) / 2, 6), round((lo0 + lo1) / 2, 6))


# ============================================================================ controle et resume
def resume(m, export):
    from decimal import Decimal
    st = defaultdict(int)
    for c in m["commandes"]:
        st[c["statut"]] += 1
    gmv = sum((f["articles"] for f in m["finances"]), Decimal(0))
    en_main = defaultdict(lambda: Decimal(0))
    for f in m["finances"]:
        if f["depot"] is None:
            en_main[f"{f['livreur']['prenom']} {f['livreur']['nom']}"] += f["encaisse"]
    tailles = defaultdict(int)
    for l in m["lots"]:
        tailles[l["taille"]] += 1
    return {
        "periode": f"{m['jours'][0]} -> {m['fin']}", "jours": len(m["jours"]),
        "feries": sorted(d.isoformat() for d in m["feries"]), "joursDePluie": sorted(d.isoformat() for d in m["pluie"]),
        "commandes": len(m["commandes"]), "commandesParJour": round(len(m["commandes"]) / len(m["jours"]), 1),
        "statuts": dict(sorted(st.items())), "lotsParTaille": dict(sorted(tailles.items())),
        "gmvDT": str(gmv), "panierMoyenDT": str(round(gmv / max(1, len(m["finances"])), 3)),
        "commissionsDT": str(sum((f["commission"] for f in m["finances"]), Decimal(0))),
        "fraisDT": str(sum((f["frais"] for f in m["finances"]), Decimal(0))),
        "remunerationsDT": str(sum((f["remuneration"] for f in m["finances"]), Decimal(0))),
        "depots": len(m["depots"]), "closings": len(m["closings"]), "notations": len(m["notations"]),
        "cashEnMainDT": {k: str(v) for k, v in sorted(en_main.items(), key=lambda kv: -kv[1])},
        "lignes": {"utilisateurs": len(m["clients"]) + len(m["partenaires"]) + len(m["coursiers"]), "livraison": len(m["commandes"]),
                   "ligne_commande": sum(len(c["lignes"]) for c in m["commandes"]), "lot": len(m["lots"]),
                   "finance_commande": len(m["finances"]), "ecriture_ledger": len(m["ledger"]), "depot_cash": len(m["depots"]),
                   "closing": len(m["closings"]), "releve_reversement": len(m["releves_p"]), "releve_coursier": len(m["releves_c"]),
                   "notation": len(m["notations"]), "prospect": len(m["prospects"]), "produit": len(m["produits"])},
        "export": {"eta": len(export["eta"]), "demande": len(export["demande"]), "prospection": len(export["prospection"]),
                   "prospectsInscrits": sum(1 for p in export["prospection"] if p["converti"])},
    }


def ecrire_verification(chemin, res):
    l = res["lignes"]
    requetes = [
        ("utilisateurs simules", "SELECT COUNT(*) FROM utilisateur WHERE id BETWEEN 100 AND 1999", l["utilisateurs"]),
        ("commandes", "SELECT COUNT(*) FROM livraison", l["livraison"]),
        ("lignes de commande", "SELECT COUNT(*) FROM ligne_commande", l["ligne_commande"]),
        ("lots", "SELECT COUNT(*) FROM lot", l["lot"]),
        ("finance", "SELECT COUNT(*) FROM finance_commande", l["finance_commande"]),
        ("ecritures", "SELECT COUNT(*) FROM ecriture_ledger", l["ecriture_ledger"]),
        ("depots", "SELECT COUNT(*) FROM depot_cash", l["depot_cash"]),
        ("closings", "SELECT COUNT(*) FROM closing", l["closing"]),
        ("notes", "SELECT COUNT(*) FROM notation", l["notation"]),
        ("prospects", "SELECT COUNT(*) FROM prospect", l["prospect"]),
        ("jours de pluie simules", "SELECT COUNT(*) FROM meteo_jour WHERE source = 'SIMULATION' AND pluie_mm > 0", len(res["joursDePluie"])),
        ("GMV (DT)", "SELECT SUM(montant) FROM ecriture_ledger WHERE type = 'GMV'", res["gmvDT"]),
        ("commandes livrees", "SELECT COUNT(*) FROM livraison WHERE statut = 'LIVREE'", res["statuts"].get("LIVREE", 0)),
    ]
    with open(chemin, "w", encoding="utf-8") as f:
        f.write("-- Controle apres le seed : chaque ligne affiche la valeur trouvee et la valeur attendue.\n")
        f.write(" UNION ALL\n".join(f"SELECT '{n}' AS controle, ({q}) AS trouve, '{v}' AS attendu" for n, q, v in requetes) + ";\n")
        f.write("-- Comptes de demonstration (mot de passe = celui de l'admin) :\n")
        f.write("SELECT email, role FROM utilisateur WHERE email IN ('client0001@demo.fleetpulse.tn', "
                "'chezamira@partenaire.fleetpulse.tn', 'karim.bouaziz@livreur.fleetpulse.tn');\n")


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    from datetime import timezone
    hier = (datetime.now(timezone.utc).replace(tzinfo=None) + TUNIS).date() - timedelta(days=1)
    a.add_argument("--fin", type=date.fromisoformat, default=hier, help="dernier jour d'historique (defaut : hier)")
    a.add_argument("--jours", type=int, default=120)
    a.add_argument("--commandes-par-jour", type=float, default=70)
    a.add_argument("--graine", type=int, default=2026)
    a.add_argument("--sortie", default="sortie")
    ici = os.path.dirname(os.path.abspath(__file__))
    candidats = [os.path.join(ici, *([".."] * n), "backend", "src", "main", "java", "com", "fleetpulse", "livraison", "Model") for n in (0, 1, 2, 3)]
    a.add_argument("--modele", default=next((c for c in candidats if os.path.isdir(c)), ""),
                   help="dossier des entites JPA (controle des colonnes obligatoires) ; trouve automatiquement dans le depot")
    args = a.parse_args()
    os.makedirs(args.sortie, exist_ok=True)
    m = simuler(args.fin, args.jours, args.commandes_par_jour, args.graine)
    export = export_ia(m)
    with open(os.path.join(args.sortie, "export.json"), "w", encoding="utf-8") as f:
        json.dump(export, f, ensure_ascii=False)
    schema = {}
    if not os.path.isdir(args.modele or ""):
        print("Attention : entites JPA introuvables, le controle des colonnes obligatoires est saute (--modele pour l'indiquer).")
    else:
        import importlib.util
        spec = importlib.util.spec_from_file_location("schema", os.path.join(os.path.dirname(os.path.abspath(__file__)), "schema.py"))
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        schema = mod.lire(args.modele)
    ecrire_sql(m, os.path.join(args.sortie, "seed_fleetpulse.sql"), schema)
    res = resume(m, export)
    ecrire_verification(os.path.join(args.sortie, "verifier_seed.sql"), res)
    with open(os.path.join(args.sortie, "resume.json"), "w", encoding="utf-8") as f:
        json.dump(res, f, ensure_ascii=False, indent=2)
    print(json.dumps(res, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()

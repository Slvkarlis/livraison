"""Lit les entites JPA (backend/.../Model/*.java) et en deduit les tables et colonnes MySQL que Hibernate cree.

Regles reproduites :
- nommage physique Spring Boot / Hibernate (CamelCaseToUnderscoresNamingStrategy), puis minuscules ;
- @ManyToOne / @OneToOne proprietaire : colonne <propriete>_id (sauf @JoinColumn(name=...)) ;
- @Inheritance(JOINED) : les champs herites restent dans la table du parent ; la table fille a id + ses champs ;
- colonne NOT NULL si : @Column(nullable = false), type primitif (int, double, boolean, long), @Id,
  ou @ManyToOne(optional = false) ; une valeur par defaut via columnDefinition "default ..." rend la colonne facultative.
"""
import os
import re
import sys

PRIMITIFS = {"int", "long", "double", "float", "boolean", "short", "byte"}


def nom_physique(nom):
    b = list(nom.replace(".", "_"))
    i = 1
    while i < len(b) - 1:
        av, c, ap = b[i - 1], b[i], b[i + 1]
        if (av.islower() or av.isdigit()) and c.isupper() and (ap.islower() or ap.isdigit()):
            b.insert(i, "_")
            i += 1
        i += 1
    return "".join(b).lower()


def _sans_commentaires(src):
    src = re.sub(r"/\*.*?\*/", "", src, flags=re.S)
    return re.sub(r"//[^\n]*", "", src)


def _corps_classe(src):
    m = re.search(r"\bclass\s+(\w+)(?:\s+extends\s+(\w+))?[^{]*\{", src)
    debut = m.end()
    prof, i = 1, debut
    while prof and i < len(src):
        prof += {"{": 1, "}": -1}.get(src[i], 0)
        i += 1
    return m.group(1), m.group(2), src[:m.start()], src[debut:i - 1]


def _instructions(corps):
    """Instructions de profondeur 0 (hors corps de methodes), terminees par ';'."""
    res, cour, prof, par = [], [], 0, 0
    for ch in corps:
        if ch == "{":
            prof += 1
            if prof == 1:
                cour = []          # debut d'un bloc de methode : on jette l'entete
            continue
        if ch == "}":
            prof -= 1
            if prof == 0:
                cour = []
            continue
        if prof:
            continue
        par += {"(": 1, ")": -1}.get(ch, 0)
        if ch == ";" and par == 0:
            res.append("".join(cour).strip())
            cour = []
        else:
            cour.append(ch)
    return res


def _annotations(texte):
    """Retire les annotations (parentheses imbriquees comprises) ; renvoie (annotations, reste)."""
    annots, reste, i = [], [], 0
    while i < len(texte):
        if texte[i] == "@":
            j = i + 1
            while j < len(texte) and (texte[j].isalnum() or texte[j] in "._"):
                j += 1
            k = j
            while k < len(texte) and texte[k].isspace():
                k += 1
            if k < len(texte) and texte[k] == "(":
                prof, k2 = 0, k
                while k2 < len(texte):
                    prof += {"(": 1, ")": -1}.get(texte[k2], 0)
                    k2 += 1
                    if prof == 0:
                        break
                annots.append(texte[i:k2])
                i = k2
            else:
                annots.append(texte[i:j])
                i = j
        else:
            reste.append(texte[i])
            i += 1
    return annots, "".join(reste)


def lire(dossier):
    entites = {}
    for f in sorted(os.listdir(dossier)):
        if not f.endswith(".java"):
            continue
        src = _sans_commentaires(open(os.path.join(dossier, f), encoding="utf-8").read())
        if "@Entity" not in src:
            continue
        nom, parent, entete, corps = _corps_classe(src)
        table = re.search(r'@Table\s*\(\s*name\s*=\s*"(\w+)"', entete)
        champs = []
        for ins in _instructions(corps):
            annots, reste = _annotations(ins)
            reste = " ".join(reste.split())
            if not reste or "(" in reste.split("=")[0] or re.search(r"\bstatic\b", reste):
                continue
            decl = reste.split("=")[0].strip()
            decl = re.sub(r"\b(private|protected|public|final|transient)\b", "", decl).strip()
            m = re.match(r"([\w.<>, ?]+?)\s+(\w+(?:\s*,\s*\w+)*)$", decl)
            if not m:
                continue
            typ = m.group(1).replace(" ", "").split(".")[-1]
            a = " ".join(annots)
            if "@Transient" in a or "@OneToMany" in a or "@ManyToMany" in a or "mappedBy" in a or "@ElementCollection" in a:
                continue
            for nom_champ in [n.strip() for n in m.group(2).split(",")]:
                col = re.search(r'@(?:Join)?Column\s*\([^)]*\bname\s*=\s*"(\w+)"', a)
                relation = "@ManyToOne" in a or "@OneToOne" in a
                if col:
                    colonne = col.group(1)
                else:
                    colonne = nom_physique(nom_champ) + ("_id" if relation else "")
                defn = re.search(r'columnDefinition\s*=\s*"([^"]*)"', a)
                defaut = bool(defn and "default" in defn.group(1).lower())
                obligatoire = ("nullable = false" in a or "nullable=false" in a or typ in PRIMITIFS or "@Id" in a
                               or ("optional = false" in a and relation)) and not defaut
                champs.append({"champ": nom_champ, "colonne": colonne, "type": typ, "obligatoire": obligatoire,
                               "relation": relation, "id": "@Id" in a,
                               "enum_ordinal": ("@Enumerated" not in a and typ[:1].isupper() and typ not in
                                                {"String", "Long", "Integer", "Double", "Boolean", "Instant", "BigDecimal",
                                                 "LocalDate", "Polygon"} and not relation)})
        entites[nom] = {"table": table.group(1) if table else nom_physique(nom), "parent": parent, "champs": champs,
                        "joined": "InheritanceType.JOINED" in entete}
    return entites


if __name__ == "__main__":
    dossier = sys.argv[1]
    e = lire(dossier)
    for nom in sys.argv[2:]:
        x = e[nom]
        print(f"== {nom} -> table {x['table']} (parent {x['parent']})")
        for c in x["champs"]:
            print(f"   {c['colonne']:32s} {c['type']:16s} {'NOT NULL' if c['obligatoire'] else ''} {'ORDINAL!' if c['enum_ordinal'] else ''}")

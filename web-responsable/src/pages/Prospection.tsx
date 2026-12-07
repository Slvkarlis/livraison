import { useCallback, useEffect, useRef, useState } from 'react';
import { Chiffre, StatHero, StatTuile } from '../composants/luxe';
import { api, type EtatDecouverte, type ProspectVue } from '../api';
import { CarteDecouverte, IconeIa } from '../composants/DecouverteIa';
import { FicheProspect } from '../composants/FicheProspect';
import { Info } from '../composants/Info';
import { Alerte, EnTete, EtatTableau, useDonnees } from '../composants/ui';
import { CommerceProspect, estNouveau, PaginationProspects, PrioritesProspects, RangProspect, ScoreProspect, statutProspect } from '../composants/prospects';

const SOURCES = [
  { valeur: 'REGISTRE_COMMERCE', libelle: 'Registre du commerce' },
  { valeur: 'PARTENAIRE_RECOMMANDE', libelle: 'Recommandé par un partenaire' },
  { valeur: 'SAISIE_TERRAIN', libelle: 'Saisie sur le terrain' },
  { valeur: 'IMPORT_AUTORISE', libelle: 'Import autorisé' },
];
const STATUTS = ['A_CONTACTER', 'CONTACTE', 'INTERESSE', 'INSCRIT', 'REFUSE'];

/** Saisie d'une ligne : nom;categorie;adresse;latitude;longitude */
function lignesDepuisTexte(texte: string) {
  return texte.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const [nom = '', categorie = '', adresse = '', lat = '', lng = ''] = l.split(';').map(v => v.trim());
    const latitude = lat === '' ? null : Number(lat.replace(',', '.'));
    const longitude = lng === '' ? null : Number(lng.replace(',', '.'));
    return { nom, categorie, adresse, latitude, longitude };
  });
}

const LOT_MAX = 200;
const PAR_PAGE = 15;
type Filtre = 'TOUS' | 'NOUVEAUX' | 'A_CONTACTER';
type LigneFichier = { nom: string; categorie: string; adresse: string | null; latitude: number | null; longitude: number | null };

/**
 * Fichier produit par le notebook de prospection (import_prospects_N.json, OpenStreetMap) :
 * { "source": "IMPORT_AUTORISE", "lignes": [...] }, ou directement un tableau de lignes.
 */
async function lireFichier(fichier: File): Promise<{ source: string | null; lignes: LigneFichier[] }> {
  let contenu: unknown;
  try { contenu = JSON.parse(await fichier.text()); } catch { throw new Error(`${fichier.name} : fichier JSON illisible.`); }
  const brut = Array.isArray(contenu) ? contenu : (contenu as { lignes?: unknown }).lignes;
  if (!Array.isArray(brut)) throw new Error(`${fichier.name} : liste « lignes » introuvable.`);
  const source = Array.isArray(contenu) ? null : ((contenu as { source?: string }).source ?? null);
  const lignes = brut.map(l => {
    const o = l as Record<string, unknown>;
    const nombre = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
    return { nom: String(o.nom ?? ''), categorie: String(o.categorie ?? ''), adresse: o.adresse == null ? null : String(o.adresse), latitude: nombre(o.latitude), longitude: nombre(o.longitude) };
  });
  return { source, lignes };
}

export default function Prospection() {
  const { donnees, erreur, chargement, recharger } = useDonnees(api.prospects);
  const [source, setSource] = useState('SAISIE_TERRAIN');
  const [texte, setTexte] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [ficheId, setFicheId] = useState<number | null>(null);
  const [onglet, setOnglet] = useState<'fiche' | 'email'>('fiche');
  const [echec, setEchec] = useState<string | null>(null);
  const [succes, setSucces] = useState('');
  const [avertissements, setAvertissements] = useState<string[]>([]);
  const [page, setPage] = useState(0);
  const [filtre, setFiltre] = useState<Filtre>('TOUS');
  const [etat, setEtat] = useState<EtatDecouverte | null>(null);
  const [lancement, setLancement] = useState(false);
  const etaitEnCours = useRef(false);

  // Découverte automatique : suivi toutes les 2,5 s pendant une exploration, toutes les 30 s sinon (exécutions planifiées).
  const suivre = useCallback(async () => {
    try {
      const e = await api.decouverte();
      setEtat(e);
      const enCours = e.enCours || e.derniere?.statut === 'EN_COURS';
      if (etaitEnCours.current && !enCours && e.derniere) {
        const n = e.derniere.nouveaux;
        if (e.derniere.statut === 'ECHEC') setEchec(`Découverte en échec : ${e.derniere.message ?? 'OpenStreetMap injoignable'}.`);
        else setSucces(`Découverte terminée : ${n} nouveau${n > 1 ? 'x' : ''} commerce${n > 1 ? 's' : ''}, ${e.derniere.scoresRecalcules} prospects notés.`);
        if (n > 0) setFiltre('NOUVEAUX');
        await recharger();
      }
      etaitEnCours.current = enCours;
    } catch { /* l'écran reste utilisable sans la carte de découverte */ }
  }, [recharger]);

  const enCours = !!etat && (etat.enCours || etat.derniere?.statut === 'EN_COURS');
  useEffect(() => {
    const premier = setTimeout(() => void suivre(), 0);
    const minuteur = setInterval(() => void suivre(), enCours ? 2500 : 30000);
    return () => { clearTimeout(premier); clearInterval(minuteur); };
  }, [suivre, enCours]);

  async function lancerDecouverte() {
    setLancement(true); setEchec(null); setSucces('');
    try { await api.lancerDecouverte(); etaitEnCours.current = true; await suivre(); }
    catch (e) { setEchec((e as Error).message); }
    finally { setLancement(false); }
  }

  async function importer() {
    setEnvoi(true); setEchec(null); setSucces(''); setAvertissements([]);
    try {
      const lignes = lignesDepuisTexte(texte);
      if (!lignes.length) throw new Error('Saisissez au moins une ligne.');
      const r = await api.importerProspects(source, lignes);
      setSucces(`${r.crees} prospect${r.crees > 1 ? 's' : ''} importé${r.crees > 1 ? 's' : ''}${r.scores ? ' et noté' + (r.crees > 1 ? 's' : '') + ' automatiquement' : ''}.`);
      setAvertissements(r.erreurs);
      if (r.crees > 0) setTexte('');
      await recharger();
    } catch (e) { setEchec((e as Error).message); } finally { setEnvoi(false); }
  }

  /** Import d'un ou plusieurs fichiers JSON, envoyes par lots de 200 lignes (limite du backend). */
  async function importerFichiers(fichiers: FileList | null) {
    if (!fichiers?.length) return;
    setEnvoi(true); setEchec(null); setSucces(''); setAvertissements([]);
    let crees = 0, total = 0;
    const erreurs: string[] = [];
    try {
      for (const fichier of Array.from(fichiers)) {
        const { source: sourceFichier, lignes } = await lireFichier(fichier);
        const sourceLot = sourceFichier && SOURCES.some(s => s.valeur === sourceFichier) ? sourceFichier : source;
        for (let debut = 0; debut < lignes.length; debut += LOT_MAX) {
          const r = await api.importerProspects(sourceLot, lignes.slice(debut, debut + LOT_MAX));
          crees += r.crees; erreurs.push(...r.erreurs.map(e => `${fichier.name} : ${e}`));
        }
        total += lignes.length;
      }
      setSucces(`${crees} prospect${crees > 1 ? 's' : ''} importé${crees > 1 ? 's' : ''} sur ${total} ligne${total > 1 ? 's' : ''} lue${total > 1 ? 's' : ''}. Pensez à recalculer les scores.`);
      setAvertissements(erreurs.slice(0, 20).concat(erreurs.length > 20 ? [`… et ${erreurs.length - 20} autre(s).`] : []));
    } catch (e) { setEchec((e as Error).message); } finally { setEnvoi(false); await recharger(); }
  }

  async function scorer() {
    setEchec(null); setSucces('');
    try { const n = await api.scorerProspects(); setSucces(`Score recalculé pour ${n} prospect${n > 1 ? 's' : ''}.`); await recharger(); }
    catch (e) { setEchec((e as Error).message); }
  }

  async function changer(p: ProspectVue, statut: string) {
    let commentaire = '';
    if (statut === 'REFUSE') {
      commentaire = window.prompt('Motif du refus (obligatoire) :') ?? '';
      if (!commentaire.trim()) return;
    }
    setEchec(null);
    try { await api.statutProspect(p.id, statut, commentaire); await recharger(); }
    catch (e) { setEchec((e as Error).message); }
  }

  const tous = [...(donnees ?? [])].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const nbNouveaux = tous.filter(p => estNouveau(p)).length;
  const nbAContacter = tous.filter(p => p.statut === 'A_CONTACTER').length;
  const classes = filtre === 'NOUVEAUX' ? tous.filter(p => estNouveau(p)) : filtre === 'A_CONTACTER' ? tous.filter(p => p.statut === 'A_CONTACTER') : tous;
  const ouvrir = (id: number, vers: 'fiche' | 'email' = 'fiche') => { setOnglet(vers); setFicheId(id); };
  const choisirFiltre = (f: Filtre) => { setFiltre(f); setPage(0); };
  const fiche = ficheId == null ? null : tous.find(p => p.id === ficheId) ?? null;
  const pageVue = Math.min(page, Math.max(0, Math.ceil(classes.length / PAR_PAGE) - 1));

  return (
    <>
      <EnTete titre="Prospection" sousTitre="L’IA découvre chaque semaine les commerces de vos zones et les classe par potentiel ; l’équipe décide qui contacter.">
        <button className="bouton secondaire" onClick={() => void scorer()}>Recalculer les scores</button>
      </EnTete>
      {echec && <Alerte message={echec} />}
      {succes && <p role="status" className="bandeau">{succes}</p>}
      <CarteDecouverte etat={etat} lancement={lancement} onLancer={() => void lancerDecouverte()} />
      {donnees && <div className="bande-vedette">
        <StatHero legende="À contacter" valeur={<Chiffre valeur={donnees.filter(p => p.statut === 'A_CONTACTER').length} />} pastille="Pipeline"
          note={<><b>{donnees.length}</b> commerce{donnees.length > 1 ? 's' : ''} importé{donnees.length > 1 ? 's' : ''}</>} />
        <StatTuile legende="Intéressés" valeur={<Chiffre valeur={donnees.filter(p => p.statut === 'INTERESSE').length} />} note={`${donnees.filter(p => p.statut === 'INSCRIT').length} déjà inscrits`} ton="succes" delta="Conversion" />
        <StatTuile legende="Score moyen" info="Probabilité estimée qu’un commerce s’inscrive, de 0 à 100 : modèle d’IA (régression logistique) entraîné sur les prospects déjà contactés, sinon règle lisible." valeur={donnees.some(p => p.score != null) ? `${Math.round(donnees.reduce((n, p) => n + (p.score ?? 0), 0) / Math.max(1, donnees.filter(p => p.score != null).length))} / 100` : '—'} note="potentiel estimé par le modèle" ton="accent" delta="Potentiel" />
      </div>}
      <PrioritesProspects prospects={tous} onOuvrir={p => ouvrir(p.id)} onEmail={p => ouvrir(p.id, 'email')} />
      <div className="carte">
        <div className="pv-tete-liste">
          <h2>Prospects classés par score</h2>
          {!!donnees?.length && <div className="pv-filtres" role="group" aria-label="Filtrer les prospects">
            <button type="button" className={'puce' + (filtre === 'TOUS' ? ' active' : '')} onClick={() => choisirFiltre('TOUS')}>Tous <span>{tous.length}</span></button>
            <button type="button" className={'puce puce-ia' + (filtre === 'NOUVEAUX' ? ' active' : '')} onClick={() => choisirFiltre('NOUVEAUX')} disabled={!nbNouveaux}>
              <IconeIa taille={16} />Nouveaux <span>{nbNouveaux}</span></button>
            <button type="button" className={'puce' + (filtre === 'A_CONTACTER' ? ' active' : '')} onClick={() => choisirFiltre('A_CONTACTER')}>À contacter <span>{nbAContacter}</span></button>
          </div>}
        </div>
        <EtatTableau chargement={chargement && !donnees} erreur={erreur} vide={!donnees?.length} messageVide="Aucun prospect pour l’instant : lancez une découverte." onReessayer={() => void recharger()} />
        {!!donnees?.length && <div className="tableau">
          <table className="pv-table">
            <thead><tr><th>Rang</th><th>Commerce</th><th>Zone</th><th>Score <Info texte="Probabilité d’inscription estimée, de 0 à 100. Recalculée automatiquement après chaque découverte, chaque import et chaque nuit." /></th><th>Statut</th></tr></thead>
            <tbody>{classes.slice(pageVue * PAR_PAGE, (pageVue + 1) * PAR_PAGE).map((p, i) => {
              const ton = statutProspect(p.statut).ton;
              return (
                <tr key={p.id} className={'pv-cliquable' + (estNouveau(p) ? ' pv-ligne-nouvelle' : '')} onClick={() => ouvrir(p.id)}>
                  <td><RangProspect rang={pageVue * PAR_PAGE + i + 1} /></td>
                  <td><CommerceProspect nom={p.nom} cat={p.categorie} nouveau={estNouveau(p)} onOuvrir={() => ouvrir(p.id)} /></td>
                  <td>{p.zone ?? <span className="discret">—</span>}</td>
                  <td><ScoreProspect score={p.score} /></td>
                  <td>
                    <select className={'pv-statut ton-' + ton} aria-label={`Statut de ${p.nom}`} value={p.statut} onClick={e => e.stopPropagation()} onChange={e => void changer(p, e.target.value)}>
                      {STATUTS.map(s => <option key={s} value={s}>{statutProspect(s).libelle}</option>)}
                    </select>
                  </td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>}
        {!!donnees?.length && <PaginationProspects page={pageVue} total={classes.length} parPage={PAR_PAGE} onPage={setPage} />}
        {!!donnees?.length && <p className="discret">Cliquez sur un commerce pour ouvrir sa fiche : contact, raisons du score, concurrents proches et email d’invitation.</p>}
      </div>
      <details className="carte import-ancien">
        <summary>
          <span><b>Import manuel</b> <span className="badge ton-neutre">Ancienne méthode</span></span>
          <small className="discret">Remplacé par la découverte automatique ; reste disponible pour un fichier du notebook ou une liste relevée sur le terrain.</small>
        </summary>
        <div className="import-ancien-corps">
          <div className="champ-fichier">
            <label className="bouton secondaire" aria-disabled={envoi}>
              Importer un fichier JSON (notebook OpenStreetMap)
              <input type="file" accept=".json,application/json" multiple hidden disabled={envoi}
                onChange={e => { const f = e.target.files; void importerFichiers(f).then(() => { e.target.value = ''; }); }} />
            </label>
            <span className="discret">Fichiers import_prospects_N.json : la source déclarée dans le fichier est reprise (sinon celle choisie ci-dessous).</span>
          </div>
          <form className="formulaire" onSubmit={e => { e.preventDefault(); void importer(); }}>
            <label className="champ">Source
              <select value={source} disabled={envoi} onChange={e => setSource(e.target.value)}>
                {SOURCES.map(s => <option key={s.valeur} value={s.valeur}>{s.libelle}</option>)}
              </select>
            </label>
            <label className="champ">Une ligne par commerce : nom;catégorie;adresse;latitude;longitude
              <textarea rows={5} value={texte} disabled={envoi} placeholder={'Epicerie Lina;epicerie;Rue de Marseille;36.80;10.18'} onChange={e => setTexte(e.target.value)} />
            </label>
            {avertissements.length > 0 && <ul className="discret">{avertissements.map((a, i) => <li key={i}>{a}</li>)}</ul>}
            <div className="pied-modale"><button className="bouton" disabled={envoi}>{envoi ? 'Import…' : 'Importer'}</button></div>
          </form>
        </div>
      </details>
      {fiche && <FicheProspect key={fiche.id} prospect={fiche} tous={tous} onFermer={() => setFicheId(null)} onStatut={(p, st) => void changer(p, st)} onEnvoye={recharger} ongletInitial={onglet} />}
    </>
  );
}

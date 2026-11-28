import { useCallback, useMemo, useState, type FormEvent } from 'react';
import { api } from '../api';
import { Chiffre, Puce, StatHero, StatTuile } from '../composants/luxe';
import { Alerte, BadgeActif, Champ, EnTete, EtatTableau, Modale, useDonnees } from '../composants/ui';
import { formatNombre } from '../format';
import type { Vehicule, VehiculeRequest } from '../types';

type FiltreParc = 'TOUS' | 'DISPONIBLES' | 'AFFECTES' | 'INACTIFS';

// US-03 : gestion du parc de vehicules avec recherche par plaque et filtre de disponibilite
export default function Vehicules() {
  const charger = useCallback(() => Promise.all([api.vehicules(), api.livreurs()]), []);
  const { donnees, erreur, chargement, recharger } = useDonnees(charger);
  const [vehicules, livreurs] = useMemo(() => donnees ?? [[], []], [donnees]);
  const [filtre, setFiltre] = useState<FiltreParc>('TOUS');
  const [recherche, setRecherche] = useState('');
  const [edition, setEdition] = useState<Vehicule | 'nouveau' | null>(null);
  const [erreurAction, setErreurAction] = useState<string | null>(null);
  const [enCours, setEnCours] = useState<number | null>(null);

  const nbDisponibles = vehicules.filter(v => v.actif && !v.livreurId).length;
  const nbAffectes = vehicules.filter(v => !!v.livreurId).length;

  const visibles = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return vehicules.filter(v => {
      if (filtre === 'DISPONIBLES' && (!v.actif || v.livreurId)) return false;
      if (filtre === 'AFFECTES' && !v.livreurId) return false;
      if (filtre === 'INACTIFS' && v.actif) return false;
      if (!q) return true;
      return `${v.immatriculation} ${v.type ?? ''}`.toLowerCase().includes(q);
    });
  }, [vehicules, filtre, recherche]);

  async function agir(id: number, action: () => Promise<unknown>) {
    setErreurAction(null);
    setEnCours(id);
    try {
      await action();
      await recharger();
    } catch (e) {
      setErreurAction((e as Error).message);
    } finally {
      setEnCours(null);
    }
  }

  function changerLivreur(vehicule: Vehicule, valeur: string) {
    void agir(vehicule.id, () =>
      valeur ? api.affecterVehicule(Number(valeur), vehicule.id) : api.retirerVehicule(vehicule.livreurId!),
    );
  }

  return (
    <>
      <EnTete titre="Véhicules" sousTitre="Parc motorisé, capacités utiles et attribution directe aux coursiers.">
        <button className="bouton secondaire" onClick={() => void recharger()} disabled={chargement}>
          Actualiser
        </button>
        <button className="bouton plein" onClick={() => setEdition('nouveau')}>
          Ajouter un véhicule
        </button>
      </EnTete>

      {donnees && (
        <div className="bande-vedette">
          <StatHero
            legende="Véhicules actifs"
            valeur={<Chiffre valeur={vehicules.filter(v => v.actif).length} />}
            pastille="Flotte"
            note={<><b>{vehicules.length}</b> véhicule{vehicules.length > 1 ? 's' : ''} enregistré{vehicules.length > 1 ? 's' : ''}</>}
          />
          <StatTuile
            legende="Affectés"
            valeur={<Chiffre valeur={nbAffectes} />}
            note={`${nbDisponibles} libre${nbDisponibles > 1 ? 's' : ''} prêt${nbDisponibles > 1 ? 's' : ''} à affecter`}
            ton="accent"
            delta="Livreurs"
          />
          <StatTuile
            legende="Capacité totale"
            valeur={<Chiffre valeur={vehicules.filter(v => v.actif).reduce((n, v) => n + (v.capaciteKg ?? 0), 0)} />}
            unite="kg"
            note="cumul des véhicules actifs"
            ton="succes"
            delta="Charge utile"
          />
        </div>
      )}

      {erreurAction && <Alerte message={erreurAction} onFermer={() => setErreurAction(null)} />}

      <div className="filtres">
        <Puce libelle="Tous" active={filtre === 'TOUS'} onClick={() => setFiltre('TOUS')} compte={vehicules.length} />
        <Puce libelle="Disponibles" active={filtre === 'DISPONIBLES'} onClick={() => setFiltre('DISPONIBLES')} compte={nbDisponibles} />
        <Puce libelle="Affectés" active={filtre === 'AFFECTES'} onClick={() => setFiltre('AFFECTES')} compte={nbAffectes} />
        {vehicules.some(v => !v.actif) && (
          <Puce libelle="Inactifs" active={filtre === 'INACTIFS'} onClick={() => setFiltre('INACTIFS')} compte={vehicules.filter(v => !v.actif).length} />
        )}
        <input
          className="recherche"
          type="search"
          placeholder="Immatriculation, type…"
          aria-label="Rechercher un véhicule"
          value={recherche}
          onChange={e => setRecherche(e.target.value)}
        />
      </div>

      <div className="carte">
        <EtatTableau
          chargement={chargement && !donnees}
          erreur={erreur}
          vide={visibles.length === 0}
          messageVide={vehicules.length ? 'Aucun véhicule ne correspond à ce filtre.' : 'Aucun véhicule. Ajoutez le premier.'}
          onReessayer={() => void recharger()}
        />
        {visibles.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>Immatriculation</th>
                <th>Catégorie</th>
                <th className="nombre">Capacité</th>
                <th className="nombre">Consommation</th>
                <th>Livreur rattaché</th>
                <th>Statut</th>
                <th className="actions-ligne">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((v) => (
                <tr key={v.id} className={v.actif ? '' : 'estompe'}>
                  <td><span className="plaque">{v.immatriculation}</span></td>
                  <td>{v.type || <span className="discret">—</span>}</td>
                  <td className="nombre mono">{v.capaciteKg != null ? `${formatNombre(v.capaciteKg)} kg` : '—'}</td>
                  <td className="nombre mono">{formatNombre(v.consommationLitres100Km)} L/100 km</td>
                  <td>
                    <select
                      className="select-compact"
                      aria-label={`Livreur du véhicule ${v.immatriculation}`}
                      value={v.livreurId ?? ''}
                      disabled={enCours === v.id || (!v.actif && !v.livreurId)}
                      title={!v.actif ? 'Activez le véhicule pour l’affecter' : undefined}
                      onChange={(e) => changerLivreur(v, e.target.value)}
                    >
                      <option value="">Non affecté</option>
                      {livreurs.filter((l) => l.actif || l.id === v.livreurId).map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.prenom} {l.nom}{l.vehiculeId && l.vehiculeId !== v.id ? ' (a déjà un véhicule)' : ''}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td><BadgeActif actif={v.actif} /></td>
                  <td className="actions-ligne">
                    <button className="bouton-lien" onClick={() => setEdition(v)}>Modifier</button>
                    <button
                      className="bouton-lien"
                      disabled={enCours === v.id}
                      onClick={() => void agir(v.id, () => (v.actif ? api.desactiverVehicule(v.id) : api.activerVehicule(v.id)))}
                    >
                      {v.actif ? 'Désactiver' : 'Activer'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {edition && (
        <FormulaireVehicule
          vehicule={edition === 'nouveau' ? null : edition}
          onFermer={() => setEdition(null)}
          onEnregistre={() => { setEdition(null); void recharger(); }}
        />
      )}
    </>
  );
}

function FormulaireVehicule({ vehicule, onFermer, onEnregistre }: {
  vehicule: Vehicule | null;
  onFermer: () => void;
  onEnregistre: () => void;
}) {
  const [immatriculation, setImmatriculation] = useState(vehicule?.immatriculation ?? '');
  const [type, setType] = useState(vehicule?.type ?? '');
  const [capacite, setCapacite] = useState(vehicule?.capaciteKg?.toString() ?? '');
  const [consommation, setConsommation] = useState(vehicule?.consommationLitres100Km?.toString() ?? '');
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    setErreur(null);
    setEnvoi(true);
    const donnees: VehiculeRequest = {
      immatriculation: immatriculation.trim(),
      type: type.trim() || undefined,
      capaciteKg: capacite ? Number(capacite) : undefined,
      consommationLitres100Km: consommation ? Number(consommation) : undefined,
    };
    try {
      if (vehicule) await api.modifierVehicule(vehicule.id, donnees);
      else await api.creerVehicule(donnees);
      onEnregistre();
    } catch (err) {
      setErreur((err as Error).message);
      setEnvoi(false);
    }
  }

  return (
    <Modale titre={vehicule ? 'Modifier le véhicule' : 'Nouveau véhicule'} onFermer={onFermer}>
      <form className="formulaire" onSubmit={soumettre}>
        {erreur && <Alerte message={erreur} />}
        <Champ libelle="Immatriculation">
          <input required value={immatriculation} onChange={(e) => setImmatriculation(e.target.value)} placeholder="123 TU 4567" autoFocus />
        </Champ>
        <Champ libelle="Type">
          <input value={type} onChange={(e) => setType(e.target.value)} placeholder="Scooter, voiture, utilitaire…" list="types-vehicule" />
          <datalist id="types-vehicule">
            <option value="Scooter" /><option value="Voiture" /><option value="Utilitaire" />
          </datalist>
        </Champ>
        <div className="grille-2">
          <Champ libelle="Capacité (kg)">
            <input type="number" min={0} step="any" value={capacite} onChange={(e) => setCapacite(e.target.value)} />
          </Champ>
          <Champ libelle="Consommation (L/100 km)" aide="Entre 2 et 30. Sert au calcul des frais.">
            <input type="number" min={2} max={30} step="0.1" value={consommation} onChange={(e) => setConsommation(e.target.value)} />
          </Champ>
        </div>
        <div className="pied-modale">
          <button type="button" className="bouton secondaire" onClick={onFermer}>Annuler</button>
          <button type="submit" className="bouton succes" disabled={envoi}>
            {envoi ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </form>
    </Modale>
  );
}

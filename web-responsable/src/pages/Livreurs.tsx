import { useCallback, useMemo, useState, type FormEvent } from 'react';
import { api } from '../api';
import { Chiffre, Puce, StatHero, StatTuile } from '../composants/luxe';
import { Alerte, BadgeActif, Champ, EnTete, EtatTableau, Modale, useDonnees } from '../composants/ui';
import { ZonesLivreur } from '../composants/ZonesLivreur';
import type { Livreur, LivreurRequest, Vehicule } from '../types';

type FiltreFlotte = 'TOUS' | 'ACTIFS' | 'SANS_VEHICULE' | 'SANS_ZONE' | 'INACTIFS';

// US-02 / US-03 / US-2B11 : gestion de la flotte coursiers avec filtres d'anomalies instantanes
export default function Livreurs() {
  const charger = useCallback(() => Promise.all([api.livreurs(), api.vehicules()]), []);
  const { donnees, erreur, chargement, recharger } = useDonnees(charger);
  const [livreurs, vehicules] = useMemo(() => donnees ?? [[], []], [donnees]);
  const [filtre, setFiltre] = useState<FiltreFlotte>('TOUS');
  const [recherche, setRecherche] = useState('');
  const [edition, setEdition] = useState<Livreur | 'nouveau' | null>(null);
  const [zonesDe, setZonesDe] = useState<Livreur | null>(null);
  const [erreurAction, setErreurAction] = useState<string | null>(null);
  const [enCours, setEnCours] = useState<number | null>(null);

  const nbSansVehicule = livreurs.filter(l => l.actif && !l.vehiculeId).length;
  const nbSansZone = livreurs.filter(l => l.actif && !l.zonePrincipale).length;

  const visibles = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return livreurs.filter(l => {
      if (filtre === 'ACTIFS' && !l.actif) return false;
      if (filtre === 'INACTIFS' && l.actif) return false;
      if (filtre === 'SANS_VEHICULE' && (!l.actif || l.vehiculeId)) return false;
      if (filtre === 'SANS_ZONE' && (!l.actif || l.zonePrincipale)) return false;
      if (!q) return true;
      return `${l.prenom} ${l.nom} ${l.email} ${l.telephone ?? ''} ${l.zonePrincipale ?? ''}`.toLowerCase().includes(q);
    });
  }, [livreurs, filtre, recherche]);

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

  function changerVehicule(livreur: Livreur, valeur: string) {
    void agir(livreur.id, () =>
      valeur ? api.affecterVehicule(livreur.id, Number(valeur)) : api.retirerVehicule(livreur.id),
    );
  }

  return (
    <>
      <EnTete titre="Livreurs" sousTitre="Gestion des coursiers, affectation des véhicules et couverture par zone.">
        <button className="bouton secondaire" onClick={() => void recharger()} disabled={chargement}>
          Actualiser
        </button>
        <button className="bouton plein" onClick={() => setEdition('nouveau')}>
          Ajouter un livreur
        </button>
      </EnTete>

      {donnees && (
        <div className="bande-vedette">
          <StatHero
            legende="Livreurs actifs"
            valeur={<Chiffre valeur={livreurs.filter(l => l.actif).length} />}
            pastille="Flotte"
            note={<><b>{livreurs.length}</b> compte{livreurs.length > 1 ? 's' : ''} enregistré{livreurs.length > 1 ? 's' : ''}</>}
          />
          <StatTuile
            legende="Équipés d’un véhicule"
            valeur={<Chiffre valeur={livreurs.filter(l => l.vehiculeId).length} />}
            note={`sur ${vehicules.length} véhicule${vehicules.length > 1 ? 's' : ''} en parc`}
            ton={nbSansVehicule > 0 ? 'accent' : 'succes'}
            delta={nbSansVehicule > 0 ? `${nbSansVehicule} sans véhicule` : 'Tous équipés'}
          />
          <StatTuile
            legende="Actifs sans zone"
            valeur={<Chiffre valeur={nbSansZone} />}
            note="à rattacher pour recevoir des offres"
            ton={nbSansZone > 0 ? 'danger' : 'succes'}
            delta="Couverture"
          />
        </div>
      )}

      {erreurAction && <Alerte message={erreurAction} onFermer={() => setErreurAction(null)} />}

      <div className="filtres">
        <Puce libelle="Tous" active={filtre === 'TOUS'} onClick={() => setFiltre('TOUS')} compte={livreurs.length} />
        <Puce libelle="Actifs" active={filtre === 'ACTIFS'} onClick={() => setFiltre('ACTIFS')} compte={livreurs.filter(l => l.actif).length} />
        {nbSansVehicule > 0 && (
          <Puce libelle="Sans véhicule" active={filtre === 'SANS_VEHICULE'} onClick={() => setFiltre('SANS_VEHICULE')} compte={nbSansVehicule} />
        )}
        {nbSansZone > 0 && (
          <Puce libelle="Sans zone" active={filtre === 'SANS_ZONE'} onClick={() => setFiltre('SANS_ZONE')} compte={nbSansZone} />
        )}
        {livreurs.some(l => !l.actif) && (
          <Puce libelle="Inactifs" active={filtre === 'INACTIFS'} onClick={() => setFiltre('INACTIFS')} compte={livreurs.filter(l => !l.actif).length} />
        )}
        <input
          className="recherche"
          type="search"
          placeholder="Nom, email, téléphone, zone…"
          aria-label="Rechercher un livreur"
          value={recherche}
          onChange={e => setRecherche(e.target.value)}
        />
      </div>

      <div className="carte">
        <EtatTableau
          chargement={chargement && !donnees}
          erreur={erreur}
          vide={visibles.length === 0}
          messageVide={livreurs.length ? 'Aucun livreur ne correspond à ce filtre.' : 'Aucun livreur. Ajoutez le premier compte.'}
          onReessayer={() => void recharger()}
        />
        {visibles.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>Coursier</th>
                <th>Contact</th>
                <th>Véhicule affecté</th>
                <th>Zone principale</th>
                <th>Statut</th>
                <th className="actions-ligne">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((l) => (
                <tr key={l.id} className={l.actif ? '' : 'estompe'}>
                  <td><strong>{l.prenom} {l.nom}</strong></td>
                  <td>
                    <div>{l.email}</div>
                    {l.telephone && <small className="discret">{l.telephone}</small>}
                  </td>
                  <td>
                    <SelectVehicule
                      livreur={l}
                      vehicules={vehicules}
                      desactive={enCours === l.id}
                      onChange={(v) => changerVehicule(l, v)}
                    />
                  </td>
                  <td>
                    {l.zonePrincipale ? (
                      <strong>{l.zonePrincipale}</strong>
                    ) : (
                      <button className="bouton-lien" onClick={() => setZonesDe(l)}>Assigner une zone</button>
                    )}
                  </td>
                  <td><BadgeActif actif={l.actif} /></td>
                  <td className="actions-ligne">
                    <button className="bouton-lien" onClick={() => setZonesDe(l)}>Zones</button>
                    <button className="bouton-lien" onClick={() => setEdition(l)}>Modifier</button>
                    <button
                      className="bouton-lien"
                      disabled={enCours === l.id}
                      onClick={() => void agir(l.id, () => (l.actif ? api.desactiverLivreur(l.id) : api.activerLivreur(l.id)))}
                    >
                      {l.actif ? 'Désactiver' : 'Activer'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {edition && (
        <FormulaireLivreur
          livreur={edition === 'nouveau' ? null : edition}
          onFermer={() => setEdition(null)}
          onEnregistre={() => { setEdition(null); void recharger(); }}
        />
      )}

      {zonesDe && (
        <ZonesLivreur livreur={zonesDe} onFermer={() => setZonesDe(null)} onModifie={() => void recharger()} />
      )}
    </>
  );
}

function SelectVehicule({ livreur, vehicules, desactive, onChange }: {
  livreur: Livreur;
  vehicules: Vehicule[];
  desactive: boolean;
  onChange: (vehiculeId: string) => void;
}) {
  const choix = vehicules.filter((v) => v.actif || v.id === livreur.vehiculeId);
  return (
    <select
      className="select-compact"
      aria-label={`Véhicule de ${livreur.prenom} ${livreur.nom}`}
      value={livreur.vehiculeId ?? ''}
      disabled={desactive}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">Aucun véhicule</option>
      {choix.map((v) => (
        <option key={v.id} value={v.id}>
          {v.immatriculation}{v.type ? ` · ${v.type}` : ''}
          {v.livreurId && v.livreurId !== livreur.id ? ' (déjà affecté)' : ''}
          {!v.actif ? ' (inactif)' : ''}
        </option>
      ))}
    </select>
  );
}

function FormulaireLivreur({ livreur, onFermer, onEnregistre }: {
  livreur: Livreur | null;
  onFermer: () => void;
  onEnregistre: () => void;
}) {
  const [form, setForm] = useState<LivreurRequest>({
    nom: livreur?.nom ?? '',
    prenom: livreur?.prenom ?? '',
    email: livreur?.email ?? '',
    telephone: livreur?.telephone ?? '',
    motDePasse: '',
  });
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const maj = (champ: keyof LivreurRequest) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [champ]: e.target.value }));

  async function soumettre(e: FormEvent) {
    e.preventDefault();
    if (form.motDePasse && form.motDePasse.length < 8) {
      setErreur('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    setErreur(null);
    setEnvoi(true);
    try {
      const donnees = { ...form, motDePasse: form.motDePasse || undefined };
      if (livreur) await api.modifierLivreur(livreur.id, donnees);
      else await api.creerLivreur(donnees);
      onEnregistre();
    } catch (err) {
      setErreur((err as Error).message);
      setEnvoi(false);
    }
  }

  return (
    <Modale titre={livreur ? 'Modifier le livreur' : 'Nouveau livreur'} onFermer={onFermer}>
      <form className="formulaire" onSubmit={soumettre}>
        {erreur && <Alerte message={erreur} />}
        <div className="grille-2">
          <Champ libelle="Prénom"><input required value={form.prenom} onChange={maj('prenom')} autoFocus /></Champ>
          <Champ libelle="Nom"><input required value={form.nom} onChange={maj('nom')} /></Champ>
        </div>
        <Champ libelle="Email" aide={livreur ? "L'email sert d'identifiant et ne peut pas être modifié." : undefined}>
          <input type="email" required value={form.email} onChange={maj('email')} disabled={!!livreur} />
        </Champ>
        <Champ libelle="Téléphone"><input type="tel" value={form.telephone} onChange={maj('telephone')} /></Champ>
        <Champ
          libelle="Mot de passe"
          aide={livreur ? 'Laisser vide pour conserver le mot de passe actuel.' : '8 caractères minimum.'}
        >
          <input
            type="password"
            autoComplete="new-password"
            required={!livreur}
            minLength={8}
            value={form.motDePasse}
            onChange={maj('motDePasse')}
          />
        </Champ>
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

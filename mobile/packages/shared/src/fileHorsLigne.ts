/**
 * File d'attente hors ligne des actions du coursier (scan de collecte, validation de remise).
 *
 * Sans réseau, l'action est gardée sur le téléphone puis rejouée dans l'ordre dès que le réseau revient.
 * Pas de double envoi :
 *  - une action est retirée de la file dès que le serveur l'a acceptée, et une seule reprise tourne à la fois ;
 *  - si la réponse s'est perdue (action reçue mais téléphone hors ligne), le rejeu est sans effet : le serveur
 *    renvoie la mission déjà collectée ou déjà livrée (EspaceLivreurService, RemiseLivreurService) ;
 *  - une même action (même mission, même type) n'est jamais mise deux fois en file.
 *
 * Ce module n'a aucune dépendance React Native : le stockage est fourni par l'application (SecureStore).
 */

export type TypeAction = 'collecte' | 'remise';

export interface ActionEnAttente {
  id: string;
  type: TypeAction;
  missionId: number;
  /** collecte : { code } ; remise : { montantEncaisse, motifEcart, preuve } */
  corps: Record<string, unknown>;
  creeeLe: string;
  tentatives: number;
  derniereErreur?: string;
}

export interface ResultatRejeu {
  envoyees: ActionEnAttente[];
  /** Refusées par le serveur (code faux, QR expiré, mission réaffectée...) : à montrer au coursier. */
  refusees: { action: ActionEnAttente; message: string }[];
  /** Réseau toujours absent : la file est gardée telle quelle. */
  horsLigne: boolean;
}

export interface Stockage {
  lire(): Promise<string | null>;
  ecrire(valeur: string | null): Promise<void>;
}

/** Erreur transitoire : pas de réseau (statut 0), serveur indisponible (5xx), délai, session à renouveler (401). */
export function estTransitoire(e: unknown): boolean {
  const statut = typeof e === 'object' && e !== null && 'status' in e ? Number((e as { status: unknown }).status) : 0;
  return statut === 0 || statut === 401 || statut === 408 || statut === 429 || statut >= 500;
}

/** Au plus 10 actions (stockage sécurisé limité, et un coursier porte 3 missions au plus). */
export const TAILLE_MAX = 10;

export function creerFileHorsLigne(stockage: Stockage, executer: (a: ActionEnAttente) => Promise<unknown>) {
  let enCours: Promise<ResultatRejeu> | null = null;
  const abonnes = new Set<(file: ActionEnAttente[]) => void>();

  async function lire(): Promise<ActionEnAttente[]> {
    try {
      const brut = await stockage.lire();
      const v: unknown = brut ? JSON.parse(brut) : [];
      return Array.isArray(v) ? (v as ActionEnAttente[]) : [];
    } catch {
      return [];
    }
  }
  async function ecrire(file: ActionEnAttente[]) {
    await stockage.ecrire(file.length ? JSON.stringify(file) : null);
    abonnes.forEach((f) => f(file));
  }

  return {
    lister: lire,

    /** Met l'action en file ; renvoie false si la file est pleine. Remplace une action identique (même mission, même type). */
    async ajouter(type: TypeAction, missionId: number, corps: Record<string, unknown>, maintenant = new Date()): Promise<boolean> {
      const file = (await lire()).filter((a) => !(a.type === type && a.missionId === missionId));
      if (file.length >= TAILLE_MAX) return false;
      file.push({ id: `${type}-${missionId}-${maintenant.getTime()}`, type, missionId, corps, creeeLe: maintenant.toISOString(), tentatives: 0 });
      await ecrire(file);
      return true;
    },

    /** Rejoue la file dans l'ordre ; s'arrête à la première erreur réseau. Un seul rejeu à la fois. */
    rejouer(): Promise<ResultatRejeu> {
      if (enCours) return enCours;
      enCours = (async () => {
        const resultat: ResultatRejeu = { envoyees: [], refusees: [], horsLigne: false };
        let file = await lire();
        while (file.length) {
          const action = file[0];
          try {
            await executer(action);
            resultat.envoyees.push(action);
          } catch (e) {
            if (estTransitoire(e)) {
              const erreur = e instanceof Error ? e.message : String(e);
              const actuelle = (await lire()).map((a) => (a.id === action.id ? { ...a, tentatives: a.tentatives + 1, derniereErreur: erreur } : a));
              resultat.horsLigne = true;
              await ecrire(actuelle);
              break;
            }
            resultat.refusees.push({ action, message: e instanceof Error ? e.message : 'Action refusée.' });
          }
          // Retire l'action traitée, en relisant la file (une action a pu être ajoutée pendant l'envoi)
          file = (await lire()).filter((a) => a.id !== action.id);
          await ecrire(file);
        }
        return resultat;
      })().finally(() => { enCours = null; });
      return enCours;
    },

    abonner(f: (file: ActionEnAttente[]) => void): () => void {
      abonnes.add(f);
      return () => { abonnes.delete(f); };
    },
  };
}

export type FileHorsLigne = ReturnType<typeof creerFileHorsLigne>;

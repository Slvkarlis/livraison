import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, ApiError, http } from './api';
import type { LoginResponse, Profil } from './types';
interface Session {
  profil: Profil | null; chargement: boolean;
  connexion: (identifiant: string, motDePasse: string) => Promise<void>; deconnexion: () => void;
}
const SessionContext = createContext<Session | null>(null);

/**
 * Le jeton d'accès reste en mémoire. Seul le jeton de renouvellement (rotatif, révocable) est gardé dans le
 * sessionStorage : il survit à un rechargement de la page mais disparaît à la fermeture de l'onglet,
 * et n'est jamais partagé avec les autres onglets ni conservé sur le disque comme le localStorage.
 */
const CLE = 'fleetpulse.responsable.renouvellement';
function lireRenouvellement(): string | null {
  try { return sessionStorage.getItem(CLE); } catch { return null; }
}
function ecrireRenouvellement(v: string | null) {
  try { if (v) sessionStorage.setItem(CLE, v); else sessionStorage.removeItem(CLE); } catch { /* stockage indisponible : session en mémoire seulement */ }
}

/** Une seule restauration par chargement de page, même si React monte deux fois le fournisseur (StrictMode). */
let restauration: Promise<Profil | null> | null = null;
function restaurer(renouvellement: string): Promise<Profil | null> {
  restauration ??= http.request<LoginResponse>('POST', '/api/auth/refresh', { refreshToken: renouvellement })
    .then(j => http.setJetons(j))
    .then(verifierResponsable)
    .catch(async () => { ecrireRenouvellement(null); await http.setJetons(null); return null; });
  return restauration;
}

async function verifierResponsable(): Promise<Profil> {
  const p = await api.me();
  if (p.role !== 'RESPONSABLE' || p.statut !== 'ACTIF')
    throw new ApiError(403, "Accès refusé : cet espace est réservé aux responsables actifs. Utilisez votre application mobile.");
  return p;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [profil, setProfil] = useState<Profil | null>(null);
  // Un rechargement avec un jeton de renouvellement affiche le chargement le temps de restaurer la session.
  const [chargement, setChargement] = useState(() => lireRenouvellement() !== null);
  const [notification, setNotification] = useState('');
  const deconnexion = useCallback(() => {
    setProfil(null);
    void api.logout().catch(() => setNotification('Session locale fermée. Révocation serveur impossible : vérifiez le réseau.'));
  }, []);
  useEffect(() => {
    try { localStorage.removeItem('fleetpulse.responsable.token'); } catch { /* ancien stockage indisponible */ }
    http.onSauvegarde(async v => ecrireRenouvellement(v?.refreshToken ?? null));
    http.onExpire(() => { setProfil(null); setNotification('Session expirée ou compte désactivé. Reconnectez-vous.'); });
    const renouvellement = lireRenouvellement();
    let actif = true;
    if (renouvellement) {
      void restaurer(renouvellement).then(p => { if (actif) { setProfil(p); setChargement(false); } });
    }
    return () => { actif = false; http.onExpire(() => {}); http.onSauvegarde(async () => {}); };
  }, []);
  const connexion = useCallback(async (identifiant: string, motDePasse: string) => {
    await http.setJetons(await api.login(identifiant.trim(), motDePasse));
    try {
      setProfil(await verifierResponsable()); setNotification('');
    } catch (e) { await api.logout().catch(() => {}); throw e; }
  }, []);
  return <SessionContext.Provider value={{ profil, chargement, connexion, deconnexion }}>
    {notification && <div className="bandeau" role="status">{notification}</div>}{children}
  </SessionContext.Provider>;
}
export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession hors de SessionProvider');
  return session;
}

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, panierVide, peutRole, useAuth, type Adresse, type Commerce, type Panier, type PanierEnvoi, type Produit } from '@fleetpulse/shared';

type SessionMarche = {
  panier: Panier; changer: (p: Panier) => void;
  attente: PanierEnvoi | null; confirmer: (p: PanierEnvoi | null) => void;
  /** Adresses du client et adresse de livraison choisie (la premiere par defaut). */
  adresses: Adresse[] | null; adresse: Adresse | null; choisirAdresse: (id: number) => void; rechargerAdresses: () => Promise<Adresse[]>;
  /** Commerce et produits deja vus : le panier affiche noms et prix sans recharger le catalogue. */
  commercePanier: Commerce | null; commerces: Record<number, Commerce>; memoriser: (commerce: Commerce, produits?: Produit[]) => void; produits: Record<number, Produit>;
};
const Context = createContext<SessionMarche | null>(null);

export function MarcheSession({ children }: { children: ReactNode }) {
  const { profil } = useAuth();
  const [panier, changer] = useState(panierVide);
  const [attente, confirmer] = useState<PanierEnvoi | null>(null);
  const [adresses, setAdresses] = useState<Adresse[] | null>(null);
  const [adresseId, choisirAdresse] = useState<number | null>(null);
  const [commerces, setCommerces] = useState<Record<number, Commerce>>({});
  const [produits, setProduits] = useState<Record<number, Produit>>({});

  const rechargerAdresses = useCallback(async () => {
    const liste = await api.adresses();
    setAdresses(liste);
    choisirAdresse(id => (liste.some(a => a.id === id) ? id : liste[0]?.id ?? null));
    return liste;
  }, []);
  // Seul un client a des adresses ; un partenaire connecte n'appelle pas cette API.
  useEffect(() => {
    if (!peutRole(profil, 'CLIENT')) return;
    api.adresses().then(liste => { setAdresses(liste); choisirAdresse(id => (liste.some(a => a.id === id) ? id : liste[0]?.id ?? null)); })
      .catch(() => setAdresses([]));
  }, [profil]);

  const memoriser = useCallback((commerce: Commerce, liste?: Produit[]) => {
    setCommerces(c => ({ ...c, [commerce.id]: commerce }));
    if (liste) setProduits(p => ({ ...p, ...Object.fromEntries(liste.map(x => [x.id, x])) }));
  }, []);

  const valeur = useMemo<SessionMarche>(() => ({
    panier, changer, attente, confirmer,
    adresses, adresse: adresses?.find(a => a.id === adresseId) ?? null, choisirAdresse, rechargerAdresses,
    commercePanier: panier.partenaireId ? commerces[panier.partenaireId] ?? null : null, commerces, memoriser, produits,
  }), [panier, attente, adresses, adresseId, rechargerAdresses, commerces, memoriser, produits]);
  return <Context.Provider value={valeur}>{children}</Context.Provider>;
}

export function useMarche() {
  const s = useContext(Context);
  if (!s) throw new Error('Session catalogue absente.');
  return s;
}

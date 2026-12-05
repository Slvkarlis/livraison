import { api } from '@fleetpulse/shared';
import { router } from 'expo-router';

/**
 * Invitation de quartier touchée (bandeau ou push) : ouvre directement le commerce du groupe, « Livraison de quartier »
 * déjà choisie. Le groupe est retrouvé parmi ceux ouverts près des adresses du client (groupeId du push, sinon nom du
 * commerce cité dans le message) ; s'il n'existe plus (fenêtre close), la liste des commerces s'ouvre.
 */
export async function ouvrirInvitationQuartier({ groupeId, message }: { groupeId?: number; message?: string } = {}) {
  try {
    for (const adresse of await api.adresses()) {
      const groupes = await api.groupesQuartierProches(adresse.id);
      const g = groupes.find((x) => x.id === groupeId) ?? groupes.find((x) => message?.includes(x.commerce)) ?? groupes[0];
      if (g) {
        router.push({ pathname: '/commerce/[id]', params: { id: String(g.commerceId), quartier: '1' } });
        return;
      }
    }
  } catch { /* réseau : repli sur la liste */ }
  router.push('/nouvelle-commande');
}

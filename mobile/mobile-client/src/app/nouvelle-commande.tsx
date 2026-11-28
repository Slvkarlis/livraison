import { Redirect } from 'expo-router';

/** Ancien parcours en 4 etapes : la commande part maintenant de l'accueil (commerces de votre zone). */
export default function NouvelleCommande() {
  return <Redirect href="/" />;
}

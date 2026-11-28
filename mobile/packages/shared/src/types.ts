// Miroir des DTO du backend (package com.fleetpulse.livraison.Dto).

import type { SousRole, StatutCompte } from './sprint1';
export type Role = 'CLIENT' | 'PARTENAIRE' | 'LIVREUR' | 'RESPONSABLE';

export type StatutLivraison =
  | 'PENDING_PARTNER'
  | 'ACCEPTEE'
  | 'REFUSEE'
  | 'EN_PREPARATION'
  | 'PRETE'
  | 'AFFECTEE'
  | 'RECUPEREE'
  | 'ANNULEE'
  | 'EN_COURS'
  | 'A_PROXIMITE'
  | 'ARRIVEE'
  | 'LIVREE'
  | 'ECHEC'
  | 'RETOURNEE';

export type ModePaiement = 'COD' | 'CARTE';

export type StatutPaiement = 'A_LA_LIVRAISON' | 'ENCAISSE' | 'EN_ATTENTE' | 'PAYE' | 'ECHOUE';

export type TypeLivraison = 'IMMEDIATE' | 'PLANIFIEE';

/** US-2B2 : motif du refus d'une commande par le partenaire. */
export type MotifRefus = 'RUPTURE' | 'FERMETURE' | 'TROP_DE_COMMANDES' | 'AUTRE';

export interface Vehicule {
  id: number;
  immatriculation: string;
  type: string | null;
  capaciteKg: number | null;
  consommationLitres100Km: number;
  actif: boolean;
  livreurId: number | null;
}

export interface Profil {
  id: number;
  nom: string;
  prenom: string;
  email: string;
  telephone: string | null;
  role: Role;
  statut: StatutCompte;
  sousRole: SousRole;
  motifStatut: string | null;
  vehicule: Vehicule | null;
}

export interface Livraison {
  modeLivraison?: import('./sprint2').ModeLivraison | null;
  partenaireId: number | null;
  nomPartenaire: string | null;
  zoneNom: string | null;
  montantArticles: number | null;
  lignes: import('./sprint2').LigneCommande[];
  notes: string | null;
  id: number;
  codeSuivi: string;
  clientEmail: string;
  adresse: string;
  latitude: number;
  longitude: number;
  creneauDebut: string;
  creneauFin: string;
  typeLivraison: TypeLivraison;
  modePaiement: ModePaiement;
  statutPaiement: StatutPaiement | null;
  distanceKm: number;
  fraisLivraison: number;
  supplementImmediat: number;
  /** Total figé articles + frais ; frais seuls pour les anciennes commandes. */
  montantTotal: number;
  /** A remettre au livreur : 0 si deja paye par carte. */
  montantACollecter: number;
  statut: StatutLivraison;
  dateCreation: string;
  /** Decision du partenaire (Sprint 2 bis). */
  tempsPreparationMinutes: number | null;
  accepteeLe: string | null;
  motifRefus: MotifRefus | null;
  commentaireRefus: string | null;
  /** Fin de preparation annoncee (ajustable) et etapes de preparation. */
  pretePrevueLe: string | null;
  preparationDebutLe: string | null;
  preteLe: string | null;
  /** US-2B12 : annulation par le client. */
  annuleeLe: string | null;
  motifAnnulation: string | null;
  /** US-2B8 : coursier charge de la collecte. */
  livreurPrenom: string | null;
  /** US-2B9 : colis pris en charge a la boutique. */
  recupereeLe: string | null;
  /** US-306 : remise validee, montant reellement encaisse. */
  livreeLe: string | null;
  montantEncaisse: number | null;
  /** US-311 : annulee par le service client (responsable), pas par le client. */
  annuleeParService: boolean;
  groupeQuartierId?: number | null;
  voisinsQuartier?: number;
  fraisNormauxQuartier?: number | null;
  fraisAnnoncesQuartier?: number | null;
  expirationQuartier?: string | null;
  urlPaiementCarte?: string | null;
}

export interface LoginResponse {
  token: string;
  refreshToken: string;
  refreshExpiresInMs: number;
  type: string;
  expiresInMs: number;
}

export interface SignupRequest {
  nom: string;
  prenom: string;
  email: string;
  motDePasse: string;
  telephone?: string;
}

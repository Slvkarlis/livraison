import { naviguer } from '../etapes/commun.mjs';
export default async (s, o, [a = 'client']) => { await s.scene({ num: 'Debug', titre: 'Debug', acteurs: [a], actif: a }); await naviguer(s, a, '/'); await new Promise((r) => setTimeout(r, 2500)); return (await s.texte(a)).slice(0, 300); };

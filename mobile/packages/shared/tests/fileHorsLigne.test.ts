// Tests de la file hors ligne : node --experimental-strip-types --test packages/shared/tests/fileHorsLigne.test.ts (ou npm test -w @fleetpulse/shared)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creerFileHorsLigne, estTransitoire, TAILLE_MAX, type ActionEnAttente } from '../src/fileHorsLigne.ts';

class ErreurHttp extends Error { status: number; constructor(status: number, m: string) { super(m); this.status = status; } }

function memoire() {
  let v: string | null = null;
  return { lire: async () => v, ecrire: async (x: string | null) => { v = x; } };
}

test('rejoue dans l’ordre puis vide la file', async () => {
  const envoyees: string[] = [];
  const file = creerFileHorsLigne(memoire(), async (a) => { envoyees.push(a.id); });
  await file.ajouter('collecte', 8, { code: 'ABC' }, new Date(1));
  await file.ajouter('remise', 8, { preuve: '123456' }, new Date(2));
  const r = await file.rejouer();
  assert.deepEqual(envoyees, ['collecte-8-1', 'remise-8-2']);
  assert.equal(r.horsLigne, false);
  assert.equal((await file.lister()).length, 0);
});

test('sans réseau : arrêt à la première action, rien n’est perdu ni envoyé deux fois', async () => {
  let reseau = false;
  let appels = 0;
  const file = creerFileHorsLigne(memoire(), async () => { appels++; if (!reseau) throw new ErreurHttp(0, 'Serveur injoignable'); });
  await file.ajouter('collecte', 8, { code: 'A' });
  await file.ajouter('collecte', 9, { code: 'B' });
  const r1 = await file.rejouer();
  assert.equal(r1.horsLigne, true);
  assert.equal(appels, 1, 'la deuxième action n’est pas tentée');
  const enAttente = await file.lister();
  assert.equal(enAttente.length, 2);
  assert.equal(enAttente[0].tentatives, 1);
  reseau = true;
  const r2 = await file.rejouer();
  assert.equal(r2.envoyees.length, 2);
  assert.equal(appels, 3);
  assert.equal((await file.lister()).length, 0);
});

test('refus du serveur : retiré de la file et signalé, la suite continue', async () => {
  const file = creerFileHorsLigne(memoire(), async (a: ActionEnAttente) => {
    if (a.missionId === 8) throw new ErreurHttp(400, 'QR expiré : demandez au client de l’afficher à nouveau.');
  });
  await file.ajouter('remise', 8, { preuve: 'FLEETPULSE-REMISE|...' });
  await file.ajouter('collecte', 9, { code: 'B' });
  const r = await file.rejouer();
  assert.equal(r.refusees.length, 1);
  assert.match(r.refusees[0].message, /QR expiré/);
  assert.equal(r.envoyees.length, 1);
  assert.equal((await file.lister()).length, 0);
});

test('deux rejeux simultanés ne font qu’un envoi', async () => {
  let appels = 0;
  const file = creerFileHorsLigne(memoire(), async () => { appels++; await new Promise((r) => setTimeout(r, 20)); });
  await file.ajouter('collecte', 8, { code: 'A' });
  await Promise.all([file.rejouer(), file.rejouer(), file.rejouer()]);
  assert.equal(appels, 1);
});

test('une même action n’est pas mise deux fois en file ; taille bornée', async () => {
  const file = creerFileHorsLigne(memoire(), async () => {});
  await file.ajouter('collecte', 8, { code: 'A' });
  await file.ajouter('collecte', 8, { code: 'A2' });
  const l = await file.lister();
  assert.equal(l.length, 1);
  assert.equal(l[0].corps.code, 'A2');
  for (let i = 0; i < TAILLE_MAX - 1; i++) assert.equal(await file.ajouter('collecte', 100 + i, {}), true);
  assert.equal(await file.ajouter('collecte', 999, {}), false);
});

test('erreurs transitoires', () => {
  assert.equal(estTransitoire(new ErreurHttp(0, '')), true);
  assert.equal(estTransitoire(new ErreurHttp(503, '')), true);
  assert.equal(estTransitoire(new ErreurHttp(401, '')), true);
  assert.equal(estTransitoire(new ErreurHttp(409, '')), false);
  assert.equal(estTransitoire(new ErreurHttp(400, '')), false);
});

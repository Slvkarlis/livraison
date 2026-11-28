// Aperçu Expo exporté avec EXPO_PUBLIC_API_URL=http://127.0.0.1:18099 dans .tmp/choix-livraison-client.
// Serveur H2 isolé : aucune commande de la base de développement n'est modifiée.
// Prérequis : mvn test puis dependency:build-classpath -Dmdep.outputFile=../.tmp/backend-classpath-sprint9.txt -DincludeScope=test.
// Depuis mobile/mobile-client : Expo export --platform web --output-dir ../../.tmp/choix-livraison-client.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const racine = path.resolve(__dirname, '..'), temp = path.join(racine, '.tmp');
const base = 'http://127.0.0.1:18099', web = 'http://127.0.0.1:15179';
const pause = ms => new Promise(r => setTimeout(r, ms));
async function attendre(fn, titre, delai = 25000) {
  const fin = Date.now() + delai; while (Date.now() < fin) { if (await fn()) return; await pause(120); } throw new Error(titre);
}
async function api(methode, route, corps, token) {
  const r = await fetch(base + '/api' + route, { method: methode, signal: AbortSignal.timeout(10000),
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: corps ? JSON.stringify(corps) : undefined });
  if (!r.ok) throw new Error(`${methode} ${route} : ${r.status} ${await r.text()}`); return r.json();
}
async function main() {
  const java = process.env.JAVA_HOME || path.join(temp, 'jdk25', fs.readdirSync(path.join(temp, 'jdk25'))[0]);
  const cp = [path.join(racine, 'backend/target/test-classes'), path.join(racine, 'backend/target/classes'), fs.readFileSync(path.join(temp, 'backend-classpath-sprint9.txt'), 'utf8').trim()].join(path.delimiter);
  const fd = fs.openSync(path.join(temp, 'choix-livraison-navigateur-backend.log'), 'w');
  const backend = spawn(path.join(java, 'bin/java.exe'), ['-Dspring.devtools.restart.enabled=false', '-cp', cp, 'com.fleetpulse.livraison.LivraisonApplication',
    '--server.port=18099', '--spring.datasource.url=jdbc:h2:mem:choixclient;MODE=MySQL;DB_CLOSE_DELAY=-1', '--spring.profiles.active=demo',
    '--app.demo.enabled=true', '--app.sprint9.donnees-demo=true', '--app.commandes.intervalle-secondes=0', '--app.dispatch.par-lots=true',
    '--app.dispatch.planificateur=false', '--app.bi.planificateur=false', '--app.stripe.secret-key=',
    '--app.cors.origines=http://127.0.0.1:15179', '--debug=false', '--logging.level.root=WARN'], { windowsHide: true, stdio: ['ignore', fd, fd] });
  const dist = path.join(temp, 'choix-livraison-client');
  const serveur = http.createServer((req, res) => {
    const candidat = path.resolve(dist, '.' + decodeURIComponent(req.url.split('?')[0]));
    const fichier = candidat.startsWith(dist + path.sep) && fs.existsSync(candidat) && fs.statSync(candidat).isFile() ? candidat : path.join(dist, 'index.html');
    res.writeHead(200, { 'Content-Type': ({ '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.ttf': 'font/ttf', '.png': 'image/png', '.svg': 'image/svg+xml' })[path.extname(fichier)] || 'application/octet-stream' }); fs.createReadStream(fichier).pipe(res);
  });
  let navigateur, ws;
  try {
    await attendre(async () => { try { return (await fetch(base + '/api/auth/config')).ok; } catch { return false; } }, 'Backend H2 indisponible', 60000);
    await attendre(async () => { try { return !!(await api('POST', '/auth/login', { email: 'commerce@sprint9.demo', motDePasse: 'demo-sprint9-password' })).token; } catch { return false; } }, 'Comptes démo non initialisés');
    await new Promise(r => serveur.listen(15179, '127.0.0.1', r));
    const executable = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
    if (!executable) throw new Error('Edge ou Chrome requis.');
    const profil = path.join(temp, 'choix-client-chrome-' + Date.now());
    navigateur = spawn(executable, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + profil, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
    let cible;
    await attendre(async () => { try { const port = fs.readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; cible = (await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()).find(c => c.type === 'page'); return !!cible; } catch { return false; } }, 'Navigateur indisponible');
    ws = new WebSocket(cible.webSocketDebuggerUrl); await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
    let sequence = 0; const requetes = new Map(), erreurs = [];
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const a = requetes.get(m.id); if (!a) return; requetes.delete(m.id); m.error ? a.reject(new Error(m.error.message)) : a.resolve(m.result); } else if (m.method === 'Runtime.exceptionThrown') erreurs.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); };
    const cdp = (method, params = {}) => new Promise((resolve, reject) => { const id = ++sequence; requetes.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
    const evaluer = async expression => { const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
    const contient = texte => attendre(async () => (await evaluer('document.body.innerText')).includes(texte), 'Texte absent : ' + texte);
    const cliquer = async label => {
      const selecteur = `Array.from(document.querySelectorAll('button,[role=button],[role=radio],a')).find(b => [b.getAttribute('aria-label'),b.innerText].some(t => t?.includes(${JSON.stringify(label)})))`;
      await attendre(() => evaluer(`!!(${selecteur})`), 'Action absente : ' + label);
      await evaluer(`(${selecteur}).click()`);
    };
    const remplir = (label, valeur) => evaluer(`(() => { const c=document.querySelector('input[aria-label="'+${JSON.stringify(label)}+'"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(c,${JSON.stringify(valeur)}); c.dispatchEvent(new Event('input',{bubbles:true})); })()`);
    const capture = async nom => { await evaluer("document.querySelector('[role=radio]').parentElement.scrollIntoView({block:'center'})"); await pause(500); const r = await cdp('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(temp, nom), Buffer.from(r.data, 'base64')); };
    await cdp('Runtime.enable'); await cdp('Page.enable'); await cdp('Emulation.setDeviceMetricsOverride', { width: 430, height: 1100, deviceScaleFactor: 1, mobile: true });
    await cdp('Page.navigate', { url: web + '/connexion' }); await contient('Bon retour');
    await remplir('Email ou téléphone', 'voisin1@sprint9.demo'); await remplir('Mot de passe', 'demo-sprint9-password'); await cliquer('Se connecter');
    await contient('Nouvelle commande'); await cliquer('Nouvelle commande'); await contient('La Table du quartier'); await cliquer('La Table du quartier');
    await contient('Menu quartier démo'); await cliquer('Ajouter Menu quartier démo'); await contient('Comment souhaitez-vous être livré ?');
    assert.equal(await evaluer("document.querySelector('[role=radio][aria-label=\"Livraison privée\"]').getAttribute('aria-checked')"), 'true');
    await evaluer(`window.__devisVus=[]; const fetchInitial=window.fetch.bind(window); window.fetch=async (...args)=>{const r=await fetchInitial(...args); if(String(args[0]).includes('/commandes/devis')&&r.ok)window.__devisVus.push({requete:JSON.parse(args[1].body),devis:await r.clone().json()});return r;};`);
    await cliquer('Calculer les frais et le total'); await attendre(() => evaluer('window.__devisVus.length===1'), 'Devis privé absent');
    let devis = await evaluer('window.__devisVus.at(-1)'); assert.equal(devis.requete.modeLivraison, 'PRIVEE'); assert.equal(devis.devis.fraisLivraison, 3); assert.equal(devis.devis.groupeDisponible, null);
    await capture('choix-livraison-privee.png');
    await cliquer('Livraison de quartier'); await attendre(() => evaluer("!document.body.innerText.includes('Vérifier et confirmer')"), 'Le choix doit invalider le devis');
    // Un autre voisin choisit lui-même le quartier ; son groupe ne modifie pas le choix du client courant.
    const autre = (await api('POST', '/auth/login', { email: 'voisin2@sprint9.demo', motDePasse: 'demo-sprint9-password' })).token;
    const partenaire = (await api('POST', '/auth/login', { email: 'commerce@sprint9.demo', motDePasse: 'demo-sprint9-password' })).token;
    const adresse = (await api('GET', '/adresses', null, autre))[0], produit = (await api('GET', '/partenaire/produits', null, partenaire))[0];
    const panier = { partenaireId: produit.partenaireId, adresseId: adresse.id, lignes: [{ produitId: produit.id, quantite: 1 }], modeLivraison: 'QUARTIER' };
    const offre = await api('POST', '/commandes/devis', panier, autre);
    await api('POST', '/commandes', { ...panier, devisEmpreinte: offre.empreinte, cleIdempotence: crypto.randomUUID() }, autre);
    await cliquer('Calculer les frais et le total'); await attendre(() => evaluer('window.__devisVus.length===2'), 'Devis quartier absent');
    devis = await evaluer('window.__devisVus.at(-1)'); assert.equal(devis.requete.modeLivraison, 'QUARTIER'); assert.equal(devis.devis.fraisLivraison, 1.8); assert.equal(devis.devis.groupeDisponible.nbMembres, 1);
    await capture('choix-livraison-quartier.png');
    await cliquer('Livraison privée'); await cliquer('Calculer les frais et le total'); await attendre(() => evaluer('window.__devisVus.length===3'), 'Retour au devis privé absent');
    devis = await evaluer('window.__devisVus.at(-1)'); assert.equal(devis.devis.modeLivraison, 'PRIVEE'); assert.equal(devis.devis.fraisLivraison, 3); assert.equal(devis.devis.groupeDisponible, null);
    assert.deepEqual(erreurs, []); console.log('OK : privé par défaut, choix explicite, devis invalidé, remise quartier et retour au tarif privé dans le navigateur.');
    await cdp('Browser.close').catch(() => {});
  } finally { ws?.close(); navigateur?.kill(); backend.kill(); serveur.close(); fs.closeSync(fd); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });

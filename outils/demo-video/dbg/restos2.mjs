import { appel, connexion } from '../pilote.mjs';
for (const e of ['pizzalafayette', 'leboncouscous', 'sandwicheriebabbhar']) {
  try { const t = await connexion(e + '@partenaire.fleetpulse.tn'); const c = await appel(t, 'GET', '/api/partenaire/commerce');
    const cmds = await appel(t, 'GET', '/api/partenaire/commandes').catch(() => []);
    console.log(e, c.id, c.nomCommerce, c.ouvert ?? '', 'commandes actives', (Array.isArray(cmds) ? cmds : cmds.contenu || []).filter((x) => !['LIVREE','ANNULEE','REFUSEE','ECHEC','RETOURNEE'].includes(x.statut)).length);
  } catch (err) { console.log(e, 'ERREUR', err.message.slice(0, 120)); }
}
for (let i = 7; i <= 12; i++) { const em = `client${String(i).padStart(4, '0')}@demo.fleetpulse.tn`; try { const t = await connexion(em); const a = await appel(t, 'GET', '/api/adresses'); const m = await appel(t, 'GET', '/api/auth/moi').catch(() => ({})); console.log(em, m.prenom ?? '', a.map((x) => x.libelle + ':' + x.id).join(',')); } catch (err) { console.log(em, err.message.slice(0, 80)); } }

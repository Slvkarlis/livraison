import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type BrouillonInvitation, type InvitationVue, type ModeEnvoi, type ProspectVue } from '../api';
import { IconeIa } from './DecouverteIa';
import { Alerte } from './ui';

/** vide : rien à perdre ; brouillon : email non envoyé ; envoi : ne pas fermer. */
export type EtatEmail = 'vide' | 'brouillon' | 'envoi';

const SUJET_MAX = 150;
const MESSAGE_MAX = 4000;
const FMT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const MODES: Record<ModeEnvoi, string> = {
  SIMULE: 'Envoi simulé : écrit dans le journal du serveur, aucun email n’est parti.',
  DEMO: 'Mode démonstration : envoyé à l’adresse du responsable, pas au commerce.',
  REEL: 'Envoyé au commerce.',
};

/** Invitation d'un commerce : email proposé par l'IA, modifiable, envoyé seulement au clic du responsable. */
export function EmailInvitation({ prospect: p, onEtat, onEnvoye }: {
  prospect: ProspectVue; onEtat: (etat: EtatEmail) => void; onEnvoye: () => Promise<void>;
}) {
  const aInviter = p.statut === 'A_CONTACTER';
  const [propose, setPropose] = useState<BrouillonInvitation | null>(null);
  const [destinataire, setDestinataire] = useState('');
  const [sujet, setSujet] = useState('');
  const [message, setMessage] = useState('');
  const [redaction, setRedaction] = useState(aInviter);
  const [envoi, setEnvoi] = useState(false);
  const [remplacer, setRemplacer] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoyes, setEnvoyes] = useState<InvitationVue[] | null>(null);
  const lance = useRef(false);

  const proposer = useCallback(async () => {
    try {
      const b = await api.brouillonInvitation(p.id);
      setPropose(b); setSujet(b.sujet); setMessage(b.message); setErreur(null);
    } catch (e) { setErreur((e as Error).message); }
    finally { setRedaction(false); }
  }, [p.id]);

  // Une seule proposition à l'ouverture de l'onglet (l'offre gratuite de l'IA est limitée)
  useEffect(() => {
    if (!aInviter || lance.current) return;
    lance.current = true;
    void proposer();
  }, [aInviter, proposer]);

  useEffect(() => {
    if (aInviter) return;
    let actif = true;
    api.invitations(p.id).then(l => { if (actif) setEnvoyes(l); }).catch(e => { if (actif) setErreur((e as Error).message); });
    return () => { actif = false; };
  }, [aInviter, p.id]);

  const modifie = propose != null && (sujet !== propose.sujet || message !== propose.message || destinataire.trim() !== '');
  const etat: EtatEmail = !aInviter ? 'vide' : envoi ? 'envoi' : propose || message.trim() ? 'brouillon' : 'vide';
  useEffect(() => { onEtat(etat); }, [etat, onEtat]);

  function regenerer() {
    if (modifie && !remplacer) { setRemplacer(true); return; }
    setRemplacer(false); setRedaction(true); setErreur(null);
    void proposer();
  }

  async function envoyer() {
    setEnvoi(true); setErreur(null);
    try { await api.envoyerInvitation(p.id, { destinataire: destinataire.trim(), sujet, message }); await onEnvoye(); }
    catch (e) { setErreur((e as Error).message); }
    finally { setEnvoi(false); }
  }

  if (!aInviter) return (
    <section className="fp-bloc">
      <h3>Emails envoyés</h3>
      {erreur && <Alerte message={erreur} />}
      {envoyes?.length === 0 && <p className="discret">Aucun email envoyé depuis FleetPulse. L’invitation est réservée aux commerces « À contacter ».</p>}
      {envoyes?.map(i => (
        <article key={i.id} className="em-envoye">
          <p className="em-envoye-tete"><b>{i.sujet}</b><span className="discret">{FMT.format(new Date(i.envoyeLe))}</span></p>
          <p className="em-mode">{MODES[i.mode]}{i.destinataire && i.mode !== 'REEL' && ` Adresse saisie pour le commerce : ${i.destinataire}.`}{i.destinataire && i.mode === 'REEL' && ` (${i.destinataire})`}</p>
          <p className="em-texte">{i.message}</p>
        </article>
      ))}
    </section>
  );

  if (redaction) return (
    <section className="fp-bloc em-redaction" role="status">
      <IconeIa taille={34} recherche />
      <p><b>L’IA rédige une invitation pour {p.nom}…</b></p>
      <p className="discret">Quelques secondes. Vous pourrez tout modifier avant l’envoi.</p>
    </section>
  );

  const mode = propose?.mode;
  const pret = sujet.trim() !== '' && message.trim() !== '' && (mode !== 'REEL' || destinataire.trim() !== '');
  return (
    <form className="fp-bloc formulaire em-formulaire" onSubmit={e => { e.preventDefault(); void envoyer(); }}>
      <div className="em-tete">
        {propose?.source === 'IA'
          ? <span className="ia-nouveau"><IconeIa taille={14} />Proposé par l’IA (Gemini)</span>
          : <span className="badge ton-neutre">Email standard</span>}
        <button type="button" className="bouton-lien" disabled={envoi} onClick={regenerer} onBlur={() => setRemplacer(false)}>
          {remplacer ? 'Remplacer mon texte ?' : propose?.source === 'MODELE' ? 'Réessayer avec l’IA' : 'Proposer un autre texte'}
        </button>
      </div>
      {propose?.avertissement && <p className="discret em-note">{propose.avertissement}</p>}
      {mode === 'DEMO' && <p className="em-demo"><b>Mode démonstration.</b> L’email partira à {propose?.adresseDemo}, pas au commerce.</p>}
      {mode === 'SIMULE' && <p className="em-demo"><b>Envoi simulé.</b> Aucune boîte mail n’est configurée : l’email sera écrit dans le journal du serveur.</p>}
      <div className="em-ligne">
      <label className="champ"><span>Adresse du commerce{mode !== 'REEL' && ' (facultative en démonstration)'}</span>
        <input type="email" value={destinataire} maxLength={160} required={mode === 'REEL'} disabled={envoi} placeholder="contact@commerce.tn" onChange={e => setDestinataire(e.target.value)} />
      </label>
      <label className="champ"><span>Objet</span>
        <input value={sujet} maxLength={SUJET_MAX} required disabled={envoi} onChange={e => setSujet(e.target.value)} />
      </label>
      </div>
      <label className="champ"><span>Message</span>
        <textarea rows={13} value={message} maxLength={MESSAGE_MAX} required disabled={envoi} onChange={e => setMessage(e.target.value)} />
      </label>
      {erreur && <Alerte message={erreur} />}
      <div className="em-pied">
        <span className="discret">Relisez avant d’envoyer : le commerce passera ensuite à « Contacté ».</span>
        <button className="bouton" disabled={envoi || !pret}>{envoi ? 'Envoi…' : 'Envoyer l’email'}</button>
      </div>
    </form>
  );
}

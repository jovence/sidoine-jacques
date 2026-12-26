import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, BookHeart, Check, ChevronRight, Download, Eye, EyeOff, LogOut, MailOpen, MessageCircle, Minus, Phone, Plus, RefreshCw, Search, Trash2, UserPlus, Users, X } from 'lucide-react';
import { call, isDemo, load, save } from '../api.js';
import { Flower, Pagne } from '../ui.jsx';

const plural = (n, one, many = one + 's') => `${n} ${n < 2 ? one : many}`;
const date = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Douala' });
const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const spaced = (p) => p.replace(/^\+237(\d{3})(\d{2})(\d{2})(\d{2})$/, '$1 $2 $3 $4');
// What each answer is called, and where its WhatsApp message stands.
const states = { pending: 'À valider', accepted: 'Accepté', declined: 'Refusé', not_coming: 'Ne vient pas' };
// The one line under a guest's name. A refusal or an absence has no head count.
const line = (g) => (g.status === 'not_coming' || g.status === 'declined' ? states[g.status] : `${g.status === 'pending' ? states.pending : 'Vient'} · ${plural(g.guests, 'personne')}`);
const marks = { queued: 'en attente d’envoi', sent: 'transmis', failed: 'échec' };
// NKUL taking a message is all we learn: nothing says it reached the phone.
const handed = 'Remis à WhatsApp ; la remise sur le téléphone n’est pas suivie';
const reason = (code) => ({ not_on_whatsapp: 'ce numéro n’est pas sur WhatsApp' })[code] || 'l’envoi a échoué';
// A message dropped before it left, because the guest or the decision moved: nothing went wrong in sending.
const cancelled = (g) => g.notice_state === 'failed' && g.notice_error === 'superseded';
const tone = (g) => (cancelled(g) ? 'cancelled' : g.notice_state);
const dropped = 'Message annulé (la décision a changé)';
const delivery = (g) => (cancelled(g) ? 'Message annulé : la situation de l’invité a changé avant l’envoi, vérifiez puis renvoyez' : { queued: 'Message en attente d’envoi', sent: 'Message transmis à WhatsApp', failed: `Échec : ${reason(g.notice_error)}` }[g.notice_state]);
// A message about an earlier decision says nothing about the answer as it stands now.
const current = (g) => !!g.notice_state && g.notice_kind === g.status;
const moved = 'Cette réponse vient de changer. La fiche est mise à jour, vérifiez-la puis recommencez.';
const why = (x) => ({ 0: 'Pas de connexion. Réessayez.', 400: 'Vérifiez le nom et le numéro.', 409: 'Ce numéro est déjà celui d’un autre invité.', 429: 'Trop d’essais. Attendez quelques minutes.' })[x.status] || 'Cela n’a pas marché. Réessayez dans un instant.';

export default function Couple() {
  const [data, setData] = useState(null), [state, setState] = useState(isDemo ? 'soon' : 'loading'), [note, setNote] = useState('');
  const refresh = useCallback(async () => {
    try { const d = await call('GET', 'couple/overview'); setData(d); setState('open'); setNote(''); return d; }
    catch (x) { if (x.status === 401) { setData(null); setState('login'); } else { setNote(why(x)); setState((s) => (s === 'loading' ? 'down' : s)); } }
  }, []);
  // New answers arrive by themselves: every minute, and each time the page comes back to the screen.
  useEffect(() => {
    if (isDemo) return;
    refresh();
    const again = () => { if (!document.hidden) refresh(); };
    const timer = setInterval(again, 60000);
    document.addEventListener('visibilitychange', again);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', again); };
  }, [refresh]);

  if (state === 'open') return <Home data={data} note={note} refresh={refresh} onLeave={async () => { await call('POST', 'couple/logout').catch(() => {}); setData(null); setState('login'); }} />;
  return (
    <main className="gate">
      <Flower className="corner" /><Pagne />
      <div className="gate-in">
        <p className="mono big">S<em>&amp;</em>J</p>
        <h1>Espace des mariés</h1>
        {state === 'loading' && <p role="status">Ouverture…</p>}
        {state === 'soon' && <p>Cette page s’ouvrira bientôt.</p>}
        {state === 'down' && <><p role="alert">{note}</p><button className="btn gold" onClick={refresh}><RefreshCw size={17} />Réessayer</button></>}
        {state === 'login' && <Login onOpen={() => { setState('loading'); refresh(); }} />}
      </div>
    </main>
  );
}

function Login({ onOpen }) {
  const [password, setPassword] = useState(''), [show, setShow] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const enter = async (e) => {
    e.preventDefault();
    if (!password) { setErr('Écrivez votre mot de passe.'); return; }
    setBusy(true);
    try { await call('POST', 'couple/login', { password }); onOpen(); }
    catch (x) { setErr(x.status === 401 ? 'Ce mot de passe n’est pas le bon.' : why(x)); setBusy(false); }
  };
  return (
    <form onSubmit={enter} noValidate>
      <input type="text" name="username" autoComplete="username" value="Sidoine et Jacques" readOnly hidden />
      <label htmlFor="c-pass">Mot de passe</label>
      <div className="pass"><input id="c-pass" type={show ? 'text' : 'password'} autoComplete="current-password" autoCapitalize="none" spellCheck={false} value={password} onChange={(e) => { setPassword(e.target.value); setErr(''); }} aria-invalid={!!err} aria-describedby="c-err" />
        <button type="button" aria-label={show ? 'Cacher le mot de passe' : 'Voir le mot de passe'} onClick={() => setShow(!show)}>{show ? <EyeOff size={20} /> : <Eye size={20} />}</button></div>
      {err && <p className="err" id="c-err" role="alert">{err}</p>}
      <button className="btn gold wide" disabled={busy}>{busy ? 'Un instant…' : 'Entrer'}</button>
    </form>
  );
}

function Home({ data, note, refresh, onLeave }) {
  const [tab, setTab] = useState('resume'), [open, setOpen] = useState(null), [picked, setPicked] = useState('all'), [kind, setKind] = useState('private');
  // The sheet keeps the guest as they were when it opened. "n" grows to start it again from fresh data.
  const show = (guest) => setOpen({ guest, n: 0 });
  const reload = (guest) => setOpen((o) => o && o.guest.id === guest.id ? { guest, n: o.n + 1, stale: moved } : o);
  const [since] = useState(() => { const last = load('couple-seen', null); save('couple-seen', Date.now()); return last ?? 0; });
  const isNew = (d) => since > 0 && new Date(d) > since;
  const { summary, guests, messages } = data;
  const words = guests.filter((g) => g.message);
  const fresh = { invites: guests.filter((g) => isNew(g.updated_at)).length, messages: messages.filter((m) => isNew(m.created_at)).length + words.filter((g) => isNew(g.updated_at)).length };
  const go = (t) => { setTab(t); scrollTo({ top: 0, behavior: 'instant' }); };
  const tabs = [['resume', 'Résumé', BarChart3], ['invites', 'Invités', Users], ['messages', 'Messages', BookHeart]];
  return (
    <div className="home">
      <header><div className="wrap">
        <a className="mono" href="../" aria-label="Voir l’invitation">S&amp;J</a><h1>Espace des mariés</h1>
        <button aria-label="Actualiser" onClick={refresh}><RefreshCw size={20} /></button><button aria-label="Se déconnecter" onClick={onLeave}><LogOut size={20} /></button>
      </div><div className="strip" /></header>
      {note && <p className="notice" role="alert">{note} Les chiffres affichés datent de la dernière mise à jour.</p>}
      <main className="wrap">
        {tab === 'resume' && <Summary summary={summary} fresh={fresh} words={words.length} messages={messages} read={(k) => { setKind(k); go('messages'); }} pick={(p) => { setPicked(p); go('invites'); }} />}
        {tab === 'invites' && <Guests guests={guests} isNew={isNew} picked={picked} setPicked={setPicked} onOpen={show} />}
        {tab === 'messages' && <Messages kind={kind} setKind={setKind} words={words} messages={messages} isNew={isNew} refresh={refresh} />}
      </main>
      <nav className="dock tabs3" aria-label="Rubriques">{tabs.map(([id, label, I]) => (
        <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}>{tab === id && <i />}<I size={20} /><span>{label}</span>{!!fresh[id] && tab !== id && <b className="dot" aria-label={plural(fresh[id], 'nouveau', 'nouveaux')}>{fresh[id]}</b>}</button>))}</nav>
      {open && <Sheet key={`${open.guest.id || 'new'}:${open.n}`} guest={open.guest} stale={open.stale} live={guests.find((g) => g.id === open.guest.id) || open.guest} onClose={() => setOpen(null)} onStale={reload} refresh={refresh} />}
    </div>
  );
}

function Summary({ summary: s, fresh, words, messages, pick, read }) {
  const latest = [...messages].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 3);
  return (
    <>
      {s.pending > 0 && <button className="todo" onClick={() => pick('pending')}><b>{s.pending}</b><span><strong>{s.pending < 2 ? 'demande à valider' : 'demandes à valider'}</strong>{plural(s.pending_people, 'personne')} {s.pending_people < 2 ? 'attend' : 'attendent'} votre réponse</span><ChevronRight size={22} aria-hidden="true" /></button>}
      <section className="total"><strong>{s.people}</strong><p>{s.people < 2 ? 'personne attendue' : 'personnes attendues'}</p>
        <div><button onClick={() => pick('yes')}><b>{s.coming}</b>{s.coming < 2 ? 'invité vient' : 'invités viennent'}</button><button onClick={() => pick('no')}><b>{s.absent}</b>{s.absent < 2 ? 'ne vient pas' : 'ne viennent pas'}</button><button onClick={() => pick('declined')}><b>{s.declined}</b>{s.declined < 2 ? 'refusé' : 'refusés'}</button></div></section>
      <section className="box"><h2>Vos messages</h2>
        <button className="link" onClick={() => read('book')}><BookHeart size={22} /><span><b>{plural(messages.length, 'message')}</b>dans le livre d’or</span></button>
        {!!latest.length && <ul className="latest">{latest.map((m) => <li key={m.id}><b>{m.name}{m.hidden && <small> (masqué)</small>}</b><p>{m.message.trim().split('\n')[0]}</p></li>)}</ul>}
        {!!messages.length && <button className="btn plain small" onClick={() => read('book')}>Voir tous les messages</button>}
        <button className="link" onClick={() => read('private')}><MailOpen size={22} /><span><b>{plural(words, 'mot privé', 'mots privés')}</b>écrits avec les réponses</span></button>
        {!!(fresh.invites + fresh.messages) && <p className="fresh">Depuis votre dernière visite : {plural(fresh.invites, 'réponse')} et {plural(fresh.messages, 'message')}.</p>}</section>
    </>
  );
}

function Guests({ guests, isNew, picked, setPicked, onOpen }) {
  const [text, setText] = useState('');
  const filters = [['all', 'Tous'], ['pending', 'À valider'], ['yes', 'Présents'], ['declined', 'Refusés'], ['no', 'Absents']];
  const shown = useMemo(() => {
    const t = plain(text.trim()), n = text.replace(/\D/g, '');
    const wanted = { pending: 'pending', yes: 'accepted', declined: 'declined', no: 'not_coming' }[picked];
    const fits = (g) => picked === 'all' || g.status === wanted;
    // Requests waiting for an answer come first; the rest keeps the server's order.
    return guests.filter((g) => fits(g) && (!t || plain(g.name).includes(t) || (n.length > 2 && g.phone?.includes(n)))).sort((a, b) => (b.status === 'pending') - (a.status === 'pending'));
  }, [guests, text, picked]);
  const sum = (status) => shown.reduce((n, g) => n + (g.status === status ? g.guests : 0), 0);
  const count = picked === 'pending' ? `${plural(shown.length, 'demande')}, ${plural(sum('pending'), 'personne')} en attente`
    : picked === 'declined' ? plural(shown.length, 'demande refusée', 'demandes refusées')
    : picked === 'no' ? plural(shown.length, 'invité')
    : `${plural(shown.length, 'invité')}, ${plural(sum('accepted'), 'personne acceptée', 'personnes acceptées')}`;
  return (
    <>
      <div className="tools">
        <label className="search"><Search size={19} /><input type="search" aria-label="Chercher un invité" placeholder="Nom ou numéro" value={text} onChange={(e) => setText(e.target.value)} /></label>
        <button className="btn gold small" onClick={() => onOpen({ name: '', phone: '', attending: true, guests: 1, message: '' })}><UserPlus size={18} />Ajouter</button>
        <a className="btn plain small" href={`${import.meta.env.VITE_API_URL}/couple/guests.xlsx`} download><Download size={18} />Excel</a>
      </div>
      <div className="chips" role="group" aria-label="Filtrer">{filters.map(([id, label]) => <button key={id} aria-pressed={picked === id} onClick={() => setPicked(id)}>{label}</button>)}</div>
      <p className="count-line" role="status">{count}</p>
      {!shown.length && <p className="empty">{guests.length ? 'Aucun invité ne correspond. Changez le filtre ou la recherche.' : 'Aucune réponse pour le moment. Partagez le lien de l’invitation, les réponses arriveront ici. Vous pouvez aussi ajouter un invité qui vous a appelés.'}</p>}
      <ul className="guests">{shown.map((g) => (
        <li key={g.id}><button className="guest" onClick={() => onOpen(g)}>
          <span className={'many ' + g.status}>{g.attending ? g.guests : <X size={18} />}</span>
          <span className="who"><b>{g.name}{isNew(g.updated_at) && <em>Nouveau</em>}</b>
            <span className="tags"><span className={'badge ' + g.status}>{line(g)}</span>{current(g) && <span className={'wire ' + tone(g)} title={g.notice_state === 'sent' ? handed : undefined}>WhatsApp : {cancelled(g) ? 'annulé' : marks[g.notice_state]}</span>}</span></span></button>
          {g.phone && <a href={'tel:' + g.phone} aria-label={'Appeler ' + g.name}><Phone size={19} /></a>}</li>))}</ul>
    </>
  );
}

function Sheet({ guest, stale, live, onClose, onStale, refresh }) {
  const box = useRef(null), isNew = !guest.id;
  const [f, setF] = useState({ ...guest, phone: guest.phone ? spaced(guest.phone) : '' }), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [sure, setSure] = useState(false), [past, setPast] = useState(null), [refused, setRefused] = useState(''), [notice, setNotice] = useState(stale);
  const set = (o) => { setF((v) => ({ ...v, ...o })); setErr(''); };
  useEffect(() => { box.current.showModal(); if (guest.changes) call('GET', `couple/guests/${guest.id}/history`).then(setPast).catch(() => {}); }, [guest]);
  // "seen" is the answer as it stood when the sheet opened: the server refuses to act on an older one.
  const seen = guest.updated_at;
  // A 409 on an existing guest ("kind") means the sheet may be out of date: start it again from fresh data.
  const run = async (work, fail = setErr, kind) => {
    setBusy(true); fail(''); setNotice('');
    try { await work(); await refresh(); onClose(); }
    catch (x) {
      if (x.status === 409 && kind) {
        const now = (await refresh())?.guests.find((g) => g.id === guest.id);
        // A save is also refused for a number that is someone else's: then nothing moved and the typing stays.
        if (now && (kind === 'decision' || now.updated_at !== seen)) { onStale(now); return; }
        // No fresh data: the buttons of a decision stay locked.
        if (!now && kind === 'decision') { fail('Cette réponse vient de changer. Fermez la fiche, actualisez puis rouvrez-la.'); return; }
      }
      fail(why(x)); setBusy(false);
    }
  };
  // "expect" is the status on screen when the sheet opened, so another phone's decision is not undone unseen.
  const expect = guest.status === 'not_coming' ? undefined : guest.status;
  const act = (path, body) => run(() => call('POST', `couple/guests/${guest.id}/${path}`, { ...body, expect }), setRefused, 'decision');
  const store = (e) => {
    e.preventDefault();
    if (f.name.trim().length < 2) { setErr('Écrivez le nom de l’invité.'); return; }
    const d = f.phone.replace(/[^\d+]/g, '').replace(/^00/, '+');
    const phone = !d ? null : d.startsWith('+') ? d : /^237\d{9}$/.test(d) ? '+' + d : '+237' + d;
    if (phone && !/^\+(237[26]\d{8}|(?!237)[1-9]\d{7,14})$/.test(phone)) { setErr('Ce numéro n’est pas complet. Pour un numéro étranger, commencez par + et l’indicatif du pays.'); return; }
    const body = { name: f.name, phone, attending: f.attending, guests: f.attending ? Math.max(1, f.guests) : 0, message: f.message };
    run(() => (isNew ? call('POST', 'couple/guests', body) : call('PUT', `couple/guests/${guest.id}`, { ...body, seen })), setErr, !isNew && 'save');
  };
  return (
    <dialog ref={box} className="sheet" aria-labelledby="s-title" onClose={onClose} onClick={(e) => { if (e.target === box.current) box.current.close(); }}>
      <form onSubmit={store} noValidate>
        <div className="sheet-top"><h2 id="s-title">{isNew ? 'Ajouter un invité' : guest.name}</h2><button type="button" aria-label="Fermer" onClick={() => box.current.close()}><X size={22} /></button></div>
        {notice && <p className="err stale" role="alert">{notice}</p>}
        {guest.phone && <div className="reach"><a className="btn dark small" href={'tel:' + guest.phone}><Phone size={17} />Appeler</a><a className="btn plain small" target="_blank" rel="noreferrer" href={'https://wa.me/' + guest.phone.slice(1)}><MessageCircle size={17} />WhatsApp</a></div>}
        {!isNew && guest.message && <blockquote>{guest.message}</blockquote>}
        {!isNew && live.status !== 'not_coming' && <Decision guest={live} seen={seen} busy={busy} act={act} />}
        {!isNew && live.status === 'not_coming' && cancelled(live) && <p className="hint-line">{dropped}</p>}
        {!isNew && live.status === 'not_coming' && live.notice_kind === 'accepted' && live.notice_state === 'sent' && <p className="hint-line">Message transmis à WhatsApp : une invitation était déjà partie pour ce numéro.</p>}
        {refused && <p className="err" role="alert">{refused}</p>}
        {isNew && <p className="hint-line">Les invités que vous ajoutez sont acceptés d’office. Aucun message ne leur est envoyé.</p>}
        <label>Nom<input value={f.name} maxLength="80" autoComplete="off" onChange={(e) => set({ name: e.target.value })} /></label>
        <label>Téléphone (facultatif)<input type="tel" value={f.phone} autoComplete="off" placeholder="6XX XX XX XX" onChange={(e) => set({ phone: e.target.value })} /></label>
        <div className="chips" role="group" aria-label="Présence"><button type="button" aria-pressed={f.attending} onClick={() => set({ attending: true, guests: Math.max(1, f.guests) })}>Vient</button><button type="button" aria-pressed={!f.attending} onClick={() => set({ attending: false })}>Ne vient pas</button></div>
        {f.attending && <>
          <div className="stepper"><span>Nombre de personnes</span><button type="button" aria-label="Une personne de moins" disabled={f.guests < 2} onClick={() => set({ guests: f.guests - 1 })}><Minus size={18} /></button><output>{f.guests}</output><button type="button" aria-label="Une personne de plus" disabled={f.guests > 19} onClick={() => set({ guests: f.guests + 1 })}><Plus size={18} /></button></div></>}
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn gold wide" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
        {!isNew && <p className="meta">{guest.source === 'site' ? 'Réponse envoyée par l’invité' : 'Ajouté par vous'}, {date.format(new Date(guest.updated_at))}</p>}
        {!!past?.length && <details><summary>{plural(past.length, 'réponse précédente', 'réponses précédentes')}</summary><ul>{past.map((h, i) => <li key={i}><b>{date.format(new Date(h.replaced_at))}</b>{h.answer.attending ? plural(h.answer.guests, 'personne') : 'Ne venait pas'}{h.answer.message && <q>{h.answer.message}</q>}</li>)}</ul></details>}
        {!isNew && (sure ? <div className="sure"><p>Supprimer {guest.name} pour toujours ?</p><button type="button" className="btn dark small" disabled={busy} onClick={() => run(() => call('DELETE', `couple/guests/${guest.id}`))}>Oui, supprimer</button><button type="button" className="btn plain small" onClick={() => setSure(false)}>Garder</button></div>
          : <button type="button" className="erase" onClick={() => setSure(true)}><Trash2 size={17} />Supprimer cet invité</button>)}
      </form>
    </dialog>
  );
}

// The couple's yes or no to a request. Each choice is confirmed before it goes.
function Decision({ guest: g, seen, busy, act }) {
  const [ask, setAsk] = useState(null), buttons = useRef({});
  const keep = () => { buttons.current[ask]?.focus(); setAsk(null); };
  const choice = (id, status, label, I) => <button type="button" ref={(el) => { buttons.current[id] = el; }} className={'choice ' + id} aria-pressed={g.status === status} disabled={busy} onClick={() => setAsk(g.status === status ? null : id)}><I size={18} />{label}</button>;
  return (
    <section className="decide" aria-label="Décision">
      <p className="decide-state"><span className={'badge ' + g.status}>{states[g.status]}</span>{plural(g.guests, 'personne')}</p>
      <div className="choices">{choice('accept', 'accepted', 'Accepter', Check)}{choice('decline', 'declined', 'Refuser', X)}</div>
      {ask && <div className="sure" role="group" aria-labelledby="d-ask">
        <p id="d-ask">{ask === 'accept' ? 'Accepter' : 'Refuser'} {g.name} ? {!g.phone ? 'Sans numéro, aucun message ne peut être envoyé.' : ask === 'accept' ? 'Son invitation partira sur WhatsApp.' : 'Un message poli partira sur WhatsApp.'}</p>
        <button type="button" className="btn dark small" disabled={busy} onClick={() => act(ask, ask === 'decline' ? { notify: true, seen } : { seen })}>{busy ? 'Un instant…' : ask === 'accept' ? 'Oui, accepter' : 'Oui, refuser'}</button>
        {ask === 'decline' && g.phone && <button type="button" className="btn plain small" disabled={busy} onClick={() => act('decline', { notify: false, seen })}>Refuser sans message</button>}
        <button type="button" className="btn plain small" autoFocus key={ask} disabled={busy} onClick={keep}>Annuler</button></div>}
      {current(g) && <div className={'delivery ' + tone(g)}><p role="status">{delivery(g)}</p>
        {g.notice_state === 'sent' && <p className="hint-line">{handed}</p>}
        {g.notice_state === 'failed' && <button type="button" className="btn plain small" disabled={busy} onClick={() => act('resend')}><RefreshCw size={16} />Renvoyer</button>}</div>}
      {!current(g) && cancelled(g) && <p className="hint-line">{dropped}</p>}
      {!current(g) && g.notice_kind === 'accepted' && g.notice_state === 'sent' && <p className="hint-line">Une invitation a déjà été transmise à WhatsApp pour ce numéro.</p>}
      {!g.phone && !ask && <p className="hint-line">Pas de numéro : aucun message WhatsApp pour cet invité.</p>}
    </section>
  );
}

function Messages({ kind, setKind, words, messages, isNew, refresh }) {
  const [sure, setSure] = useState(null), [err, setErr] = useState('');
  const run = async (work) => { setErr(''); try { await work(); await refresh(); setSure(null); } catch (x) { setErr(why(x)); } };
  return (
    <>
      <div className="chips two-way" role="group" aria-label="Type de messages"><button aria-pressed={kind === 'private'} onClick={() => setKind('private')}>Mots privés ({words.length})</button><button aria-pressed={kind === 'book'} onClick={() => setKind('book')}>Livre d’or ({messages.length})</button></div>
      <p className="count-line">{kind === 'private' ? 'Écrits avec les réponses. Vous seuls pouvez les lire.' : 'Visibles par tous sur l’invitation, sauf ceux que vous masquez.'}</p>
      {err && <p className="err" role="alert">{err}</p>}
      {kind === 'private' && (words.length ? <ul className="notes">{words.map((g) => <li key={g.id}><p>{g.message}</p><footer><b>{g.name}{isNew(g.updated_at) && <em>Nouveau</em>}</b><small>{date.format(new Date(g.updated_at))}</small></footer>
        {g.phone && <div className="acts"><a target="_blank" rel="noreferrer" href={'https://wa.me/' + g.phone.slice(1)}><MessageCircle size={17} />Répondre sur WhatsApp</a></div>}</li>)}</ul> : <p className="empty">Aucun mot privé pour le moment.</p>)}
      {kind === 'book' && (messages.length ? <ul className="notes">{messages.map((m) => <li key={m.id} className={m.hidden ? 'masked' : ''}><p>{m.message}</p>
        <footer><b>{m.name}{isNew(m.created_at) && <em>Nouveau</em>}</b><small>{date.format(new Date(m.created_at))}{m.hidden && ', masqué'}</small></footer>
        {!!Object.keys(m.reactions).length && <p className="hearts">{Object.entries(m.reactions).map(([e, n]) => <span key={e}>{e} {n}</span>)}</p>}
        <div className="acts">{sure === m.id ? <><span>Supprimer pour toujours ?</span><button onClick={() => run(() => call('DELETE', `couple/messages/${m.id}`))}>Oui, supprimer</button><button onClick={() => setSure(null)}>Garder</button></>
          : <><button onClick={() => run(() => call('PATCH', `couple/messages/${m.id}`, { hidden: !m.hidden }))}>{m.hidden ? <Eye size={17} /> : <EyeOff size={17} />}{m.hidden ? 'Afficher' : 'Masquer'}</button><button onClick={() => setSure(m.id)}><Trash2 size={17} />Supprimer</button></>}</div></li>)}</ul> : <p className="empty">Le livre d’or est encore vide.</p>)}
    </>
  );
}

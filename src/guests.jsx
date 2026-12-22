import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Copy, Gift, HandHeart, Heart, Minus, Phone, Plus, Send, User, Wallet } from 'lucide-react';
import { wedding } from './content.js';
import { isDemo, load, post, save } from './api.js';
import { ease, photo, Rise, Title, useLang, useT } from './ui.jsx';

const blank = { name: '', tel: '', ans: '', on: ['civil', 'church', 'party'], count: 1, msg: '' };
export function Rsvp() {
  const all = useT(), t = all.rsvp, lang = useLang();
  const [f, setF] = useState(() => ({ ...blank, ...load('draft', {}) }));
  const [err, setErr] = useState({}), [state, setState] = useState(() => (load('rsvp', null) ? 'done' : 'ask'));
  const set = (o) => { setF((v) => { const n = { ...v, ...o }; save('draft', n); return n; }); setErr({}); };
  const digits = f.tel.replace(/\D/g, '').replace(/^237/, '');
  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.name.trim().length < 3) er.name = t.eName;
    if (!/^6\d{8}$/.test(digits)) er.tel = t.eTel;
    if (!f.ans) er.ans = t.eAns;
    if (f.ans === 'yes' && !f.on.length) er.on = t.eWhich;
    setErr(er);
    if (Object.keys(er).length) { document.getElementById({ name: 'r-name', tel: 'r-tel', ans: 'r-yes', on: 'r-civil' }[Object.keys(er)[0]])?.focus(); return; }
    setState('sending');
    try { await post('rsvp', { name: f.name.trim(), phone: '+237' + digits, attending: f.ans === 'yes', ceremonies: f.ans === 'yes' ? f.on : [], guests: f.ans === 'yes' ? f.count : 0, message: f.msg.trim(), lang }); setState('done'); }
    catch { setErr({ net: t.eNet }); setState('ask'); }
  };
  const E = ({ k }) => err[k] ? <span className="err" role="alert" id={'e-' + k}>{err[k]}</span> : null;
  return (
    <section id="rsvp" className="reply">
      <div className="reply-in">
        <header><Title>{t.title}</Title><p className="lead">{t.text}</p>{wedding.rsvpDeadline && <p className="tip">{t.before} {wedding.rsvpDeadline[lang]}</p>}</header>
        <Rise className="panel">
          <AnimatePresence mode="wait" initial={false}>
            {state === 'done' ? (
              <motion.div key="done" className="done" role="status" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <motion.span className="tick" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.1 }}>{f.ans === 'no' ? <Heart size={30} /> : <Check size={34} />}</motion.span>
                <p className="sign">{f.ans === 'no' ? t.okNo : t.okYes}, {f.name.trim().split(/\s+/)[0]}</p><p>{t.okText}</p>
                {f.ans === 'yes' && <ul>{f.on.map((c) => <li key={c}><Check size={16} />{all.cer[c]}</li>)}<li><User size={16} />{f.count}</li></ul>}
                {isDemo && <small>{t.demo}</small>}
                <button className="btn line" onClick={() => setState('ask')}>{t.edit}</button>
              </motion.div>
            ) : (
              <motion.form key="form" noValidate onSubmit={submit} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <div className="two">
                  <label htmlFor="r-name"><span><User size={15} />{t.name}</span><input id="r-name" autoComplete="name" placeholder={t.namePh} value={f.name} onChange={(e) => set({ name: e.target.value })} aria-invalid={!!err.name} aria-describedby="e-name" /><E k="name" /></label>
                  <label htmlFor="r-tel"><span><Phone size={15} />{t.tel}</span><div className="tel"><b>+237</b><input id="r-tel" type="tel" autoComplete="tel-national" placeholder="6XX XX XX XX" value={f.tel} onChange={(e) => set({ tel: e.target.value })} aria-invalid={!!err.tel} aria-describedby="e-tel" /></div><E k="tel" /></label>
                </div>
                <fieldset><legend>{t.will}</legend><div className="two">{[['yes', t.yes], ['no', t.no]].map(([v, l]) => <label key={v} className={'opt' + (f.ans === v ? ' on' : '')}><input type="radio" id={'r-' + v} name="ans" checked={f.ans === v} onChange={() => set({ ans: v })} />{l}<i /></label>)}</div><E k="ans" /></fieldset>
                <AnimatePresence initial={false}>{f.ans === 'yes' && (
                  <motion.div className="more" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.4, ease }}>
                    <fieldset><legend>{t.which}</legend><div className="picks">{wedding.ceremonies.map(({ id }) => <label key={id} className={'pick' + (f.on.includes(id) ? ' on' : '')}><input type="checkbox" id={'r-' + id} checked={f.on.includes(id)} onChange={() => set({ on: wedding.ceremonies.map((c) => c.id).filter((c) => (c === id ? !f.on.includes(c) : f.on.includes(c))) })} /><Check size={15} />{all.cer[id]}</label>)}</div><E k="on" /></fieldset>
                    <div className="count"><span>{t.count}</span><div><button type="button" aria-label={t.less} disabled={f.count < 2} onClick={() => set({ count: f.count - 1 })}><Minus size={17} /></button><output>{f.count}</output><button type="button" aria-label={t.more} disabled={f.count > 9} onClick={() => set({ count: f.count + 1 })}><Plus size={17} /></button></div></div>
                  </motion.div>)}</AnimatePresence>
                <label htmlFor="r-msg"><span>{t.msg}</span><textarea id="r-msg" rows="3" maxLength="600" placeholder={t.msgPh} value={f.msg} onChange={(e) => set({ msg: e.target.value })} /></label>
                <E k="net" />
                <button className="btn wide" disabled={state === 'sending'}>{state === 'sending' ? t.sending : t.send}</button>
              </motion.form>
            )}
          </AnimatePresence>
        </Rise>
        <Pass f={f} done={state === 'done'} />
      </div>
    </section>
  );
}

// The guest's own pass, written live while they fill in the form.
function Pass({ f, done }) {
  const all = useT(), t = all.ticket;
  const no = f.ans === 'no';
  return (
    <Rise className={'pass' + (no ? ' no' : '')} aria-hidden="true" from={{ opacity: 0, y: 60, rotate: 7 }}>
      <div className="pass-top"><img src={photo('kribi-smile')} alt="" /><p>Sidoine <em className="sign">&amp;</em> Jacques</p></div>
      <div className="pass-main"><small>{t.title}</small><p className="pass-name">{f.name.trim() || t.guest}</p>
        <div><b>{t.date}</b>{!no && <span>{f.count} {t.people[f.count > 1 ? 1 : 0]}</span>}</div>
        {!no && <ul>{wedding.ceremonies.map(({ id }) => <li key={id} className={f.on.includes(id) ? 'on' : ''}>{all.cer[id]}</li>)}</ul>}
        <AnimatePresence>{done && <motion.strong className="stamp" initial={{ scale: 2.6, opacity: 0, rotate: -30 }} animate={{ scale: 1, opacity: 1, rotate: -11 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 17, delay: 0.2 }}>{no ? t.sorry : t.stamp}</motion.strong>}</AnimatePresence>
      </div>
    </Rise>
  );
}

export function Gifts() {
  const t = useT().gift;
  const [done, setDone] = useState('');
  const doCopy = async (m) => { try { await navigator.clipboard.writeText(m.number); setDone(m.id); setTimeout(() => setDone(''), 2000); } catch { /* the number stays visible */ } };
  return (
    <section id="cadeaux" className="gifts">
      <div className="g-cards">
        {wedding.momo.map((m, i) => (
          <Rise key={m.id} className={'g-card ' + m.id} delay={i * 0.12} from={{ opacity: 0, y: 70, rotate: 0 }}><div><p>{t.pot}</p><b>{m.number || t.soon}</b><span>{m.name || 'Sidoine & Jacques'}<strong>{m.label}</strong></span>
            {m.number && <button className="btn small glass" onClick={() => doCopy(m)}>{done === m.id ? <Check size={15} /> : <Copy size={15} />}{done === m.id ? t.copied : t.copy}</button>}</div></Rise>))}
      </div>
      <div><Title>{t.title}</Title><p className="lead">{t.text}</p>
        <ul>{[[Wallet, t.pot, t.potText], [Gift, t.hand, t.handText], [HandHeart, t.here, t.hereText]].map(([I, h, p]) => <li key={h}><I size={24} /><div><h3>{h}</h3><p>{p}</p></div></li>)}</ul></div>
    </section>
  );
}

const faces = ['❤️', '😍', '🙏', '🎉', '👏'];
export function Book() {
  const t = useT().book;
  const [list, setList] = useState(() => load('words', []));
  const [name, setName] = useState(''), [msg, setMsg] = useState(''), [err, setErr] = useState(false);
  const keep = (l) => { setList(l); save('words', l); };
  const send = (e) => { e.preventDefault(); if (!name.trim() || !msg.trim()) { setErr(true); return; } keep([{ id: Date.now(), name: name.trim(), msg: msg.trim(), re: {} }, ...list]); post('words-out', { name: name.trim(), message: msg.trim() }).catch(() => {}); setName(''); setMsg(''); };
  const react = (id, f) => keep(list.map((w) => { if (w.id !== id) return w; const re = { ...w.re }; if (re[f]) delete re[f]; else re[f] = 1; return { ...w, re }; }));
  return (
    <section id="mots" className="book">
        <header className="center"><Title>{t.title}</Title><p className="lead">{t.text}</p></header>
          <form onSubmit={send} noValidate>
            <input id="b-name" aria-label={t.name} placeholder={t.name} value={name} onChange={(e) => { setName(e.target.value); setErr(false); }} />
            <textarea id="b-msg" aria-label={t.msg} placeholder={t.msg} rows="4" maxLength="600" value={msg} onChange={(e) => { setMsg(e.target.value); setErr(false); }} />
            <small className="tally">{msg.length}/600</small>{err && <span className="err" role="alert">{t.error}</span>}
            <button className="btn"><Send size={16} />{t.send}</button>
          </form>
        <ul className="words"><AnimatePresence initial={false}>
          {!list.length && <motion.li key="empty" className="note empty" exit={{ opacity: 0 }}><p>{t.empty}</p><footer className="sign">{t.emptyBy}</footer></motion.li>}
          {list.map((w) => <motion.li key={w.id} layout className={'note c' + (w.id % 3)} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5, ease }}><p>{w.msg}</p><footer className="sign">{w.name}</footer>
            <div className="faces">{faces.map((f) => <button key={f} aria-pressed={!!w.re[f]} aria-label={`${t.react} ${f}`} onClick={() => react(w.id, f)}>{f}{w.re[f] ? <b>1</b> : null}</button>)}</div></motion.li>)}
        </AnimatePresence></ul>
    </section>
  );
}


import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import { ArrowDown, ArrowUp, ArrowUpRight, CalendarPlus, Check, ChevronLeft, ChevronRight, Church, Clock, Copy, Expand, Gift, HandHeart, Heart, Landmark, MapPin, MessageCircle, Minus, Navigation, PartyPopper, Phone, Plus, Quote, Send, User, Wallet, X } from 'lucide-react';
import { wedding } from './content.js';
import { isDemo, load, post, save } from './api.js';
import { calendarLink, ease, Flower, glow, Lit, Over, photo, Ribbon, Rise, Seal, Star, Title, useLang, useNow, useT } from './ui.jsx';

const icons = { civil: Landmark, church: Church, party: PartyPopper };
const maps = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

export function Hero({ opened }) {
  const t = useT().hero, r = useT().ribbon;
  const ref = useRef(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const y = useTransform(p, [0, 1], [0, 110]), ghost = useTransform(p, [0, 1], [0, -160]), zoom = useTransform(p, [0, 1], [1.04, 1.16]);
  const show = (d, from = { opacity: 0, y: 40 }) => ({ initial: from, animate: opened ? { opacity: 1, y: 0, scale: 1 } : from, transition: { duration: 1.1, delay: 0.75 + d, ease } });
  return (
    <section className="hero" ref={ref}>
      <motion.p className="ghost" style={{ x: ghost }} aria-hidden="true">2K27</motion.p>
      <div className="wrap hero-in">
        <div className="hero-text">
          <motion.p className="over light" {...show(0)}><Star />{t.over}</motion.p>
          <motion.p className="script hero-script" {...show(0.1)}>{t.script}</motion.p>
          <h1 aria-label="Sidoine Vania et Jacques Romuald">
            <motion.span className="gold-text" {...show(0.2)}>Sidoine</motion.span>
            <motion.span className="gold-text" {...show(0.32)}><em>&amp;</em> Jacques</motion.span>
          </h1>
          <motion.div className="hero-date" {...show(0.45)}>
            <strong>16</strong><p><b>{t.month}</b>{t.day}, {t.line}</p>
          </motion.div>
          <motion.div className="row" {...show(0.55)}>
            <a className="btn gold" href="#rsvp">{t.cta}<span className="puck"><ArrowUpRight size={16} /></span></a>
            <a className="btn line" href="#programme">{t.alt}</a>
          </motion.div>
        </div>
        <motion.div className="hero-photo" style={{ y }}>
          <motion.div className="arch-line" {...show(0.5, { opacity: 0, scale: 0.94 })} aria-hidden="true" />
          <motion.div className="arch" initial={{ clipPath: 'inset(100% 0 0 0 round 999px 999px 0 0)' }} animate={opened ? { clipPath: 'inset(0% 0 0 0 round 999px 999px 0 0)' } : {}} transition={{ duration: 1.5, delay: 0.7, ease }}>
            <motion.img style={{ scale: zoom }} src={photo('hero')} srcSet={`${photo('hero-640')} 640w, ${photo('hero')} 1080w`} sizes="(max-width: 900px) 88vw, 500px" fetchPriority="high" alt="Sidoine Vania et Jacques Romuald enlacés sur la plage de Kribi" />
          </motion.div>
          <motion.div className="seal-in" {...show(0.9, { opacity: 0, scale: 0.4 })}><Seal /></motion.div>
          <motion.div className="flowers" {...show(0.8, { opacity: 0, scale: 0.7 })}><Flower className="f1" /><Flower className="f2" /></motion.div>
        </motion.div>
      </div>
      <a className="scroll-cue" href="#invitation">{t.scroll}<ArrowDown size={16} /></a>
      <div className="ribbons"><i className="under" aria-hidden="true" /><Ribbon items={r} className="goldy" /></div>
    </section>
  );
}

export function Invitation() {
  const t = useT().invite;
  const ref = useRef(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const tilt = useTransform(p, [0, 0.5, 1], [5, -1.5, -5]), tilt2 = useTransform(p, [0, 0.5, 1], [-3, 5, 9]);
  return (
    <section id="invitation" className="white" ref={ref}>
      <div className="wrap split">
        <div>
          <Over>{t.over}</Over>
          <Rise as="p" className="small-caps">{t.with}</Rise>
          <div className="names">
            <Rise as="span" className="tag-name">Sidoine Vania</Rise><Rise as="span" className="script amp" delay={0.1}>&amp;</Rise><Rise as="span" className="tag-name" delay={0.2}>Jacques Romuald</Rise>
          </div>
          <Lit text={t.text} className="lit" />
          <div className="flourish" aria-hidden="true"><i /><Star /><i /></div>
          <Rise as="p" className="quote">{t.quote}</Rise>
        </div>
        <div className="polaroid">
          <motion.div className="back-card" style={{ rotate: tilt2 }} aria-hidden="true" />
          <motion.figure style={{ rotate: tilt }}><img loading="lazy" src={photo('river-smile')} alt="Jacques Romuald enlace Sidoine Vania au bord de l’eau" />
            <figcaption><small>{t.cap}</small><span className="script">Sidoine &amp; Jacques</span></figcaption></motion.figure>
        </div>
      </div>
    </section>
  );
}

function Digit({ value, label, max }) {
  const s = String(value).padStart(2, '0');
  return (
    <div className="digit">
      <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56" /><circle className="arc" cx="60" cy="60" r="56" pathLength="100" strokeDasharray={`${Math.min(100, (value / max) * 100)} 100`} /></svg>
      <div><AnimatePresence mode="popLayout" initial={false}><motion.b key={s} initial={{ y: 22, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -22, opacity: 0 }} transition={{ duration: 0.35 }}>{s}</motion.b></AnimatePresence><span>{label}</span></div>
    </div>
  );
}

export function Countdown() {
  const t = useT().count;
  const left = Math.max(0, new Date(wedding.date) - useNow());
  const d = Math.floor(left / 864e5), h = Math.floor(left / 36e5) % 24, m = Math.floor(left / 6e4) % 60, s = Math.floor(left / 1e3) % 60;
  return (
    <section className="deep" aria-label={t.over}>
      <div className="wrap split even">
        <div>
          <Over light>{t.over}</Over><Title className="cream">{t.title}</Title>
          {left ? <div className="digits" role="timer"><Digit value={d} label={t.days} max={60} /><Digit value={h} label={t.hours} max={24} /><Digit value={m} label={t.minutes} max={60} /><Digit value={s} label={t.seconds} max={60} /></div> : <p className="script today">{t.today}</p>}
          <a className="btn line" href={calendarLink('Sidoine & Jacques')} target="_blank" rel="noreferrer"><CalendarPlus size={17} />{t.add}</a>
        </div>
        <Rise className="calendar">
          <header><span className="script">{t.cal}</span><b>{t.month}</b></header>
          <div className="cal-grid">
            {t.week.map((w) => <small key={w}>{w}</small>)}
            {Array.from({ length: 4 }, (_, i) => <span key={'e' + i} />)}
            {Array.from({ length: 31 }, (_, i) => i + 1 === 16 ? <strong key={i}><Heart className="cal-heart" aria-hidden="true" /><span>16</span></strong> : <span key={i}>{i + 1}</span>)}
          </div>
          <footer>Sidoine &amp; Jacques</footer>
        </Rise>
      </div>
    </section>
  );
}

export function Programme() {
  const all = useT(), t = all.prog;
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.62', 'end 0.62'] });
  const line = useSpring(scrollYProgress, { stiffness: 120, damping: 28 });
  return (
    <section id="programme" className="white">
      <div className="wrap prog">
        <div className="sticky"><Over>{t.over}</Over><Title>{t.title}</Title><p className="lead">{t.text}</p></div>
        <ol className="steps" ref={ref}>
          <motion.i className="line" style={{ scaleY: line }} aria-hidden="true" />
          {wedding.ceremonies.map((c, i) => {
            const I = icons[c.id];
            return (
              <li key={c.id}><span className="node"><I size={18} /></span>
                <Rise as="article" className="card hover" onPointerMove={glow}>
                  <div className="card-top">
                    <div>{c.place && <span className="chip">{all.cer[c.id]}</span>}<h3>{c.place || all.cer[c.id]}</h3><p className="where"><MapPin size={16} />{c.area || t.tbcPlace}</p></div>
                    <div className="when"><small>{t.day}</small><b>{t.date}</b><span><Clock size={16} />{c.time || t.tbcTime}</span></div>
                  </div>
                  <div className="card-act">
                    <a className="btn dark small" href={c.map ? maps(c.map) : '#lieux'} {...(c.map ? { target: '_blank', rel: 'noreferrer' } : {})}><Navigation size={15} />{t.route}</a>
                    <a className="btn plain small" href={calendarLink(`${all.cer[c.id]}, Sidoine & Jacques`)} target="_blank" rel="noreferrer"><CalendarPlus size={15} />{t.agenda}</a>
                  </div>
                </Rise></li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

function MapArt() {
  return (
    <svg className="map-art" viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="800" height="500" fill="#e9eeea" /><path d="M0 330C120 300 190 380 300 372S470 300 560 340 720 430 800 400V500H0Z" fill="#c4dfe4" />
      <path d="M40 40h170l40 90-90 70L30 170ZM560 30l190 10 20 130-150 40-90-80ZM330 220l120-20 60 80-90 50-100-30Z" fill="#cfe3d5" />
      <g fill="none" stroke="#fff" strokeWidth="13"><path d="M-10 250C150 230 230 270 380 180S620 90 820 110" /><path d="M300-10C320 90 380 170 420 230S560 330 610 330" strokeWidth="9" /><path d="M120-10 160 240 90 330M520 130 540 250M640 100l30 220M-10 110 330 90M230 260 250 370" strokeWidth="6" /></g>
      <path d="M-10 250C150 230 230 270 380 180S620 90 820 110" fill="none" stroke="#e2bc55" strokeWidth="4" />
    </svg>
  );
}

export function Places() {
  const all = useT(), t = all.places;
  const [on, set] = useState(0);
  const c = wedding.ceremonies[on];
  return (
    <section id="lieux" className="grey">
      <div className="wrap">
        <Over>{t.over}</Over>
        <div className="title-row"><Title>{t.title}</Title><span className="script side">{t.script}</span></div>
        <div className="places">
          <div className="tabs" role="tablist" aria-label={t.over}>
            {wedding.ceremonies.map((v, i) => { const I = icons[v.id]; return (
              <button key={v.id} id={'tab-' + v.id} role="tab" aria-selected={i === on} aria-controls="map-panel" onClick={() => set(i)}>
                {i === on && <motion.i layoutId="tab" transition={{ duration: 0.5, ease }} />}<span><I size={18} /><b>{all.cer[v.id]}</b><small>{v.place || all.prog.tbcPlace}</small></span></button>); })}
          </div>
          <Rise className="map" id="map-panel" role="tabpanel" aria-labelledby={'tab-' + c.id}>
            {c.map ? <iframe title={c.place} loading="lazy" src={`https://www.google.com/maps?q=${encodeURIComponent(c.map)}&output=embed`} /> : <>
              <MapArt />
              <motion.div key={c.id} className="pin" initial={{ y: -46, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 17 }}><MapPin size={30} /></motion.div>
              <div className="map-note"><b>{all.cer[c.id]}</b><p>{t.soon}</p></div></>}
            {c.map && <a className="btn dark small map-btn" href={maps(c.map)} target="_blank" rel="noreferrer"><MapPin size={15} />{t.open}<ArrowUpRight size={15} /></a>}
          </Rise>
        </div>
      </div>
    </section>
  );
}

const swatches = ['#14614b', '#d9a21b', '#df5a35'];
export function Dress() {
  const t = useT().dress;
  return (
    <section id="tenue" className="night">
      <div className="wrap split even">
        <div>
          <Over light>{t.over}</Over><Title gold>{t.title}</Title><p className="lead light">{t.text}</p>
          <ul className="swatches">{swatches.map((c, i) => <Rise as="li" key={c} delay={i * 0.12}><i style={{ '--c': c }} />{t.colors[i]}</Rise>)}</ul>
          <Rise as="p" className="tip"><Star />{t.tip}</Rise>
        </div>
        <Rise className="dress-photo"><img loading="lazy" src={photo('kribi-smile')} alt="Sa robe corail et sa chemise à fleurs, sur le sable de Kribi" /><span className="script">Sidoine &amp; Jacques</span><span className="dots" aria-hidden="true">{swatches.map((c) => <i key={c} style={{ background: c }} />)}</span><Flower className="f3" /></Rise>
      </div>
    </section>
  );
}

export function Gallery() {
  const t = useT().gal, lang = useLang();
  const still = useReducedMotion();
  const box = useRef(null), rail = useRef(null);
  const [far, setFar] = useState(0), [pin, setPin] = useState(false), [open, setOpen] = useState(null);
  useEffect(() => {
    const f = () => { const p = innerWidth > 900 && innerHeight > 560 && !still; setPin(p); setFar(p ? Math.max(0, rail.current.scrollWidth - innerWidth) : 0); };
    f(); const o = new ResizeObserver(f); o.observe(rail.current); addEventListener('resize', f);
    return () => { o.disconnect(); removeEventListener('resize', f); };
  }, [still]);
  const { scrollYProgress } = useScroll({ target: box, offset: ['start start', 'end end'] });
  const smooth = useSpring(scrollYProgress, { stiffness: 140, damping: 32, mass: 0.4 });
  const x = useTransform(smooth, (v) => -v * far);
  return (
    <section id="galerie" className="white gal-sec">
      <div ref={box} className={pin ? 'gal pinned' : 'gal'} style={pin ? { height: `calc(100vh + ${far}px)` } : undefined}>
        <div className="gal-view">
          <div className="wrap title-row"><div><Over>{t.over}</Over><Title>{t.title}</Title></div><div className="hint">{t.hint}<span><motion.i style={{ scaleX: pin ? smooth : 0 }} /></span></div></div>
          <motion.div ref={rail} className="rail" style={pin ? { x } : undefined}>
            {wedding.gallery.map((g, i) => (
              <button key={g.src} className="shot" onClick={() => setOpen(i)} aria-label={`${t.zoom} : ${g[lang]}`}>
                <img src={photo(g.src)} style={{ objectPosition: g.pos }} alt="" /><span className="shot-cap">{g[lang]}<i><Expand size={17} /></i></span></button>
            ))}
            <div className="shot last"><p className="mono">S&amp;J</p><b>16.01.2027</b><p>{t.end}</p><Flower className="f4" /></div>
          </motion.div>
        </div>
      </div>
      <AnimatePresence>{open !== null && <Lightbox index={open} onMove={setOpen} onClose={() => setOpen(null)} />}</AnimatePresence>
    </section>
  );
}

function Lightbox({ index, onMove, onClose }) {
  const t = useT().gal, lang = useLang();
  const n = wedding.gallery.length, g = wedding.gallery[index];
  const go = (d) => onMove((index + d + n) % n);
  const box = useRef(null), start = useRef(0);
  useEffect(() => {
    const back = document.activeElement;
    box.current.querySelector('button').focus();
    document.documentElement.classList.add('lock');
    return () => { document.documentElement.classList.remove('lock'); back?.focus({ preventScroll: true }); };
  }, []);
  const key = (e) => {
    if (e.key === 'Escape') onClose();
    if (e.key === 'ArrowRight') go(1);
    if (e.key === 'ArrowLeft') go(-1);
    if (e.key === 'Tab') { const b = [...box.current.querySelectorAll('button')], i = b.indexOf(document.activeElement); e.preventDefault(); b[(i + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus(); }
  };
  return (
    <motion.div ref={box} className="light-box" role="dialog" aria-modal="true" aria-label={g[lang]} onKeyDown={key} onClick={(e) => e.target === e.currentTarget && onClose()} onPointerDown={(e) => { start.current = e.clientX; }} onPointerUp={(e) => { const d = e.clientX - start.current; if (Math.abs(d) > 60) go(d < 0 ? 1 : -1); }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
      <button className="round close" onClick={onClose} aria-label={t.close}><X size={20} /></button>
      <button className="round prev" onClick={() => go(-1)} aria-label={t.prev}><ChevronLeft size={22} /></button>
      <motion.figure key={index} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, ease }}><img draggable="false" src={photo(g.src)} alt={g[lang]} /><figcaption>{g[lang]}<span>{index + 1} / {n}</span></figcaption></motion.figure>
      <button className="round next" onClick={() => go(1)} aria-label={t.next}><ChevronRight size={22} /></button>
    </motion.div>
  );
}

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
    <section id="rsvp" className="deep">
      <div className="wrap split form-split">
        <div><Over light>{t.over}</Over><Title gold>{t.title}</Title><p className="lead light">{t.text}</p>{wedding.rsvpDeadline && <p className="tip"><Star />{t.before} {wedding.rsvpDeadline[lang]}</p>}
          <div className="rsvp-flowers" aria-hidden="true"><Flower /><Flower /><Flower /></div></div>
        <Rise className="panel">
          <AnimatePresence mode="wait" initial={false}>
            {state === 'done' ? (
              <motion.div key="done" className="done" role="status" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <motion.span className="tick" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.1 }}>{f.ans === 'no' ? <Heart size={30} /> : <Check size={34} />}</motion.span>
                <p className="script">{f.ans === 'no' ? t.okNo : t.okYes}, {f.name.trim().split(/\s+/)[0]}</p><p>{t.okText}</p>
                {f.ans === 'yes' && <ul>{f.on.map((c) => <li key={c}><Check size={16} />{all.cer[c]}</li>)}<li><User size={16} />{f.count}</li></ul>}
                {isDemo && <small>{t.demo}</small>}
                <button className="btn plain" onClick={() => setState('ask')}>{t.edit}</button>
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
                <button className="btn gold wide" disabled={state === 'sending'}>{state === 'sending' ? t.sending : t.send}</button>
              </motion.form>
            )}
          </AnimatePresence>
        </Rise>
      </div>
    </section>
  );
}

export function Gifts() {
  const t = useT().gift;
  const [done, setDone] = useState('');
  const doCopy = async (m) => { try { await navigator.clipboard.writeText(m.number); setDone(m.id); setTimeout(() => setDone(''), 2000); } catch { /* number stays visible */ } };
  return (
    <section id="cadeaux" className="grey">
      <div className="wrap">
        <Over>{t.over}</Over><div className="title-row"><Title>{t.title}</Title><p className="lead">{t.text}</p></div>
        <div className="gifts">
          <Rise className="gift main" onPointerMove={glow}><span className="medal"><Wallet size={24} /></span><h3>{t.pot}</h3><p>{t.potText}</p>
            <ul>{wedding.momo.map((m) => <li key={m.id}><span>{m.label}<b>{m.number || t.soon}</b></span>{m.number && <button className="btn gold small" onClick={() => doCopy(m)}>{done === m.id ? <Check size={15} /> : <Copy size={15} />}{done === m.id ? t.copied : t.copy}</button>}</li>)}</ul></Rise>
          {[[Gift, t.hand, t.handText, 'coconut', '50% 65%'], [HandHeart, t.here, t.hereText, 'heart-mono', '45% 42%']].map(([I, h, p, img, pos], i) => (
            <Rise key={h} className="gift" delay={0.1 + i * 0.1}><img loading="lazy" src={photo(img)} style={{ objectPosition: pos }} alt="" /><div><span className="medal"><I size={22} /></span><h3>{h}</h3><p>{p}</p></div></Rise>))}
        </div>
      </div>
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
    <section id="mots" className="white">
      <div className="wrap book">
        <div><Over>{t.over}</Over><Title>{t.title}</Title><p className="lead">{t.text}</p>
          <form className="card" onSubmit={send} noValidate>
            <input id="b-name" aria-label={t.name} placeholder={t.name} value={name} onChange={(e) => { setName(e.target.value); setErr(false); }} />
            <textarea id="b-msg" aria-label={t.msg} placeholder={t.msg} rows="4" maxLength="600" value={msg} onChange={(e) => { setMsg(e.target.value); setErr(false); }} />
            <small className="tally">{msg.length}/600</small>{err && <span className="err" role="alert">{t.error}</span>}
            <button className="btn gold wide"><Send size={16} />{t.send}</button>
          </form></div>
        <ul className="words"><AnimatePresence initial={false}>
          {!list.length && <motion.li key="empty" layout className="word" exit={{ opacity: 0 }}><Quote size={26} /><p>{t.empty}</p><footer><b>{t.emptyBy}</b></footer></motion.li>}
          {list.map((w, i) => <motion.li key={w.id} layout className={'word' + (i % 3 === 1 ? ' pale' : '')} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5, ease }}><Quote size={26} /><p>{w.msg}</p><footer><b>{w.name}</b></footer>
            <div className="faces">{faces.map((f) => <button key={f} aria-pressed={!!w.re[f]} aria-label={`${t.react} ${f}`} onClick={() => react(w.id, f)}>{f}{w.re[f] ? <b>1</b> : null}</button>)}</div></motion.li>)}
        </AnimatePresence></ul>
      </div>
    </section>
  );
}

export function Faq() {
  const t = useT().faq;
  const [on, set] = useState(0);
  return (
    <section id="faq" className="grey">
      <div className="wrap prog">
        <div className="sticky"><Over>{t.over}</Over><Title>{t.title}</Title></div>
        <div className="faq">{t.items.map(([q, a], i) => (
          <div key={i} className={on === i ? 'on' : ''}><h3><button aria-expanded={on === i} aria-controls={'a' + i} onClick={() => set(on === i ? -1 : i)}>{q}<i><Plus size={18} /></i></button></h3>
            <AnimatePresence initial={false}>{on === i && <motion.div id={'a' + i} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.4, ease }}><p>{a}</p></motion.div>}</AnimatePresence></div>))}</div>
      </div>
    </section>
  );
}

export function Footer() {
  const all = useT(), t = all.foot;
  return (
    <footer className="foot">
      <Ribbon items={all.ribbon} className="flat" />
      <div className="wrap">
        <div className="foot-top"><div><Over light>{t.over}</Over><p className="mono big">S<em>&amp;</em>J</p><p>{t.text}</p></div>
          {!!wedding.contacts.length && <div className="contacts">{wedding.contacts.map((c) => <div key={c.phone}><a href={'tel:+237' + c.phone}><Phone size={17} /><span>{c.name}<b>{c.phone}</b></span></a><a aria-label={'WhatsApp ' + c.name} href={'https://wa.me/237' + c.phone} target="_blank" rel="noreferrer"><MessageCircle size={19} /></a></div>)}</div>}</div>
        <p className="outline" aria-hidden="true">S&amp;J 2K27</p>
        <div className="foot-end"><span>Sidoine Vania &amp; Jacques Romuald, 16.01.2027</span><span>{t.photos}</span><a className="btn line small" href="#top"><ArrowUp size={15} />{t.top}</a></div>
      </div>
    </footer>
  );
}

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Menu, Music, X } from 'lucide-react';
import { ease, useT } from './ui.jsx';

export function Cover({ onOpen }) {
  const t = useT().cover;
  const still = useReducedMotion();
  const btn = useRef(null);
  useEffect(() => { btn.current?.focus({ preventScroll: true }); }, []);
  const side = (dir) => ({ exit: { x: still ? 0 : `${dir * 101}%`, opacity: still ? 0 : 1, transition: { duration: still ? 0.2 : 1.25, delay: still ? 0 : 0.35, ease: [0.76, 0, 0.24, 1] } } });
  const inner = (k) => ({ initial: still ? false : { opacity: 0, y: 22 }, animate: { opacity: 1, y: 0, transition: { delay: 0.15 + k * 0.13, duration: 0.9, ease } } });
  return (
    <motion.div className="cover" role="dialog" aria-modal="true" aria-label="Sidoine Vania & Jacques Romuald" initial="initial" animate="animate" exit="exit">
      <motion.div className="door left" variants={side(-1)} />
      <motion.div className="door right" variants={side(1)} />
      <motion.div className="cover-in" variants={{ exit: { opacity: 0, scale: still ? 1 : 1.06, transition: { duration: 0.4 } } }}>
        <motion.p className="cover-over" variants={inner(0)}>{t.over}</motion.p>
        <motion.p className="mono big" variants={inner(1)}>S<em>&amp;</em>J</motion.p>
        <motion.p className="cover-names" variants={inner(2)}>Sidoine Vania &amp; Jacques Romuald</motion.p>
        <motion.span className="hair" variants={inner(3)} />
        <motion.p className="cover-date" variants={inner(3)}>{t.date}</motion.p>
        <motion.div variants={inner(4)}><button ref={btn} className="btn gold large" onClick={onOpen}>{t.open}<span className="puck"><Music size={17} /></span></button></motion.div>
        <motion.p className="cover-note" variants={inner(5)}>{t.sound}</motion.p>
      </motion.div>
    </motion.div>
  );
}

const ids = ['invitation', 'programme', 'lieux', 'tenue', 'galerie', 'cadeaux', 'mots', 'faq'];

export function Nav({ onLang }) {
  const t = useT();
  const [solid, setSolid] = useState(false);
  const [here, setHere] = useState('');
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const f = () => {
      setSolid(window.scrollY > 60);
      let cur = '';
      for (const s of document.querySelectorAll('main section[id]')) if (s.getBoundingClientRect().top < window.innerHeight * 0.42) cur = s.id;
      setHere(cur);
    };
    f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f);
  }, []);
  useEffect(() => {
    if (!open) return;
    document.documentElement.classList.add('lock');
    const k = (e) => e.key === 'Escape' && setOpen(false);
    addEventListener('keydown', k);
    return () => { document.documentElement.classList.remove('lock'); removeEventListener('keydown', k); };
  }, [open]);
  const lang = <button className="lang" onClick={onLang} aria-label={t.other}>{t.otherShort}</button>;
  return (
    <header className={'nav' + (solid ? ' solid' : '')}>
      <a className="mono" href="#top" aria-label="Sidoine & Jacques">S&amp;J</a>
      <nav aria-label="Sections">{ids.map((i) => <a key={i} href={'#' + i} aria-current={here === i ? 'true' : undefined}>{here === i && <motion.i layoutId="pill" transition={{ duration: 0.5, ease }} />}<span>{t.nav[i]}</span></a>)}</nav>
      <div className="nav-end">{lang}<a className="btn gold small" href="#rsvp">{t.confirm}</a>
        <button className="burger" aria-label={open ? t.closeMenu : t.menu} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X size={20} /> : <Menu size={20} />}</button></div>
      <AnimatePresence>{open && (
        <motion.div className="sheet" initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.3 }}>
          {ids.map((i, k) => <motion.a key={i} href={'#' + i} onClick={() => setOpen(false)} initial={{ opacity: 0, x: -18 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 + k * 0.04 }}>{t.nav[i]}</motion.a>)}
        </motion.div>)}</AnimatePresence>
    </header>
  );
}

export function MusicButton({ playing, onToggle }) {
  const t = useT().music;
  return <button className={'music' + (playing ? ' on' : '')} onClick={onToggle} aria-label={playing ? t.off : t.on}><span aria-hidden="true"><i /><i /><i /><i /></span></button>;
}

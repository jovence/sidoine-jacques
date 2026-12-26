import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Gift, HelpCircle, Images, Mail, Music, PenLine, Shirt, Sun, Ticket } from 'lucide-react';
import { ease, Flower, Pagne, useT } from './ui.jsx';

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
      <motion.div variants={{ exit: { opacity: 0 } }}><Flower className="corner" /><Flower className="corner two" /><Pagne /></motion.div>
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

const items = [['invitation', Mail], ['programme', Sun], ['tenue', Shirt], ['galerie', Images], ['rsvp', Ticket], ['cadeaux', Gift], ['mots', PenLine], ['faq', HelpCircle]];

export function TopBar({ onLang }) {
  const t = useT();
  return <header className="top"><a className="mono" href="#top" aria-label="Sidoine & Jacques">S&amp;J</a><button className="lang" onClick={onLang} aria-label={t.other}>{t.otherShort}</button></header>;
}

// Navigation sits under the thumb, like an app.
export function Dock({ playing, onMusic }) {
  const all = useT(), t = all.nav;
  const [here, setHere] = useState('');
  useEffect(() => {
    const f = () => { let c = ''; for (const s of document.querySelectorAll('main section[id]')) if (s.getBoundingClientRect().top < innerHeight * 0.5) c = s.id; setHere(c === 'lieux' ? 'programme' : c); };
    f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f);
  }, []);
  return (
    <nav className="dock" aria-label="Menu">
      {items.map(([id, I]) => (
        <a key={id} href={'#' + id} aria-label={t[id]} aria-current={here === id ? 'true' : undefined}>
          {here === id && <motion.i layoutId="dock" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}<I size={20} /><span>{t[id]}</span></a>))}
      {onMusic && <button className={'music' + (playing ? ' on' : '')} onClick={onMusic} aria-label={playing ? all.music.off : all.music.on}><b aria-hidden="true"><i /><i /><i /><i /><i /></b></button>}
    </nav>
  );
}

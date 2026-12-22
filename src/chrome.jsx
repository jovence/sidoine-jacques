import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Gift, HelpCircle, Images, Mail, PenLine, Shirt, Sun, Ticket } from 'lucide-react';
import { ease, useT, Waves } from './ui.jsx';

// The whole sun is the button. Touching it opens a circle of light onto the page.
export function Cover({ onOpen }) {
  const t = useT().cover;
  const still = useReducedMotion();
  const btn = useRef(null);
  useEffect(() => { btn.current?.focus({ preventScroll: true }); }, []);
  const up = (k) => ({ initial: still ? false : { opacity: 0, y: 26 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.2 + k * 0.14, duration: 1, ease } });
  return (
    <motion.div className="cover" role="dialog" aria-modal="true" aria-label="Sidoine Vania & Jacques Romuald" initial={{ '--hole': '0vmax' }} exit={still ? { opacity: 0 } : { '--hole': '130vmax' }} transition={{ duration: still ? 0.25 : 1.6, ease: [0.7, 0, 0.2, 1] }}>
      <div className="cover-text">
        <motion.p {...up(0)}>{t.over}</motion.p>
        <motion.p className="cover-names" {...up(1)}><span>Sidoine</span><em className="sign">&amp;</em><span>Jacques</span></motion.p>
      </div>
      <motion.button ref={btn} className="sun" aria-label={t.label} onClick={onOpen} initial={still ? false : { y: '60%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.8, delay: 0.35, ease }}><span>{t.open}</span></motion.button>
      <Waves colors={['#164a6b', '#0f3555', '#0a2440']} />
      <motion.p className="cover-note" {...up(5)}>{t.sound}</motion.p>
    </motion.div>
  );
}

const items = [['invitation', Mail], ['programme', Sun], ['tenue', Shirt], ['galerie', Images], ['rsvp', Ticket], ['cadeaux', Gift], ['mots', PenLine], ['faq', HelpCircle]];

export function TopBar({ onLang }) {
  const t = useT();
  return <header className="top"><a className="sign" href="#top" aria-label="Sidoine & Jacques">S&amp;J</a><button className="lang" onClick={onLang} aria-label={t.other}>{t.otherShort}</button></header>;
}

// Navigation sits under the thumb, like an app.
export function Dock({ playing, onMusic }) {
  const all = useT(), t = all.nav;
  const [here, setHere] = useState('');
  useEffect(() => {
    const f = () => { let c = ''; for (const s of document.querySelectorAll('main section[id]')) if (s.getBoundingClientRect().top < innerHeight * 0.5) c = s.id; setHere(c); };
    f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f);
  }, []);
  return (
    <nav className="dock" aria-label="Menu">
      {items.map(([id, I]) => (
        <a key={id} href={'#' + id} aria-label={t[id]} aria-current={here === id ? 'true' : undefined}>
          {here === id && <motion.i layoutId="dock" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}<I size={20} /><span>{t[id]}</span></a>))}
      {onMusic && <button className={'music' + (playing ? ' on' : '')} onClick={onMusic} aria-label={playing ? all.music.off : all.music.on}><b aria-hidden="true"><i /><i /><i /><i /></b></button>}
    </nav>
  );
}

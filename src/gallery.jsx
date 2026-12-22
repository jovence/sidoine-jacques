import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { wedding } from './content.js';
import { ease, photo, Rise, Title, useLang, useT } from './ui.jsx';

const all = wedding.gallery;

function Column({ list, y, onOpen }) {
  const t = useT().gal, lang = useLang();
  return (
    <motion.div className="col" style={{ y }}>
      {list.map(([g, i]) => <Rise key={g.src} as="button" className="shot" style={{ aspectRatio: `1 / ${g.tall}` }} onClick={() => onOpen(i)} aria-label={`${t.zoom} : ${g[lang]}`}><img loading="lazy" src={photo(g.src)} alt="" /><span>{g[lang]}</span></Rise>)}
    </motion.div>
  );
}

export function Gallery() {
  const t = useT().gal;
  const still = useReducedMotion();
  const ref = useRef(null);
  const [n, setN] = useState(() => (innerWidth > 820 ? 3 : 2)), [open, setOpen] = useState(null);
  useEffect(() => { const f = () => setN(innerWidth > 820 ? 3 : 2); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const p = useSpring(scrollYProgress, { stiffness: 90, damping: 26 });
  const k = still ? 0 : n === 3 ? 1 : 0.4;
  const a = useTransform(p, [0, 1], [70 * k, -70 * k]), b = useTransform(p, [0, 1], [-60 * k, 90 * k]);
  // Each photo joins the shortest column, so all columns end together.
  const cols = Array.from({ length: n }, () => []), size = Array(n).fill(0);
  all.forEach((g, i) => { const c = size.indexOf(Math.min(...size)); cols[c].push([g, i]); size[c] += g.tall; });
  return (
    <section id="galerie" className="gallery">
      <header className="center"><Title>{t.title}</Title><p className="lead">{t.text}</p></header>
      <div className="cols" ref={ref}>{cols.map((l, i) => <Column key={i} list={l} y={i % 2 ? b : a} onOpen={setOpen} />)}</div>
      <AnimatePresence>{open !== null && <Lightbox index={open} onMove={setOpen} onClose={() => setOpen(null)} />}</AnimatePresence>
    </section>
  );
}

function Lightbox({ index, onMove, onClose }) {
  const t = useT().gal, lang = useLang();
  const g = all[index];
  const go = (d) => onMove((index + d + all.length) % all.length);
  const box = useRef(null), start = useRef(null);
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
    <motion.div ref={box} className="light-box" role="dialog" aria-modal="true" aria-label={g[lang]} onKeyDown={key} onClick={(e) => e.target === e.currentTarget && onClose()} onPointerDown={(e) => { start.current = e.clientX; }} onPointerUp={(e) => { const d = e.clientX - (start.current ?? e.clientX); if (Math.abs(d) > 60) go(d < 0 ? 1 : -1); }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
      <button className="round close" onClick={onClose} aria-label={t.close}><X size={20} /></button>
      <button className="round prev" onClick={() => go(-1)} aria-label={t.prev}><ChevronLeft size={22} /></button>
      <motion.figure key={index} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, ease }}><img draggable="false" src={photo(g.src)} alt={g[lang]} /><figcaption>{g[lang]}<span>{index + 1} / {all.length}</span></figcaption></motion.figure>
      <button className="round next" onClick={() => go(1)} aria-label={t.next}><ChevronRight size={22} /></button>
    </motion.div>
  );
}

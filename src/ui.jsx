import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { copy } from './i18n.js';

export const Lang = createContext('fr');
export const useLang = () => useContext(Lang);
export const useT = () => copy[useLang()];
export const ease = [0.22, 1, 0.36, 1];
export const photo = (name) => `./photos/${name}.webp`;
export const maps = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

export function calendarLink(title) {
  const q = new URLSearchParams({ action: 'TEMPLATE', text: title, dates: '20270116/20270117' });
  return `https://calendar.google.com/calendar/render?${q}`;
}

// Letters surface one after the other, like something rising from the water.
export function Title({ children, className = '' }) {
  const still = useReducedMotion();
  const words = String(children).replace(/ ([?!:»])/g, '\u00a0$1').split(' ');
  let n = 0;
  return (
    <motion.h2 className={`title ${className}`} aria-label={children} initial={still ? false : 'down'} whileInView="up" viewport={{ once: true, amount: 0.4 }}>
      {words.map((w, i) => (
        <span key={w + i} aria-hidden="true"><span className="word">
          {[...w].map((c, k) => <motion.span key={k} custom={n++} variants={{ down: { opacity: 0, y: '.5em', rotate: 8, filter: 'blur(6px)' }, up: (d) => ({ opacity: 1, y: 0, rotate: 0, filter: 'blur(0px)', transition: { duration: 0.7, delay: d * 0.022, ease } }) }}>{c}</motion.span>)}
        </span>{i < words.length - 1 && ' '}</span>
      ))}
    </motion.h2>
  );
}

export function Rise({ children, delay = 0, className, as = 'div', from = { opacity: 0, y: 40 }, ...rest }) {
  const still = useReducedMotion();
  const M = motion[as];
  return <M className={className} initial={still ? false : from} whileInView={{ opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 }} viewport={{ once: true, amount: 0.15 }} transition={{ duration: 0.9, delay, ease }} {...rest}>{children}</M>;
}

// One sentence made of words and small photos, lit up by the scroll.
function Piece({ progress, range, children }) {
  const opacity = useTransform(progress, range, [0.13, 1]);
  return <motion.span style={{ opacity }}>{children}</motion.span>;
}
export function Lit({ pieces, className }) {
  const ref = useRef(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'end 0.55'] });
  const all = pieces.flatMap((p) => (typeof p === 'string' ? p.split(' ') : [p]));
  return (
    <p ref={ref} className={className}>
      {all.map((w, i) => <span key={i}>{still ? w : <Piece progress={scrollYProgress} range={[i / all.length, Math.min(1, (i + 2) / all.length)]}>{w}</Piece>} </span>)}
    </p>
  );
}

const wave = (y, a) => `M0 ${y}` + [0, 1, 2, 3].map((i) => `c${120} ${-a} ${240} ${-a} ${360} 0s${240} ${a} ${360} 0`).join('') + 'V220H0Z';
// The sea. Each layer drifts at its own speed; the last colour is the section that follows.
export function Waves({ colors, className = '' }) {
  return (
    <div className={'waves ' + className} aria-hidden="true">
      {colors.map((c, i) => <svg key={i} viewBox="0 0 2880 220" preserveAspectRatio="none" style={{ '--i': i }}><path d={wave(52 + i * 34, 34 - i * 5)} fill={c} /></svg>)}
    </div>
  );
}

export function useNow() {
  const [now, set] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => set(Date.now()), 1000); return () => clearInterval(t); }, []);
  return now;
}

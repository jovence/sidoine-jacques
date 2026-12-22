import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { copy } from './i18n.js';

export const Lang = createContext('fr');
export const useLang = () => useContext(Lang);
export const useT = () => copy[useLang()];
export const ease = [0.22, 1, 0.36, 1];

export const photo = (name) => `./photos/${name}.webp`;

export function calendarLink(title) {
  const q = new URLSearchParams({ action: 'TEMPLATE', text: title, dates: '20270116/20270117' });
  return `https://calendar.google.com/calendar/render?${q}`;
}

export function Over({ children, light }) {
  return <p className={'over' + (light ? ' light' : '')}><i aria-hidden="true" />{children}</p>;
}

// Words rise from behind a line, one after the other.
export function Title({ children, as: Tag = 'h2', className = '', gold }) {
  const still = useReducedMotion();
  const M = motion[Tag];
  const words = String(children).replace(/ ([?!:»])/g, '\u00a0$1').split(' ');
  return (
    <M className={`title ${className}`} aria-label={children} initial={still ? false : 'down'} whileInView="up" viewport={{ once: true, amount: 0.3 }} transition={{ staggerChildren: 0.07 }}>
      {words.map((w, i) => (
        <span className="mask" aria-hidden="true" key={w + i}>
          <motion.span className={gold ? 'gold-text' : ''} variants={{ down: { y: '120%' }, up: { y: 0, transition: { duration: 0.9, ease } } }}>{w}</motion.span>
        </span>
      ))}
    </M>
  );
}

export function Rise({ children, delay = 0, className, as = 'div', ...rest }) {
  const still = useReducedMotion();
  const M = motion[as];
  return <M className={className} initial={still ? false : { opacity: 0, y: 36 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }} transition={{ duration: 0.8, delay, ease }} {...rest}>{children}</M>;
}

// The sentence lights up word by word as you scroll.
function Word({ progress, range, children }) {
  const opacity = useTransform(progress, range, [0.14, 1]);
  return <motion.span style={{ opacity }}>{children} </motion.span>;
}
export function Lit({ text, className }) {
  const ref = useRef(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.88', 'end 0.5'] });
  const words = text.split(' ');
  if (still) return <p className={className}>{text}</p>;
  return <p ref={ref} className={className}>{words.map((w, i) => <Word key={w + i} progress={scrollYProgress} range={[i / words.length, Math.min(1, (i + 2) / words.length)]}>{w}</Word>)}</p>;
}

export function Star() {
  return <svg className="star" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 0c1 6.4 3.6 9 10 10-6.4 1-9 3.6-10 10-1-6.4-3.6-9-10-10C6.4 9 9 6.4 10 0Z" fill="currentColor" /></svg>;
}

export function Ribbon({ items, className = '', back }) {
  const row = (hidden) => <ul aria-hidden={hidden || undefined}>{[...items, ...items].map((t, i) => <li key={i} aria-hidden={i >= items.length || undefined}>{t}<Star /></li>)}</ul>;
  return <div className={`ribbon ${className}`}><div className={'track' + (back ? ' back' : '')}>{row(false)}{row(true)}</div></div>;
}

export function Seal() {
  const id = useId();
  return (
    <div className="seal" aria-hidden="true">
      <svg viewBox="0 0 140 140"><defs><path id={id} d="M70 70m-52 0a52 52 0 1 1 104 0a52 52 0 1 1-104 0" /></defs>
        <text><textPath href={`#${id}`} textLength="318">SIDOINE &amp; JACQUES ✦ 16.01.2027 ✦ </textPath></text></svg>
      <span>S&amp;J</span>
    </div>
  );
}

// The flower from his shirt, redrawn in gold line and coral.
export function Flower({ className, style }) {
  const petals = [0, 72, 144, 216, 288];
  return (
    <svg className={'flower ' + (className || '')} style={style} viewBox="-60 -60 120 120" aria-hidden="true">
      {petals.map((a) => <g key={a} transform={`rotate(${a})`}><path d="M0-8C-16-18-24-40-10-53C-5-57-3-50 0-50C3-50 6-58 12-52C25-39 16-18 0-8Z" /><path className="vein" d="M0-12C-2-24-1-34 0-44M0-14C-5-24-9-32-10-41M0-14C5-24 9-32 10-41" /></g>)}
      <circle r="8" className="heart" />
      {petals.map((a) => <circle key={a} className="dot" r="1.6" cx={13 * Math.sin((a + 36) * Math.PI / 180)} cy={-13 * Math.cos((a + 36) * Math.PI / 180)} />)}
    </svg>
  );
}

export function useNow() {
  const [now, set] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => set(Date.now()), 1000); return () => clearInterval(t); }, []);
  return now;
}

export function glow(e) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--x', e.clientX - r.left + 'px');
  e.currentTarget.style.setProperty('--y', e.clientY - r.top + 'px');
}

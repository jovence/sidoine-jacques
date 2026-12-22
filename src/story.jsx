import { useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import { ArrowUp, CalendarPlus, Clock, MapPin, MessageCircle, Navigation, Phone, Plus } from 'lucide-react';
import { wedding } from './content.js';
import { calendarLink, ease, Lit, maps, photo, Rise, Title, useNow, useT, Waves } from './ui.jsx';

function Left() {
  const t = useT().hero;
  const ms = Math.max(0, new Date(wedding.date) - useNow());
  const v = [[Math.floor(ms / 864e5), t.d], [Math.floor(ms / 36e5) % 24, t.h], [Math.floor(ms / 6e4) % 60, t.m], [Math.floor(ms / 1e3) % 60, t.s]];
  if (!ms) return <p className="left"><strong>{t.today}</strong></p>;
  return <div className="left" role="timer"><small>{t.left}</small><p>{v.map(([n, l]) => <span key={l}><b>{String(n).padStart(2, '0')}</b>{l}</span>)}</p></div>;
}

export function Hero({ opened }) {
  const t = useT().hero;
  const ref = useRef(null), still = useReducedMotion();
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const slow = useTransform(p, [0, 1], [0, 150]), sink = useTransform(p, [0, 1], [0, 330]);
  const l = useTransform(p, [0, 1], ['0%', '-22%']), r = useTransform(p, [0, 1], ['0%', '22%']);
  // The side photos lean gently toward the pointer.
  const mx = useMotionValue(0), my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 60, damping: 18 }), sy = useSpring(my, { stiffness: 60, damping: 18 });
  const bx = useTransform(sx, (v) => -v * 1.5), by = useTransform(sy, (v) => -v * 1.5);
  const move = (e) => { if (still || e.pointerType !== 'mouse') return; mx.set((e.clientX / innerWidth - 0.5) * 26); my.set((e.clientY / innerHeight - 0.5) * 26); };
  const show = (d, from = { opacity: 0, y: 50 }) => ({ initial: from, animate: opened ? { opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 } : from, transition: { duration: 1.3, delay: 0.35 + d, ease } });
  return (
    <section className="hero" ref={ref} onPointerMove={move}>
      <div className="stars" aria-hidden="true" />
      <motion.div className="disc" style={{ y: sink }} aria-hidden="true"><motion.i {...show(0, { opacity: 0, y: 320 })} transition={{ duration: 2.4, delay: 0.3, ease }} /></motion.div>
      <motion.p className="hero-over" {...show(0.5)}>{t.over}</motion.p>
      <motion.figure className="side s1" style={{ x: sx, y: sy }}><motion.img {...show(0.8, { opacity: 0, x: -90, rotate: -16 })} src={photo('river-white')} alt="Sidoine et Jacques en blanc, riant au bord de l’eau" /></motion.figure>
      <motion.figure className="side s2" style={{ x: bx, y: by }}><motion.img {...show(0.9, { opacity: 0, x: 90, rotate: 16 })} src={photo('heart-blue')} alt="De dos, ils forment un cœur avec leurs mains" /></motion.figure>
      <motion.div className="capsule" style={{ y: slow }}><motion.div {...show(0.15, { opacity: 0, y: 160, scale: 0.86 })}><img src={photo('hero')} srcSet={`${photo('hero-640')} 640w, ${photo('hero')} 1080w`} sizes="(max-width: 820px) 74vw, 400px" fetchPriority="high" alt="Sidoine Vania lève son chapeau dans les bras de Jacques Romuald, sur la plage de Kribi" /></motion.div></motion.div>
      <h1 className="hidden">Sidoine Vania et Jacques Romuald</h1>
      <div className="names" aria-hidden="true">
        <motion.span className="n1" style={{ x: l }}><motion.span {...show(0.35, { opacity: 0, x: -120 })}>Sidoine</motion.span></motion.span>
        <motion.span className="n2" style={{ x: r }}><motion.span {...show(0.45, { opacity: 0, x: 120 })}><em className="sign">&amp;</em>Jacques</motion.span></motion.span>
      </div>
      <Waves colors={['#1c5a7dcc', '#0f3b5cdd', '#0a2745']} className="sea" />
      <motion.div className="hero-bar hero-date" {...show(0.9)}>
        <p><small>{t.day}</small><strong>{t.date}</strong></p><Left /><a className="btn" href="#rsvp">{t.cta}</a>
      </motion.div>
    </section>
  );
}

const Mini = ({ src, pos }) => <img className="mini" src={photo(src)} style={{ objectPosition: pos }} alt="" />;

export function Invitation() {
  const t = useT().invite;
  return (
    <section id="invitation" className="invite">
      <Rise as="p" className="soft">{t.with}</Rise>
      <Lit className="lit" pieces={[<strong key="a">{t.a}</strong>, <Mini key="1" src="river-smile" pos="30% 17%" />, t.mid, <strong key="b">{t.b}</strong>, <Mini key="2" src="hero" pos="62% 26%" />, t.rest, <em key="e">{t.end}</em>, <Mini key="3" src="carry" pos="50% 60%" />]} />
    </section>
  );
}

export function BigDay() {
  const t = useT().big;
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const pos = useTransform(scrollYProgress, [0, 1], ['0% 0%, 50% 20%', '0% 0%, 50% 85%']);
  return (
    <section className="big" ref={ref}>
      <div className="big-num"><motion.span aria-hidden="true" style={{ backgroundImage: `linear-gradient(#0a244066, #ff6f4a40), url(${photo('carry')})`, backgroundPosition: pos }}>16</motion.span><Rise as="p" className="sign" from={{ opacity: 0, rotate: -14, scale: 0.7 }}>{t.script}</Rise></div>
      <div className="big-text"><p className="soft">{t.day}</p><Title>{t.month}</Title><p className="lead">{t.text}</p>
        <a className="btn dark" href={calendarLink('Sidoine & Jacques')} target="_blank" rel="noreferrer"><CalendarPlus size={18} />{t.add}</a></div>
    </section>
  );
}

export function Programme() {
  const all = useT(), t = all.prog;
  const [on, set] = useState(0);
  return (
    <section id="programme" className="day">
      <header className="center"><Title>{t.title}</Title><p className="lead">{t.text}</p></header>
      <ol className="skies">
        {wedding.ceremonies.map((c, i) => (
          <Rise as="li" key={c.id} delay={i * 0.12} className={`sky ${c.id}${on === i ? ' on' : ''}`} onPointerEnter={(e) => e.pointerType === 'mouse' && set(i)}>
            <i className="orb" aria-hidden="true" />
            <Waves colors={{ civil: ['#ffffff66', '#5cb6cf', '#2f8fb0'], church: ['#ffffff55', '#2d8fb8', '#176f98'], party: ['#ff8a6340', '#12385c', '#0a2440'] }[c.id]} />
            <button className="sky-hit" aria-expanded={on === i} aria-label={all.cer[c.id]} onClick={() => set(i)} />
            <div className="sky-top"><span>{t.when[c.id]}</span><b><Clock size={15} />{c.time || t.tbcTime}</b></div>
            <div className="sky-text"><h3>{all.cer[c.id]}</h3>
              <div className="sky-more"><p>{t.line[c.id]}</p><p className="where"><MapPin size={17} />{c.place ? `${c.place}${c.area ? ', ' + c.area : ''}` : t.tbcPlace}</p>
                <div className="row">{c.map && <a className="btn small" href={maps(c.map)} target="_blank" rel="noreferrer"><Navigation size={15} />{t.route}</a>}<a className="btn small glass" href={calendarLink(`${all.cer[c.id]}, Sidoine & Jacques`)} target="_blank" rel="noreferrer"><CalendarPlus size={15} />{t.agenda}</a></div></div></div>
          </Rise>))}
      </ol>
    </section>
  );
}

const fabrics = ['#12507a', '#ff6f4a', '#f1c98e'];
export function Dress() {
  const t = useT().dress;
  return (
    <section id="tenue" className="dress">
      <Rise className="d-photo"><img loading="lazy" src={photo('river-smile')} alt="Sa robe corail et sa chemise à fleurs, au bord de l’eau" /></Rise>
      <div className="d-text"><Title>{t.title}</Title><p className="lead">{t.text}</p></div>
      <ul>{fabrics.map((c, i) => <Rise as="li" key={c} delay={i * 0.1} style={{ '--c': c }} className={i ? '' : 'pale'}><span>{t.colors[i]}</span></Rise>)}</ul>
    </section>
  );
}

export function Faq() {
  const t = useT().faq;
  const [on, set] = useState(0);
  return (
    <section id="faq" className="faq">
      <header className="center"><Title>{t.title}</Title></header>
      <div>{t.items.map(([q, a], i) => (
        <div key={i} className={on === i ? 'on' : ''}><h3><button aria-expanded={on === i} aria-controls={'a' + i} onClick={() => set(on === i ? -1 : i)}>{q}<Plus size={22} aria-hidden="true" /></button></h3>
          <AnimatePresence initial={false}>{on === i && <motion.div id={'a' + i} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.4, ease }}><p>{a}</p></motion.div>}</AnimatePresence></div>))}</div>
    </section>
  );
}

export function Footer() {
  const t = useT().foot;
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end end'] });
  const y = useTransform(scrollYProgress, [0.1, 1], ['-70%', '26%']);
  return (
    <footer className="foot" ref={ref}>
      <motion.i className="foot-sun" style={{ y }} aria-hidden="true" />
      <div className="foot-names"><p>Sidoine <em className="sign">&amp;</em> Jacques</p><p className="sign">{t.script}</p></div>
      <Waves colors={['#a8456199', '#3a2c5c', '#0a2440']} />
      <div className="foot-end">
        <span>{t.text}</span>
        {wedding.contacts.map((c) => <span key={c.phone} className="contact"><a href={'tel:+237' + c.phone}><Phone size={16} />{c.name} {c.phone}</a><a href={'https://wa.me/237' + c.phone} target="_blank" rel="noreferrer" aria-label={'WhatsApp ' + c.name}><MessageCircle size={18} /></a></span>)}
        <span>{t.photos}</span><a className="btn small glass" href="#top"><ArrowUp size={15} />{t.top}</a>
      </div>
    </footer>
  );
}

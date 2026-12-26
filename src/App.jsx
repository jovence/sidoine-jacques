import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'motion/react';
import { wedding } from './content.js';
import { Lang } from './ui.jsx';
import { load, save } from './api.js';
import { Cover, Dock, TopBar } from './chrome.jsx';
import { Book, Countdown, Dress, Faq, Footer, Gallery, Gifts, Hero, Invitation, Places, Programme, Rsvp } from './sections.jsx';

const LEVEL = 0.55;
const from = Number(new URLSearchParams(location.search).get('from'));
const START = from > 0 ? from : wedding.musicFrom || 0;

export default function App() {
  const [lang, setLang] = useState(() => load('lang', 'fr'));
  const [opened, setOpened] = useState(false);
  const [playing, setPlaying] = useState(false);
  const audio = useRef(null);

  useEffect(() => { document.documentElement.lang = lang; save('lang', lang); }, [lang]);
  useEffect(() => { document.documentElement.classList.toggle('lock', !opened); }, [opened]);

  // Warm the cache while the cover is showing, so the song is ready when the invitation opens.
  useEffect(() => {
    if (!wedding.music) return;
    const a = audio.current;
    const seek = () => { if (a.currentTime < START) a.currentTime = START; };
    a.addEventListener('loadedmetadata', seek);
    a.load();
    fetch(wedding.music).catch(() => {});
    return () => a.removeEventListener('loadedmetadata', seek);
  }, []);

  const ramp = useRef(0);
  const fade = useCallback((to, ms) => new Promise((done) => {
    const a = audio.current;
    cancelAnimationFrame(ramp.current);
    const from = a.volume, t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      a.volume = from + (to - from) * k * k * (3 - 2 * k);
      if (k < 1) ramp.current = requestAnimationFrame(step); else done();
    };
    ramp.current = requestAnimationFrame(step);
  }), []);

  const play = useCallback(() => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) a.volume = 0;
    if (a.currentTime < START) a.currentTime = START;
    a.play().then(() => { setPlaying(true); fade(LEVEL, 2500); }).catch(() => setPlaying(false));
  }, [fade]);
  const toggle = () => {
    if (!playing) { play(); return; }
    setPlaying(false);
    fade(0, 1400).then(() => { if (!audio.current.paused && audio.current.volume === 0) audio.current.pause(); });
  };

  return (
    <Lang.Provider value={lang}>
      <MotionConfig reducedMotion="user">
        <AnimatePresence>{!opened && <Cover key="cover" onOpen={() => { setOpened(true); play(); }} />}</AnimatePresence>
        <div inert={!opened}>
          <TopBar onLang={() => setLang(lang === 'fr' ? 'en' : 'fr')} />
          <main id="top">
            <Hero opened={opened} />
            <Invitation /><Countdown /><Programme /><Places /><Dress /><Gallery /><Rsvp /><Gifts /><Book /><Faq />
          </main>
          <Footer />
          <Dock playing={playing} onMusic={wedding.music ? toggle : null} />
          {wedding.music && <audio ref={audio} src={wedding.music} preload="auto" onEnded={(e) => { e.currentTarget.currentTime = wedding.musicLoop || START; e.currentTarget.play(); }} />}
        </div>
      </MotionConfig>
    </Lang.Provider>
  );
}

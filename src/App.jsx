import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'motion/react';
import { wedding } from './content.js';
import { Lang } from './ui.jsx';
import { load, save } from './api.js';
import { Cover, Dock, TopBar } from './chrome.jsx';
import { BigDay, Dress, Faq, Footer, Hero, Invitation, Programme } from './story.jsx';
import { Gallery } from './gallery.jsx';
import { Book, Gifts, Rsvp } from './guests.jsx';

export default function App() {
  const [lang, setLang] = useState(() => load('lang', 'fr'));
  const [opened, setOpened] = useState(false);
  const [playing, setPlaying] = useState(false);
  const audio = useRef(null);

  useEffect(() => { document.documentElement.lang = lang; save('lang', lang); }, [lang]);
  useEffect(() => { document.documentElement.classList.toggle('lock', !opened); }, [opened]);

  const play = useCallback(() => {
    const a = audio.current;
    if (!a) return;
    a.volume = 0.55;
    a.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  }, []);
  const toggle = () => { if (playing) { audio.current.pause(); setPlaying(false); } else play(); };

  return (
    <Lang.Provider value={lang}>
      <MotionConfig reducedMotion="user">
        <AnimatePresence>{!opened && <Cover key="cover" onOpen={() => { setOpened(true); play(); }} />}</AnimatePresence>
        <div inert={!opened}>
          <TopBar onLang={() => setLang(lang === 'fr' ? 'en' : 'fr')} />
          <main id="top">
            <Hero opened={opened} /><Invitation /><BigDay /><Programme /><Dress /><Gallery /><Rsvp /><Gifts /><Book /><Faq />
          </main>
          <Footer />
          {wedding.music && <audio ref={audio} src={wedding.music} loop preload="auto" />}
          <Dock playing={playing} onMusic={wedding.music ? toggle : null} />
        </div>
      </MotionConfig>
    </Lang.Provider>
  );
}

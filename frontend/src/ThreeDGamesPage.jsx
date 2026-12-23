import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import cvDocument from '../images/cv_kaushik_pm.pdf';
import ironVeilPoster from '../images/iron-veil.webp';
import violetPoster from '../images/redline-reign.webp';
import { CARS, TRACKS } from './lib/redline-reign/config';
import './three-d-games.css';

// three.js and each game load only after its "Start game" is pressed.
const RedlineReignStage = lazy(() => import('./components/games/redline-reign/redline-reign-stage'));
const IronVeilStage = lazy(() => import('./components/games/iron-veil/iron-veil-stage'));

const games = [
  {
    id: 'violet-velocity',
    name: 'Violet Velocity',
    tag: 'Street racing',
    description: 'Street racing across six tracks. Beat five rivals, drift for nitro, and unlock faster cars.',
    poster: violetPoster,
    posterAlt: 'A sports car racing through a neon city at night in Violet Velocity',
    Stage: RedlineReignStage,
    howTo: `Finish in the top three to open the next level. Every race earns XP, and higher ranks unlock all ${CARS.length} cars. Drifting refills your nitro.`,
    controls: [
      ['Accelerate', 'Up arrow or W'],
      ['Brake and reverse', 'Down arrow or S'],
      ['Steer', 'Left and right arrows, or A and D'],
      ['Nitro', 'Shift or N'],
      ['Drift', 'Space while steering'],
      ['Camera', 'C'],
      ['Back on the road', 'R'],
      ['Pause', 'P or Esc'],
    ],
    note: 'On a phone, the car accelerates by itself and buttons appear on screen. Turn the phone sideways for the best view. Gamepads work too.',
    listTitle: 'Levels',
    levels: TRACKS.map((track) => ({ number: track.level, name: track.name, text: track.tagline, background: track.card })),
  },
  {
    id: 'iron-veil',
    name: 'Iron Veil',
    tag: 'Tactical shooter',
    description: 'Tactical first-person missions behind enemy lines. Slip past patrols, or fight your way out.',
    poster: ironVeilPoster,
    posterAlt: 'A lone operative with a silenced carbine outside a military base at dawn in Iron Veil',
    Stage: IronVeilStage,
    howTo: 'You are outnumbered, so stay out of sight. Guards see you sooner when you stand in the light, and they hear running feet and loud guns. Hide in grass, use the silenced weapons, and shut down the cameras. If the alarm sounds, backup comes.',
    controls: [
      ['Move', 'W, A, S, D'],
      ['Sprint', 'Shift'],
      ['Crouch, crawl', 'C, Z'],
      ['Jump, climb over', 'Space'],
      ['Lean', 'Q and E'],
      ['Fire', 'Click'],
      ['Aim', 'Hold Option (Alt), or right button'],
      ['Use, open, search', 'F'],
      ['Pick up guns and supplies', 'Walk over them'],
      ['Reload, fire mode', 'R, V'],
      ['Weapons', '1 to 6, or the wheel'],
      ['Grenade, detonator', 'G, T'],
      ['Medkit', 'Hold H'],
      ['Night vision', 'N'],
      ['Map, objectives', 'M, Tab'],
      ['Pause', 'Esc or P'],
    ],
    note: 'The game plays best on a computer with a mouse. On a phone, buttons appear on screen. Turn the phone sideways for the best view. Gamepads work too.',
    listTitle: 'Missions',
    // Written out here, because importing the missions would load every map with the page.
    levels: [
      ['Border Infiltration', 'Karsk Valley, northern border. 05:40, first light.'],
      ['Radar Station', 'Mount Orlen, 1,900 m. 16:50, snowfall.'],
      ['Hostage Rescue', 'Camp 9, Tarn river. 19:10, steady rain.'],
      ['Secret Weapons Facility', 'Hollow Ridge. 06:15, heavy fog.'],
      ['Night Operation', 'Dresh Junction. 01:25, clear night.'],
      ['Military Airbase', 'Sarkov airfield. 18:20, sunset.'],
      ['Enemy Headquarters', 'Mount Orlo. 23:50, thunderstorm.'],
      ['Final Strike', 'Skarn launch site. 05:10, sunrise.'],
    ].map(([name, text], index) => ({ number: index + 1, name, text })),
  },
];

function ShareButton({ id, title }) {
  const [message, setMessage] = useState('');
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const showMessage = (text) => {
    setMessage(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(''), 2500);
  };

  const share = async () => {
    const url = `${window.location.origin}/3d-games#${id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title, text: `Play ${title}`, url });
        showMessage('Game shared');
        return;
      }
      await navigator.clipboard.writeText(url);
      showMessage('Link copied');
    } catch (error) {
      if (error?.name === 'AbortError') return;
      try {
        await navigator.clipboard.writeText(url);
        showMessage('Link copied');
      } catch {
        showMessage('Unable to copy link');
      }
    }
  };

  return (
    <div className="g3d-share">
      <button type="button" className="btn btn-ghost btn-sm" onClick={share} aria-label={`Share ${title}`}>
        <i className={`fa-solid ${message === 'Link copied' ? 'fa-check' : 'fa-share-nodes'}`}></i> Share
      </button>
      <span aria-live="polite">{message}</span>
    </div>
  );
}

function GameLauncher({ game }) {
  const { name, poster, posterAlt, Stage } = game;
  const [open, setOpen] = useState(false);
  const startButton = useRef(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (!open) {
      if (wasOpen.current) startButton.current?.focus();
      return undefined;
    }
    wasOpen.current = true;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [open]);

  return (
    <>
      <div className="g3d-poster">
        <img src={poster} alt={posterAlt} />
        <div className="g3d-poster-action">
          <button type="button" className="btn btn-primary" ref={startButton} aria-label={`Start game: ${name}`} onClick={() => setOpen(true)}>
            <span><i className="fa-solid fa-play"></i> Start game</span>
          </button>
        </div>
      </div>
      {open && createPortal(
        <div className="g3d-stage" role="dialog" aria-modal="true" aria-label={name}>
          <Suspense fallback={<div className="g3d-loading" role="status"><i className="fa-solid fa-spinner fa-spin"></i> Loading game…</div>}>
            <Stage onExit={() => setOpen(false)} />
          </Suspense>
        </div>,
        document.body,
      )}
    </>
  );
}

function GameSection({ game }) {
  return (
    <section className="g3d-game container" id={game.id} aria-labelledby={`${game.id}-title`}>
      <div className="g3d-game-head">
        <div>
          <div className="sec-tag">{game.tag}</div>
          <h2 id={`${game.id}-title`}>{game.name}</h2>
          <p>{game.description}</p>
        </div>
        <ShareButton id={game.id} title={game.name} />
      </div>

      <GameLauncher game={game} />

      <div className="g3d-info">
        <div className="g3d-card">
          <h3>How to play</h3>
          <p>{game.howTo}</p>
          <dl>
            {game.controls.map(([action, keys]) => (
              <div key={action}><dt>{action}</dt><dd>{keys}</dd></div>
            ))}
          </dl>
          <p>{game.note}</p>
        </div>
        <div className="g3d-card">
          <h3>{game.listTitle}</h3>
          <ol>
            {game.levels.map((level) => (
              <li key={level.number}>
                <span className="g3d-level" style={{ background: level.background }} aria-hidden="true">{level.number}</span>
                <p><strong>{level.name}</strong>{level.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

export default function ThreeDGamesPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    document.title = '3D Games | Violet Velocity and Iron Veil — Kaushik Das';
    const description = document.querySelector('meta[name="description"]');
    if (description) {
      description.content = 'Play free 3D games in your browser: race five rivals across six tracks in Violet Velocity, or slip into guarded bases in the tactical shooter Iron Veil.';
    }
  }, []);

  // The page renders after the browser has looked for the #game in the link.
  useEffect(() => {
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <div className="grain"></div>
      <div className="orb orb-1"></div>
      <div className="orb orb-2"></div>
      <div className="orb orb-3"></div>

      <header id="siteHeader" className={scrolled ? 'scrolled' : ''}>
        <div className="container">
          <nav>
            <a href="/" className="logo">Kaushik <span>Das</span></a>
            <ul className={`nav-links${menuOpen ? ' open' : ''}`} id="navLinks">
              <li><a href="/#about" onClick={closeMenu}>About</a></li>
              <li><a href="/#workflow" onClick={closeMenu}>Workflow</a></li>
              <li><a href="/my-projects" onClick={closeMenu}>My Projects</a></li>
              <li><a href="/3d-games" className="active" aria-current="page" onClick={closeMenu}>3D games</a></li>
              <li><a href="/#mlwork" onClick={closeMenu}>ML Work</a></li>
              <li><a href="/#contact" onClick={closeMenu}>Contact</a></li>
            </ul>
            <div className="nav-cta">
              <a href={cvDocument} download className="btn btn-primary btn-sm"><span><i className="fa-solid fa-download"></i> Download CV</span></a>
              <i className="fa-solid fa-bars burger" onClick={() => setMenuOpen(true)}></i>
            </div>
          </nav>
        </div>
      </header>

      <main>
        <section className="g3d-hero container">
          <div className="eyebrow"><span className="dot-pulse"></span> PLAY IN YOUR BROWSER</div>
          <h1>3D <span className="grad">Games</span></h1>
          <p className="lead">3D games that run right in your browser. No download, installation, or account required.</p>
          <div className="g3d-jump">
            {games.map((game) => <a key={game.id} href={`#${game.id}`} className="btn btn-ghost btn-sm">{game.name}</a>)}
          </div>
        </section>

        {games.map((game) => <GameSection key={game.id} game={game} />)}
      </main>

      <footer>
        <p>© <span>{new Date().getFullYear()}</span> <span>Kaushik Das</span> — All Rights Reserved</p>
      </footer>
    </>
  );
}

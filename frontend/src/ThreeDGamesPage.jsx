import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import cvDocument from '../images/cv_kaushik_pm.pdf';
import posterImage from '../images/redline-reign.webp';
import { CARS, TRACKS } from './lib/redline-reign/config';
import './three-d-games.css';

// three.js and the game load only after "Start game" is pressed.
const RedlineReignStage = lazy(() => import('./components/games/redline-reign/redline-reign-stage'));

const controls = [
  ['Accelerate', 'Up arrow or W'],
  ['Brake and reverse', 'Down arrow or S'],
  ['Steer', 'Left and right arrows, or A and D'],
  ['Nitro', 'Shift or N'],
  ['Drift', 'Space while steering'],
  ['Camera', 'C'],
  ['Back on the road', 'R'],
  ['Pause', 'P or Esc'],
];

function ShareButton({ title }) {
  const [message, setMessage] = useState('');
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const showMessage = (text) => {
    setMessage(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(''), 2500);
  };

  const share = async () => {
    const url = window.location.href;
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

function GameLauncher() {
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
        <img src={posterImage} alt="A sports car racing through a neon city at night in Violet Velocity" />
        <div className="g3d-poster-action">
          <button type="button" className="btn btn-primary" ref={startButton} onClick={() => setOpen(true)}>
            <span><i className="fa-solid fa-play"></i> Start game</span>
          </button>
        </div>
      </div>
      {open && createPortal(
        <div className="g3d-stage" role="dialog" aria-modal="true" aria-label="Violet Velocity">
          <Suspense fallback={<div className="g3d-loading" role="status"><i className="fa-solid fa-spinner fa-spin"></i> Loading game…</div>}>
            <RedlineReignStage onExit={() => setOpen(false)} />
          </Suspense>
        </div>,
        document.body,
      )}
    </>
  );
}

export default function ThreeDGamesPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    document.title = '3D Games | Violet Velocity — Kaushik Das';
    const description = document.querySelector('meta[name="description"]');
    if (description) {
      description.content = 'Play Violet Velocity, a free 3D street racing game in your browser. Race five rivals across six tracks, drift for nitro, and unlock faster cars.';
    }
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
        </section>

        <section className="g3d-game container" aria-labelledby="redline-title">
          <div className="g3d-game-head">
            <div>
              <div className="sec-tag">Street racing</div>
              <h2 id="redline-title">Violet Velocity</h2>
              <p>Street racing across six tracks. Beat five rivals, drift for nitro, and unlock faster cars.</p>
            </div>
            <ShareButton title="Violet Velocity" />
          </div>

          <GameLauncher />

          <div className="g3d-info">
            <div className="g3d-card">
              <h3>How to play</h3>
              <p>Finish in the top three to open the next level. Every race earns XP, and higher ranks unlock all {CARS.length} cars. Drifting refills your nitro.</p>
              <dl>
                {controls.map(([action, keys]) => (
                  <div key={action}><dt>{action}</dt><dd>{keys}</dd></div>
                ))}
              </dl>
              <p>On a phone, the car accelerates by itself and buttons appear on screen. Turn the phone sideways for the best view. Gamepads work too.</p>
            </div>
            <div className="g3d-card">
              <h3>Levels</h3>
              <ol>
                {TRACKS.map((track) => (
                  <li key={track.id}>
                    <span className="g3d-level" style={{ background: track.card }} aria-hidden="true">{track.level}</span>
                    <p><strong>{track.name}</strong>{track.tagline}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <p>© <span>{new Date().getFullYear()}</span> <span>Kaushik Das</span> — All Rights Reserved</p>
      </footer>
    </>
  );
}

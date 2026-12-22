"use client";

import { LoaderCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { getTrack, RIVALS, TRACKS } from "@/lib/redline-reign/config";
import { RedlineEngine, type EnginePhase } from "@/lib/redline-reign/engine";
import {
  applyRaceOutcome,
  isCarUnlocked,
  loadProgress,
  saveProgress,
  type RaceOutcome,
  type RaceReward,
} from "@/lib/redline-reign/progress";
import RaceHud, { formatTime, type RaceHudHandle } from "./race-hud";
import RaceMenu from "./race-menu";
import RaceResults from "./race-results";
import { useRaceControls } from "./use-race-controls";

const SOUND_KEY = "redline-reign-sound";
const RACER_COUNT = RIVALS.length + 1;

function loadSound() {
  try {
    return window.localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

/** The running game. Mount only in the browser, inside a sized container. */
export default function RedlineReignGame({ onExit }: { onExit: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hud = useRef<RaceHudHandle>(null);
  const applyInput = useRef<() => void>(() => undefined);
  const messageTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [engine, setEngine] = useState<RedlineEngine | null>(null);
  const [failed, setFailed] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [phase, setPhase] = useState<EnginePhase>("menu");
  const [countdown, setCountdown] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [progress, setProgress] = useState(loadProgress);
  const [trackId, setTrackId] = useState(
    () => TRACKS[progress.unlockedLevel - 1].id,
  );
  const [carId, setCarId] = useState(progress.carId);
  const [loadedTrack, setLoadedTrack] = useState<{
    id: string;
    outline: Array<{ x: number; z: number }>;
  } | null>(null);
  const [startWhenLoaded, setStartWhenLoaded] = useState(false);
  const [sound, setSound] = useState(loadSound);
  const [touch] = useState(
    () => window.matchMedia("(pointer: coarse)").matches,
  );
  const [outcome, setOutcome] = useState<RaceOutcome | null>(null);
  const [reward, setReward] = useState<RaceReward | null>(null);

  const racing = phase === "racing" || phase === "countdown";
  const loading = loadedTrack?.id !== trackId;

  const showMessage = useCallback((text: string) => {
    setMessage(text);
    if (messageTimer.current) clearTimeout(messageTimer.current);
    messageTimer.current = setTimeout(() => setMessage(""), 2600);
  }, []);

  useEffect(() => {
    const element = canvas.current;
    const container = root.current;
    if (!element || !container) return;

    let created: RedlineEngine | null = null;
    // Waiting one tick avoids building the renderer twice in Strict Mode.
    const timer = setTimeout(() => {
      try {
        created = new RedlineEngine(element, {
          onPhase: setPhase,
          onCountdown: setCountdown,
          onLap: (lap, lapMs) =>
            showMessage(`Lap ${lap}: ${formatTime(lapMs)}`),
          onFinish: setOutcome,
          onHud: (frame) => {
            applyInput.current();
            hud.current?.update(frame);
          },
          onContextLost: setContextLost,
        });
        created.resize(container.clientWidth, container.clientHeight);
        setEngine(created);
      } catch (error) {
        console.error("Violet Velocity could not start", error);
        setFailed(true);
      }
    }, 0);
    const observer = new ResizeObserver(() =>
      created?.resize(container.clientWidth, container.clientHeight),
    );
    observer.observe(container);

    return () => {
      clearTimeout(timer);
      observer.disconnect();
      created?.dispose();
      if (messageTimer.current) clearTimeout(messageTimer.current);
    };
  }, [showMessage]);

  // Building a level blocks for a moment, so let the loading screen paint first.
  useEffect(() => {
    if (!engine) return;
    const timer = setTimeout(() => {
      try {
        engine.load(trackId, carId);
        setLoadedTrack((current) =>
          current?.id === trackId
            ? current
            : { id: trackId, outline: engine.getOutline() },
        );
        if (startWhenLoaded) {
          setStartWhenLoaded(false);
          engine.startRace();
        }
      } catch (error) {
        console.error("Violet Velocity could not load the level", error);
        setFailed(true);
      }
    }, 40);
    return () => clearTimeout(timer);
  }, [carId, engine, startWhenLoaded, trackId]);

  useEffect(() => {
    engine?.audio.setEnabled(sound);
  }, [engine, sound]);

  const pause = useCallback(() => engine?.pause(), [engine]);
  const controls = useRaceControls({
    engine,
    active: racing,
    autoThrottle: touch,
    onPause: pause,
  });
  useEffect(() => {
    applyInput.current = controls.apply;
  }, [controls.apply]);

  // Leaving full screen mid-race is usually Escape, so treat it as pause.
  useEffect(() => {
    function onFullscreenChange() {
      if (!document.fullscreenElement) pause();
    }
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, [pause]);

  // Results are saved once per finished race.
  const [savedOutcome, setSavedOutcome] = useState<RaceOutcome | null>(null);
  if (outcome && outcome !== savedOutcome) {
    const result = applyRaceOutcome({ ...progress, carId }, outcome);
    setSavedOutcome(outcome);
    setReward(result);
    setProgress(result.progress);
  }
  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  function goFullscreen() {
    const element = root.current;
    if (!touch || document.fullscreenElement || !element?.requestFullscreen)
      return;
    element
      .requestFullscreen({ navigationUI: "hide" })
      .then(() =>
        (
          screen.orientation as ScreenOrientation & {
            lock?: (orientation: string) => Promise<void>;
          }
        ).lock?.("landscape"),
      )
      .catch(() => undefined);
  }

  function start() {
    if (!engine || loading) return;
    clearResults();
    root.current?.focus();
    goFullscreen();
    engine.startRace();
  }

  function clearResults() {
    setOutcome(null);
    setReward(null);
    setMessage("");
  }

  function chooseCar(id: string) {
    setCarId(id);
    if (isCarUnlocked(id, progress))
      setProgress((current) => ({ ...current, carId: id }));
  }

  function openMenu() {
    clearResults();
    engine?.showMenu();
  }

  function startLevel(id: string) {
    if (!engine) return;
    clearResults();
    root.current?.focus();
    engine.showMenu();
    setStartWhenLoaded(true);
    setTrackId(id);
  }

  function toggleSound() {
    const next = !sound;
    setSound(next);
    try {
      window.localStorage.setItem(SOUND_KEY, next ? "on" : "off");
    } catch {
      // The choice just will not be remembered.
    }
  }

  function exit() {
    if (document.fullscreenElement)
      void document.exitFullscreen().catch(() => undefined);
    onExit();
  }

  const nextTrack = outcome
    ? TRACKS.find(
        (track) =>
          track.level === getTrack(outcome.trackId).level + 1 &&
          track.level <= progress.unlockedLevel,
      )
    : undefined;

  if (failed)
    return (
      <div className="grid size-full place-content-center gap-4 bg-[#05070c] p-6 text-center text-white">
        <p className="font-display text-2xl font-black">
          3D graphics could not start
        </p>
        <p className="mx-auto max-w-md text-sm leading-6 text-white/75">
          This game needs WebGL 2. Turn on hardware acceleration in your browser
          settings, or open this page in an updated Chrome, Edge, Firefox, or
          Safari.
        </p>
        <button
          type="button"
          onClick={exit}
          className="mx-auto rounded-xl bg-white px-5 py-3 text-sm font-black text-slate-950"
        >
          Back to the page
        </button>
      </div>
    );

  return (
    <div
      ref={root}
      tabIndex={-1}
      className="relative size-full overflow-hidden bg-[#05070c] outline-none"
    >
      <canvas
        ref={canvas}
        aria-label="Violet Velocity race view"
        className="absolute inset-0 block size-full touch-none"
      />

      {phase !== "menu" && loadedTrack && !outcome && (
        <RaceHud
          ref={hud}
          outline={loadedTrack.outline}
          racers={RACER_COUNT}
          touch={touch}
          countdown={countdown}
          message={message}
          onPause={pause}
          onCamera={() => engine?.cycleCamera()}
          onReset={() => engine?.resetPlayer()}
          onControl={controls.press}
        />
      )}

      {phase === "menu" && !startWhenLoaded && (
        <RaceMenu
          progress={progress}
          trackId={trackId}
          carId={carId}
          sound={sound}
          onTrack={setTrackId}
          onCar={chooseCar}
          onSound={toggleSound}
          onStart={start}
          onExit={exit}
        />
      )}

      {phase === "paused" && !contextLost && (
        <div
          role="dialog"
          aria-label="Race paused"
          className="absolute inset-0 grid place-content-center gap-3 bg-black/65 p-6 text-center text-white backdrop-blur-sm"
        >
          <p className="mb-2 font-display text-5xl font-black italic">PAUSED</p>
          {[
            ["Resume", () => engine?.resume()],
            ["Restart race", start],
            [sound ? "Sound: on" : "Sound: off", toggleSound],
            ["Garage", openMenu],
          ].map(([label, action], index) => (
            <button
              key={index}
              type="button"
              autoFocus={index === 0}
              onClick={action as () => void}
              className={`min-w-64 rounded-xl px-6 py-3.5 font-black ${
                index === 0
                  ? "bg-violet-600 hover:bg-violet-500"
                  : "border border-white/25 bg-white/10 hover:bg-white/20"
              }`}
            >
              {label as string}
            </button>
          ))}
        </div>
      )}

      {phase === "finished" && outcome && reward && (
        <RaceResults
          outcome={outcome}
          reward={reward}
          nextTrackId={nextTrack?.id ?? null}
          onNext={startLevel}
          onRetry={start}
          onMenu={openMenu}
        />
      )}

      {(loading || contextLost) && (
        <div
          role="status"
          className="absolute inset-0 grid place-content-center justify-items-center gap-3 bg-[#05070c]/85 text-center text-white"
        >
          <LoaderCircle
            aria-hidden="true"
            className="animate-spin text-violet-400"
            size={34}
          />
          <p className="font-display text-xl font-black italic">
            {contextLost
              ? "Restoring graphics…"
              : `Loading ${getTrack(trackId).name}…`}
          </p>
        </div>
      )}
    </div>
  );
}

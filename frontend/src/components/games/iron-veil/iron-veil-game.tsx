"use client";

import { LoaderCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { type EnginePhase, IronVeilEngine } from "@/lib/iron-veil/engine";
import { getMission, MISSIONS } from "@/lib/iron-veil/missions";
import {
  applyResult,
  type Campaign,
  createCampaign,
  type GameSettings,
  type Reward,
} from "@/lib/iron-veil/settings";
import type { Snapshot } from "@/lib/iron-veil/simulation";
import type { MissionResult, SimEvent } from "@/lib/iron-veil/state";
import Hud, { type HudHandle } from "./hud";
import {
  BackButton,
  Briefing,
  MainMenu,
  MissionList,
  Results,
} from "./menu-screens";
import SettingsPanel from "./settings-panel";
import TacticalMap from "./tactical-map";
import TouchControls from "./touch-controls";
import { MenuButton, Screen } from "./ui";

type Page = "main" | "missions" | "briefing" | "settings";
type Notice = { id: number; text: string; tone: "info" | "good" | "bad" };
type Outcome = { result: MissionResult; reward: Reward };

/** The running game. Mount only in the browser, inside a sized container. */
export default function IronVeilGame({ onExit }: { onExit: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hud = useRef<HudHandle>(null);
  const noticeId = useRef(0);
  const subtitleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [engine, setEngine] = useState<IronVeilEngine | null>(null);
  const [failed, setFailed] = useState<"graphics" | "files" | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [phase, setPhase] = useState<EnginePhase>("loading");
  const [progress, setProgress] = useState(0);
  const [campaign, setCampaign] = useState<Campaign>(createCampaign);
  const [checkpoint, setCheckpoint] = useState<Snapshot | null>(null);
  const [page, setPage] = useState<Page>("main");
  const [missionId, setMissionId] = useState(MISSIONS[0].id);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [subtitle, setSubtitle] = useState<{
    speaker: string;
    text: string;
  } | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [pausePage, setPausePage] = useState<"menu" | "settings">("menu");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [touch] = useState(
    () => window.matchMedia("(pointer: coarse)").matches,
  );
  const [waiting, setWaiting] = useState<"continue" | null>(null);

  const { settings } = campaign;
  const mission = getMission(missionId);
  const ready = loadedId === missionId;
  const live = useRef({ campaign, missionId });
  useEffect(() => {
    live.current = { campaign, missionId };
  }, [campaign, missionId]);

  const notify = useCallback((text: string, tone: Notice["tone"]) => {
    noticeId.current += 1;
    const id = noticeId.current;
    setNotices((list) => [
      ...list.filter((entry) => entry.text !== text).slice(-2),
      { id, text, tone },
    ]);
    setTimeout(
      () => setNotices((list) => list.filter((entry) => entry.id !== id)),
      3800,
    );
  }, []);

  const onEvent = useCallback(
    (event: SimEvent) => {
      hud.current?.event(event);
      if (event.type === "message") notify(event.text, event.tone);
      else if (event.type === "pickup") notify(event.label, "info");
      else if (event.type === "checkpoint") notify("Checkpoint reached", "info");
    },
    [notify],
  );

  useEffect(() => {
    const element = canvas.current;
    const container = root.current;
    if (!element || !container) return;
    let created: IronVeilEngine | null = null;
    // Waiting one tick avoids building the renderer twice in Strict Mode.
    const timer = setTimeout(() => {
      try {
        created = new IronVeilEngine(
          element,
          {
            onPhase: setPhase,
            onProgress: setProgress,
            onHud: (frame) => hud.current?.update(frame),
            onEvent,
            onSubtitle: (speaker, text) => {
              setSubtitle({ speaker, text });
              if (subtitleTimer.current) clearTimeout(subtitleTimer.current);
              subtitleTimer.current = setTimeout(
                () => setSubtitle(null),
                1800 + text.length * 62,
              );
            },
            onAction: (action) => {
              if (action === "objectives") setExpanded((value) => !value);
            },
            onFinish: (result) => {
              const { campaign: current, missionId: id } = live.current;
              const difficulty =
                created?.sim?.difficulty.id ?? current.settings.difficulty;
              const reward = applyResult(current, id, result, difficulty);
              setCampaign(reward.campaign);
              setOutcome({ result, reward });
              if (result.won) setCheckpoint(null);
            },
            onCheckpoint: setCheckpoint,
            onContextLost: setContextLost,
          },
          live.current.campaign.settings,
        );
        created.resize(container.clientWidth, container.clientHeight);
        setEngine(created);
      } catch (error) {
        console.error("Iron Veil could not start", error);
        setFailed("graphics");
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
      if (subtitleTimer.current) clearTimeout(subtitleTimer.current);
    };
  }, [onEvent]);

  // Loads the chosen mission behind the menu.
  useEffect(() => {
    if (!engine) return;
    let current = true;
    engine
      .load(getMission(missionId))
      .then((done) => {
        if (done && current) setLoadedId(missionId);
      })
      .catch((error: unknown) => {
        console.error("Iron Veil could not load the mission", error);
        if (current) setFailed("files");
      });
    return () => {
      current = false;
    };
  }, [engine, missionId]);

  useEffect(() => engine?.applySettings(settings), [engine, settings]);

  const changeSettings = (next: GameSettings) =>
    setCampaign((current) => ({ ...current, settings: next }));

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

  function prepare() {
    setOutcome(null);
    setNotices([]);
    setSubtitle(null);
    setExpanded(false);
    setPausePage("menu");
    canvas.current?.focus();
    goFullscreen();
  }

  function start() {
    if (!engine || !ready) return;
    prepare();
    engine.begin(settings.difficulty, { extra: campaign.extra });
  }

  function continueGame() {
    if (!engine || !checkpoint) return;
    engine.audio.start();
    if (checkpoint.missionId !== loadedId) {
      setWaiting("continue");
      setMissionId(checkpoint.missionId);
      return;
    }
    prepare();
    engine.begin(checkpoint.difficulty, { snapshot: checkpoint });
  }

  // Continue was pressed before the map was ready.
  useEffect(() => {
    if (
      waiting !== "continue" ||
      !engine ||
      !checkpoint ||
      loadedId !== checkpoint.missionId
    )
      return;
    const timer = setTimeout(() => {
      setWaiting(null);
      engine.begin(checkpoint.difficulty, { snapshot: checkpoint });
    }, 0);
    return () => clearTimeout(timer);
  }, [checkpoint, engine, loadedId, waiting]);

  function openBriefing(id: string) {
    if (!engine) return;
    engine.audio.start();
    setOutcome(null);
    if (engine.phase !== "loading") engine.showMenu();
    setMissionId(id);
    setPage("briefing");
    const { brief } = getMission(id);
    engine.audio.stopSpeech();
    if (settings.speech) for (const text of brief) engine.audio.speak(text);
  }

  function openMenu() {
    setOutcome(null);
    setPage("main");
    engine?.showMenu();
  }

  function exit() {
    if (document.fullscreenElement)
      void document.exitFullscreen().catch(() => undefined);
    onExit();
  }

  if (failed)
    return (
      <div className="grid size-full place-content-center gap-4 bg-[#0b0f0d] p-6 text-center text-[#ece9dc]">
        <p className="font-display text-2xl font-black">
          {failed === "graphics"
            ? "3D graphics could not start"
            : "The mission could not load"}
        </p>
        <p className="mx-auto max-w-md text-sm leading-6 text-[#ece9dc]/75">
          {failed === "graphics"
            ? "This game needs WebGL 2. Turn on hardware acceleration in your browser settings, or open this page in an updated Chrome, Edge, Firefox, or Safari."
            : "Some game files did not arrive. Check your internet connection, go back, and start the game again."}
        </p>
        <div className="mx-auto grid w-64 gap-2">
          <MenuButton onClick={exit}>Back to the page</MenuButton>
        </div>
      </div>
    );

  const menuOpen = phase === "menu" || phase === "loading";
  const { sim } = engine ?? {};
  return (
    <div ref={root} className="relative size-full overflow-hidden bg-[#0b0f0d]">
      <canvas
        ref={canvas}
        tabIndex={-1}
        aria-label="Iron Veil game view"
        className={`absolute inset-0 block size-full touch-none outline-none transition-opacity duration-700 ${phase === "loading" ? "opacity-0" : "opacity-100"}`}
      />

      {(phase === "playing" || phase === "paused") && (
        <Hud ref={hud} touch={touch} expanded={expanded} />
      )}
      {phase === "playing" && touch && engine && (
        <TouchControls engine={engine} />
      )}

      {phase === "playing" && (
        <div
          aria-live="polite"
          className="pointer-events-none absolute inset-x-0 top-24 grid justify-items-center gap-1.5 px-6 text-center text-sm font-bold text-[#ece9dc]"
        >
          {notices.map((notice) => (
            <p
              key={notice.id}
              className={`rounded-sm px-3 py-1 ${notice.tone === "bad" ? "bg-[#9c2c1d]/90" : notice.tone === "good" ? "bg-amber-500 text-neutral-950" : "bg-[#0b0f0d]/70"}`}
            >
              {notice.text}
            </p>
          ))}
        </div>
      )}
      {settings.subtitles &&
        subtitle &&
        (phase === "playing" || phase === "paused") && (
          <p className="pointer-events-none absolute inset-x-0 bottom-[17%] mx-auto w-fit max-w-[min(38rem,80vw)] rounded-sm bg-[#0b0f0d]/70 px-3.5 py-1.5 text-center text-sm leading-6 text-[#ece9dc] sm:text-base">
            <span className="font-extrabold text-amber-400">
              {subtitle.speaker}:{" "}
            </span>
            {subtitle.text}
          </p>
        )}

      {menuOpen && page === "main" && !waiting && (
        <MainMenu
          campaign={campaign}
          checkpoint={checkpoint ? getMission(checkpoint.missionId).name : null}
          onContinue={continueGame}
          onNew={() => openBriefing(MISSIONS[0].id)}
          onMissions={() => setPage("missions")}
          onSettings={() => setPage("settings")}
          onExit={exit}
        />
      )}
      {menuOpen && page === "missions" && (
        <MissionList
          campaign={campaign}
          onPick={openBriefing}
          onBack={() => setPage("main")}
        />
      )}
      {menuOpen && page === "settings" && (
        <Screen label="Settings">
          <BackButton
            onClick={() => {
              setPage("main");
            }}
          />
          <h2 className="mb-7 font-display text-4xl font-black">Settings</h2>
          <SettingsPanel settings={settings} onChange={changeSettings} />
        </Screen>
      )}
      {menuOpen && page === "briefing" && (
        <Briefing
          mission={mission}
          campaign={campaign}
          difficulty={settings.difficulty}
          extra={campaign.extra}
          ready={ready && phase === "menu"}
          progress={progress}
          touch={touch}
          onDifficulty={(difficulty) =>
            changeSettings({ ...settings, difficulty })
          }
          onExtra={(extra) => setCampaign((current) => ({ ...current, extra }))}
          onStart={() => {
            engine?.audio.stopSpeech();
            start();
          }}
          onBack={() => {
            engine?.audio.stopSpeech();
            setPage("main");
          }}
        />
      )}

      {phase === "map" && sim && (
        <TacticalMap sim={sim} onClose={() => engine?.toggleMap()} />
      )}

      {phase === "paused" && !contextLost && (
        <Screen label="Paused">
          {pausePage === "settings" ? (
            <>
              <BackButton onClick={() => setPausePage("menu")} />
              <h2 className="mb-7 font-display text-4xl font-black">
                Settings
              </h2>
              <SettingsPanel
                settings={settings}
                onChange={changeSettings}
                inMission
              />
            </>
          ) : (
            <div className="my-auto grid gap-x-16 gap-y-8 lg:grid-cols-[20rem_1fr]">
              <div>
                <h2 className="font-display text-5xl font-black">Paused</h2>
                <div className="mt-7 grid gap-2">
                  <MenuButton
                    primary
                    autoFocus
                    onClick={() => engine?.resume()}
                  >
                    Resume
                  </MenuButton>
                  <MenuButton
                    onClick={() => {
                      prepare();
                      engine?.retry();
                    }}
                  >
                    Last checkpoint
                  </MenuButton>
                  <MenuButton onClick={start}>Restart mission</MenuButton>
                  <MenuButton onClick={() => setPausePage("settings")}>
                    Settings and keys
                  </MenuButton>
                  <MenuButton onClick={openMenu}>Main menu</MenuButton>
                </div>
              </div>
              <ul className="grid content-start gap-2.5 lg:mt-20">
                {sim?.objectives
                  .filter((entry) => entry.shown)
                  .map((entry) => (
                    <li
                      key={entry.id}
                      className={`flex items-baseline gap-3 ${entry.state === "open" ? "" : "opacity-60"}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`size-2.5 shrink-0 translate-y-px border-2 ${entry.state === "done" ? "border-amber-400 bg-amber-400" : "border-[#ece9dc]/50"}`}
                      />
                      <span>
                        {entry.text}
                        {entry.optional && " (optional)"}
                        {entry.state !== "open" && `: ${entry.state}`}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </Screen>
      )}

      {phase === "finished" && outcome && (
        <Results
          mission={mission}
          result={outcome.result}
          reward={outcome.reward}
          onNext={openBriefing}
          onRetry={() => {
            prepare();
            engine?.retry();
          }}
          onRestart={start}
          onMenu={openMenu}
        />
      )}

      {((phase === "loading" && page === "main") || waiting || contextLost) && (
        <div
          role="status"
          className="pointer-events-none absolute bottom-6 right-6 flex items-center gap-3 text-sm font-bold text-[#ece9dc]"
        >
          <LoaderCircle
            aria-hidden="true"
            className="animate-spin text-amber-400"
            size={22}
          />
          {contextLost
            ? "Restoring graphics…"
            : `Loading ${mission.name}, ${Math.round(progress * 100)}%`}
        </div>
      )}
    </div>
  );
}

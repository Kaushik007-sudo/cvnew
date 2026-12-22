"use client";

import {
  ChevronLeft,
  ChevronRight,
  Lock,
  Play,
  Star,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useEffect, useRef } from "react";
import {
  CARS,
  RANKS,
  TRACKS,
  type CarDefinition,
} from "@/lib/redline-reign/config";
import {
  isCarUnlocked,
  rankForXp,
  type GameProgress,
} from "@/lib/redline-reign/progress";
import { formatTime } from "./race-hud";

type RaceMenuProps = {
  progress: GameProgress;
  trackId: string;
  carId: string;
  sound: boolean;
  onTrack: (trackId: string) => void;
  onCar: (carId: string) => void;
  onSound: () => void;
  onStart: () => void;
  onExit: () => void;
};

export function Stars({ count, size = 14 }: { count: number; size?: number }) {
  return (
    <span
      className="inline-flex gap-0.5"
      role="img"
      aria-label={`${count} of 3 stars`}
    >
      {[1, 2, 3].map((star) => (
        <Star
          key={star}
          size={size}
          aria-hidden="true"
          className={star <= count ? "text-amber-300" : "text-white/30"}
          fill={star <= count ? "currentColor" : "none"}
        />
      ))}
    </span>
  );
}

function CarStats({ car }: { car: CarDefinition }) {
  const stats: Array<[string, number]> = [
    ["Speed", (car.topSpeed - 55) / 36],
    ["Acceleration", (car.acceleration - 10) / 14],
    ["Handling", (car.grip - 25) / 16],
    ["Nitro", (car.nitroPower - 0.6) / 0.65],
  ];
  return (
    <dl className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5 text-xs font-bold">
      {stats.map(([label, share]) => (
        <div key={label} className="contents">
          <dt className="text-white/65">{label}</dt>
          <dd className="h-1.5 overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-[width] duration-300"
              style={{ width: `${Math.round(share * 100)}%` }}
            />
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function RaceMenu({
  progress,
  trackId,
  carId,
  sound,
  onTrack,
  onCar,
  onSound,
  onStart,
  onExit,
}: RaceMenuProps) {
  const selectedCard = useRef<HTMLButtonElement>(null);
  const rank = rankForXp(progress.xp);
  const current = RANKS[rank - 1];
  const next = RANKS[rank];
  const rankShare = next
    ? (progress.xp - current.xp) / (next.xp - current.xp)
    : 1;
  const carIndex = Math.max(
    0,
    CARS.findIndex((car) => car.id === carId),
  );
  const car = CARS[carIndex];
  const carReady = isCarUnlocked(car.id, progress);
  const track = TRACKS.find((entry) => entry.id === trackId) ?? TRACKS[0];
  const stepCar = (step: number) =>
    onCar(CARS[(carIndex + step + CARS.length) % CARS.length].id);
  const iconButton =
    "grid size-10 shrink-0 place-items-center rounded-xl border border-white/15 bg-black/40 hover:bg-white/20";

  // On small screens the current level can start outside the visible strip.
  useEffect(() => {
    selectedCard.current?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  }, [track.id]);

  return (
    <div className="absolute inset-0 flex flex-col justify-between overflow-y-auto bg-[linear-gradient(180deg,rgb(3_6_14/0.72)_0%,transparent_30%,transparent_48%,rgb(3_6_14/0.88)_100%)] p-4 text-white [padding-bottom:max(1rem,env(safe-area-inset-bottom))] sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-black italic leading-none tracking-tight sm:text-4xl">
            VIOLET <span className="text-violet-400">VELOCITY</span>
          </h2>
          <div className="mt-3 w-52 sm:w-64">
            <p className="flex justify-between text-xs font-bold">
              <span>
                Rank {rank}: {current.title}
              </span>
              <span className="text-white/65">
                {next ? `${progress.xp}/${next.xp} XP` : `${progress.xp} XP`}
              </span>
            </p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-cyan-300"
                style={{ width: `${Math.round(rankShare * 100)}%` }}
              />
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onSound}
            aria-label={sound ? "Turn sound off" : "Turn sound on"}
            className={iconButton}
          >
            {sound ? <Volume2 size={19} /> : <VolumeX size={19} />}
          </button>
          <button
            type="button"
            onClick={onExit}
            aria-label="Exit game"
            className={iconButton}
          >
            <X size={20} />
          </button>
        </div>
      </div>

      <div className="mt-24 grid gap-4 landscape:mt-0 landscape:grid-cols-[minmax(0,1fr)_16rem] landscape:items-end lg:mt-0 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-end">
        <div className="min-w-0 max-lg:portrait:order-2">
          <p className="mb-2 text-sm font-bold">
            {track.name}{" "}
            <span className="font-medium text-white/70">
              {track.location}. {track.tagline}
            </span>
          </p>
          <ul className="flex snap-x gap-3 overflow-x-auto pb-2 [scrollbar-width:thin]">
            {TRACKS.map((entry) => {
              const locked = entry.level > progress.unlockedLevel;
              const record = progress.records[entry.id];
              const selected = entry.id === track.id;
              return (
                <li key={entry.id} className="snap-start">
                  <button
                    ref={selected ? selectedCard : undefined}
                    type="button"
                    disabled={locked}
                    aria-pressed={selected}
                    onClick={() => onTrack(entry.id)}
                    style={{ background: entry.card }}
                    className={`relative flex h-28 w-36 flex-col justify-between overflow-hidden rounded-xl border-2 p-3 text-left transition sm:h-32 sm:w-44 ${
                      selected
                        ? "border-white"
                        : "border-white/15 hover:border-white/60"
                    } disabled:cursor-not-allowed disabled:border-white/10`}
                  >
                    <span className="flex items-center justify-between text-xs font-black">
                      LEVEL {entry.level}
                      <Stars count={record?.stars ?? 0} size={12} />
                    </span>
                    <span>
                      <span className="block font-display text-base font-black leading-tight [text-shadow:0_1px_6px_rgb(0_0_0/0.8)] sm:text-lg">
                        {entry.name}
                      </span>
                      <span className="block text-xs font-bold text-white/90 [text-shadow:0_1px_4px_rgb(0_0_0/0.9)]">
                        {record?.bestLapMs
                          ? `Best lap ${formatTime(record.bestLapMs)}`
                          : `${entry.laps} laps`}
                      </span>
                    </span>
                    {locked && (
                      <span className="absolute inset-0 grid content-start justify-items-center gap-1 bg-black/65 pt-8 text-center text-xs font-bold">
                        <Lock size={16} aria-hidden="true" />
                        Top 3 in level {entry.level - 1}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="rounded-2xl border border-white/15 bg-black/50 p-4 max-lg:portrait:order-1">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => stepCar(-1)}
              aria-label="Previous car"
              className={iconButton}
            >
              <ChevronLeft size={20} />
            </button>
            <p className="text-center" aria-live="polite">
              <span className="block font-display text-xl font-black italic leading-tight">
                {car.name}
              </span>
              <span className="text-xs font-bold text-white/65">
                {car.className}
              </span>
            </p>
            <button
              type="button"
              onClick={() => stepCar(1)}
              aria-label="Next car"
              className={iconButton}
            >
              <ChevronRight size={20} />
            </button>
          </div>
          <div className="mt-3 [@media(max-height:480px)]:hidden">
            <CarStats car={car} />
          </div>
          <button
            type="button"
            onClick={onStart}
            disabled={!carReady}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3.5 font-display text-lg font-black italic hover:bg-violet-500 disabled:cursor-not-allowed disabled:bg-white/15 disabled:text-white/75"
          >
            {carReady ? (
              <>
                <Play size={18} fill="currentColor" aria-hidden="true" /> RACE
              </>
            ) : (
              <>
                <Lock size={17} aria-hidden="true" /> Reach rank{" "}
                {car.unlockRank}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

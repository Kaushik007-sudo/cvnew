import { CARS, RANKS, TRACKS } from "./config";

const STORAGE_KEY = "redline-reign-v1";

export type TrackRecord = {
  bestPosition: number;
  bestLapMs: number;
  stars: number;
};

export type GameProgress = {
  xp: number;
  /** Highest level the player may enter. */
  unlockedLevel: number;
  carId: string;
  records: Record<string, TrackRecord>;
};

export type RaceOutcome = {
  trackId: string;
  position: number;
  timeMs: number;
  bestLapMs: number;
  driftScore: number;
};

export type RaceReward = {
  progress: GameProgress;
  xpGained: number;
  stars: number;
  newRank: number | null;
  unlockedTrackId: string | null;
  unlockedCarIds: string[];
};

const POSITION_XP = [300, 220, 160, 90, 60, 40];

export function createProgress(): GameProgress {
  return { xp: 0, unlockedLevel: 1, carId: CARS[0].id, records: {} };
}

/** 1-based rank for an XP total. */
export function rankForXp(xp: number) {
  let rank = 1;
  RANKS.forEach((entry, index) => {
    if (xp >= entry.xp) rank = index + 1;
  });
  return rank;
}

export function isCarUnlocked(carId: string, progress: GameProgress) {
  const car = CARS.find((entry) => entry.id === carId);
  return Boolean(car && rankForXp(progress.xp) >= car.unlockRank);
}

function finiteNumber(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : fallback;
}

/** Turns anything read from storage into a valid save. */
export function parseProgress(raw: string | null): GameProgress {
  const progress = createProgress();
  if (!raw) return progress;

  try {
    const saved = JSON.parse(raw) as Partial<GameProgress> | null;
    if (!saved || typeof saved !== "object") return progress;

    progress.xp = Math.floor(finiteNumber(saved.xp, 0));
    progress.unlockedLevel = Math.min(
      TRACKS.length,
      Math.max(1, Math.floor(finiteNumber(saved.unlockedLevel, 1))),
    );
    for (const track of TRACKS) {
      const record = saved.records?.[track.id];
      if (!record) continue;
      progress.records[track.id] = {
        bestPosition: Math.max(1, finiteNumber(record.bestPosition, 6)),
        bestLapMs: finiteNumber(record.bestLapMs, 0),
        stars: Math.min(3, finiteNumber(record.stars, 0)),
      };
    }
    if (typeof saved.carId === "string" && isCarUnlocked(saved.carId, progress))
      progress.carId = saved.carId;
  } catch {
    return createProgress();
  }
  return progress;
}

export function loadProgress() {
  try {
    return parseProgress(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return createProgress();
  }
}

export function saveProgress(progress: GameProgress) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Private mode or full storage: the game still works for this visit.
  }
}

export function applyRaceOutcome(
  progress: GameProgress,
  outcome: RaceOutcome,
): RaceReward {
  const track = TRACKS.find((entry) => entry.id === outcome.trackId);
  if (!track) throw new Error(`Unknown track: ${outcome.trackId}`);

  const stars = Math.max(0, 4 - outcome.position);
  const base = POSITION_XP[outcome.position - 1] ?? 40;
  const xpGained =
    Math.round(base * (1 + (track.level - 1) * 0.25)) +
    Math.min(150, Math.round(outcome.driftScore / 20));

  const previousRank = rankForXp(progress.xp);
  const xp = progress.xp + xpGained;
  const rank = rankForXp(xp);
  const nextTrack = TRACKS.find((entry) => entry.level === track.level + 1);
  const unlocksNext =
    stars > 0 && nextTrack && progress.unlockedLevel < nextTrack.level;
  const old = progress.records[track.id];
  const lapTimes = [old?.bestLapMs ?? 0, outcome.bestLapMs].filter(Boolean);

  return {
    xpGained,
    stars,
    newRank: rank > previousRank ? rank : null,
    unlockedTrackId: unlocksNext ? nextTrack.id : null,
    unlockedCarIds: CARS.filter(
      (car) => car.unlockRank > previousRank && car.unlockRank <= rank,
    ).map((car) => car.id),
    progress: {
      ...progress,
      xp,
      unlockedLevel: unlocksNext ? nextTrack.level : progress.unlockedLevel,
      records: {
        ...progress.records,
        [track.id]: {
          bestPosition: Math.min(old?.bestPosition ?? 99, outcome.position),
          bestLapMs: lapTimes.length ? Math.min(...lapTimes) : 0,
          stars: Math.max(old?.stars ?? 0, stars),
        },
      },
    },
  };
}

import { MISSIONS } from "./missions";
import type { MissionResult } from "./state";
import type { DifficultyId, WeaponId } from "./weapons";

export type QualityId = "auto" | "low" | "medium" | "high";

export type GameSettings = {
  difficulty: DifficultyId;
  quality: QualityId;
  sensitivity: number;
  invertY: boolean;
  fov: number;
  volume: number;
  music: number;
  speech: boolean;
  subtitles: boolean;
  /** Aim with one press instead of holding. */
  toggleAim: boolean;
};

export const DEFAULT_SETTINGS: GameSettings = {
  difficulty: "normal",
  quality: "auto",
  sensitivity: 1,
  invertY: false,
  fov: 68,
  volume: 0.8,
  music: 0.5,
  speech: true,
  subtitles: true,
  toggleAim: false,
};

export type MissionRecord = {
  rating: number;
  time: number;
  difficulty: DifficultyId;
  optional: number;
};

export type Campaign = {
  xp: number;
  /** Highest mission number that may be played. */
  unlocked: number;
  weapons: WeaponId[];
  /** Weapon from the armoury to bring along. */
  extra: WeaponId | null;
  records: Record<string, MissionRecord>;
  settings: GameSettings;
};

export type Reward = {
  campaign: Campaign;
  xp: number;
  rating: number;
  lines: Array<{ text: string; xp: number }>;
  weapon: WeaponId | null;
  nextMission: string | null;
};

/** Nothing is saved on this site, so every mission is open from the start. */
export function createCampaign(): Campaign {
  return {
    xp: 0,
    unlocked: MISSIONS.length,
    weapons: [],
    extra: null,
    records: {},
    settings: { ...DEFAULT_SETTINGS },
  };
}

export const RATINGS = ["", "Completed", "Skilled", "Expert", "Ghost"];

/** Pays out a finished mission. Failed missions earn nothing. */
export function applyResult(
  campaign: Campaign,
  missionId: string,
  result: MissionResult,
  difficulty: DifficultyId,
): Reward {
  const mission = MISSIONS.find((entry) => entry.id === missionId);
  if (!mission || !result.won)
    return {
      campaign,
      xp: 0,
      rating: 0,
      lines: [],
      weapon: null,
      nextMission: null,
    };
  const { stats } = result;
  const optional = result.objectives.filter(
    (entry) => entry.optional && entry.done,
  ).length;
  const optionalTotal = result.objectives.filter(
    (entry) => entry.optional,
  ).length;
  const lines = [{ text: "Mission complete", xp: mission.xp }];
  if (optional)
    lines.push({
      text: `Optional objectives: ${optional}`,
      xp: optional * 150,
    });
  if (!stats.alarms) lines.push({ text: "No alarm raised", xp: 250 });
  if (!stats.spotted) lines.push({ text: "Never spotted", xp: 300 });
  if (stats.time < mission.parMinutes * 60)
    lines.push({ text: "Fast extraction", xp: 150 });
  if (stats.shots > 9 && stats.hits / stats.shots > 0.5)
    lines.push({ text: "Steady aim", xp: 100 });
  const scale = { easy: 0.75, normal: 1, hard: 1.5 }[difficulty];
  if (scale !== 1)
    for (const line of lines) line.xp = Math.round(line.xp * scale);
  const xp = lines.reduce((sum, line) => sum + line.xp, 0);
  const rating =
    1 +
    (optional * 2 >= optionalTotal && optional > 0 ? 1 : 0) +
    (stats.alarms === 0 ? 1 : 0) +
    (stats.spotted === 0 && optional === optionalTotal ? 1 : 0);
  const old = campaign.records[missionId];
  const weapon =
    mission.unlock && !campaign.weapons.includes(mission.unlock)
      ? mission.unlock
      : null;
  const next = MISSIONS.find((entry) => entry.number === mission.number + 1);
  return {
    xp,
    rating,
    lines,
    weapon,
    nextMission: next?.id ?? null,
    campaign: {
      ...campaign,
      xp: campaign.xp + xp,
      unlocked: Math.max(
        campaign.unlocked,
        Math.min(MISSIONS.length, mission.number + 1),
      ),
      weapons: weapon ? [...campaign.weapons, weapon] : campaign.weapons,
      records: {
        ...campaign.records,
        [missionId]: {
          rating: Math.max(rating, old?.rating ?? 0),
          time: old ? Math.min(old.time, stats.time) : stats.time,
          difficulty: old && old.rating > rating ? old.difficulty : difficulty,
          optional: Math.max(optional, old?.optional ?? 0),
        },
      },
    },
  };
}

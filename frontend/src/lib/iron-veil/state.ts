import type {
  CameraSpawn,
  Door,
  Interactive,
  LevelData,
  SearchlightSpawn,
  SoldierRole,
  SoldierSpawn,
  Vec3,
} from "./level";
import type { NavPoint } from "./nav";
import type { FireMode, WeaponId } from "./weapons";
import type { Simulation } from "./simulation";
import type { SurfaceKind } from "./world";

export type Stance = "stand" | "crouch" | "prone";

export const STANCE_HEIGHT: Record<Stance, number> = {
  stand: 1.78,
  crouch: 1.15,
  prone: 0.5,
};

export type WeaponState = {
  magazine: number;
  reserve: number;
  mode: FireMode;
};

export type PlayerInput = {
  /** -1 to 1. */
  forward: number;
  right: number;
  sprint: boolean;
  jump: boolean;
  fire: boolean;
  aim: boolean;
  use: boolean;
  heal: boolean;
  /** -1 left, 1 right. */
  lean: number;
};

export const IDLE_INPUT: PlayerInput = {
  forward: 0,
  right: 0,
  sprint: false,
  jump: false,
  fire: false,
  aim: false,
  use: false,
  heal: false,
  lean: 0,
};

export type Player = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** View direction. Yaw 0 looks along +z, and positive pitch looks up. */
  yaw: number;
  pitch: number;
  stance: Stance;
  /** Current height of the body, eased between stances. */
  height: number;
  lean: number;
  grounded: boolean;
  ladder: number | null;
  vault: { from: Vec3; to: Vec3; time: number; length: number } | null;
  health: number;
  armor: number;
  medkits: number;
  stamina: number;
  healTime: number;
  weapon: WeaponId;
  previousWeapon: WeaponId;
  weapons: Partial<Record<WeaponId, WeaponState>>;
  cooldown: number;
  burst: number;
  reload: number;
  reloadLength: number;
  /** Seconds left of putting one weapon away and drawing the next. */
  draw: number;
  aim: number;
  bloom: number;
  recoil: number;
  recoilSide: number;
  triggerHeld: boolean;
  melee: number;
  throwing: number;
  keys: string[];
  stepDistance: number;
  surface: SurfaceKind;
  /** 0 to 1: how lit the player is. */
  light: number;
  inWater: boolean;
  alive: boolean;
  nightVision: boolean;
  lastHurt: number;
};

export type SoldierMode =
  "post" | "curious" | "investigate" | "combat" | "search" | "alarm" | "dead";

export type Tactic = "hold" | "cover" | "push" | "flank" | "retreat";

export type Soldier = {
  id: number;
  role: SoldierRole;
  spawn: SoldierSpawn;
  tag?: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  /** Ground speed and direction of travel, for the walk animation. */
  speed: number;
  moveYaw: number;
  crouch: number;
  wantCrouch: boolean;
  health: number;
  weapon: WeaponId;
  ammo: number;
  reload: number;
  mode: SoldierMode;
  modeTime: number;
  tactic: Tactic;
  tacticTime: number;
  awareness: number;
  seesPlayer: boolean;
  seenFor: number;
  unseenFor: number;
  nextLook: number;
  lastKnown: (NavPoint & { time: number }) | null;
  path: NavPoint[];
  pathAt: number;
  goal: NavPoint | null;
  running: boolean;
  stuck: number;
  repath: number;
  patrolAt: number;
  wait: number;
  scan: number;
  /** Remaining rounds in this burst and the time to the next shot or burst. */
  burst: number;
  shotIn: number;
  react: number;
  flinch: number;
  hitYaw: number;
  shoutIn: number;
  grenadeIn: number;
  throwing: number;
  alarmId: string | null;
  searchPoints: NavPoint[];
  deadFor: number;
  deathStyle: number;
  /** Where the gun of a fallen soldier landed. */
  gunAt?: Vec3;
  found: boolean;
  carries?: string;
  looted: boolean;
  /** Raised once a soldier has seen trouble, and stays up. */
  wary: boolean;
};

export type DoorState = Door & {
  open: boolean;
  /** 0 closed to 1 open. */
  swing: number;
  /** Which way it swings, away from whoever opened it. */
  direction: 1 | -1;
  closeIn: number;
};

export type CameraState = CameraSpawn & {
  angle: number;
  time: number;
  alive: boolean;
  charge: number;
  seesPlayer: boolean;
};

export type SearchlightState = SearchlightSpawn & {
  angle: number;
  time: number;
  alive: boolean;
  target: Vec3;
  tracking: boolean;
};

export type InteractiveState = Interactive & {
  used: boolean;
  enabled: boolean;
};

export type Bullet = {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
  speed: number;
  damage: number;
  range: number;
  travelled: number;
  /** -1 for the player, otherwise the soldier's id. */
  owner: number;
  tracer: boolean;
  passed: number;
  whizzed: boolean;
};

export type Grenade = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fuse: number;
  owner: number;
  spin: number;
};

export type PlacedCharge = Vec3 & {
  nx: number;
  ny: number;
  nz: number;
  /** Seconds to the blast, or null while it waits for the detonator. */
  timer: number | null;
  tag?: string;
};

export type Helicopter = Vec3 & {
  yaw: number;
  state: "inbound" | "landed" | "leaving";
  time: number;
  landing: Vec3;
};

export type Companion = Vec3 & {
  yaw: number;
  speed: number;
  health: number;
  crouch: number;
  following: boolean;
  path: NavPoint[];
  pathAt: number;
  repath: number;
};

export type DroppedWeapon = Vec3 & {
  /** It is still falling out of the hands before this time. */
  landsAt?: number;
  weapon: WeaponId;
  rounds: number;
  yaw: number;
  taken: boolean;
};

export type SimEvent =
  | { type: "shot"; weapon: WeaponId; owner: number; at: Vec3; dir: Vec3 }
  | { type: "dryFire" }
  | {
      type: "reload";
      weapon: WeaponId;
      owner: number;
      at: Vec3;
      length: number;
    }
  | { type: "shell" }
  | { type: "draw"; weapon: WeaponId }
  | { type: "impact"; at: Vec3; normal: Vec3; surface: SurfaceKind }
  | { type: "blood"; at: Vec3; dir: Vec3 }
  | { type: "whiz"; at: Vec3 }
  | { type: "tracer"; from: Vec3; to: Vec3 }
  | {
      type: "step";
      at: Vec3;
      surface: SurfaceKind;
      loud: number;
      owner: number;
    }
  | { type: "land"; loud: number }
  | { type: "explosion"; at: Vec3; size: number }
  | { type: "glass"; at: Vec3; owner: string }
  | { type: "door"; at: Vec3; kind: Door["kind"]; open: boolean }
  | { type: "locked"; at: Vec3 }
  | { type: "voice"; at: Vec3; line: VoiceLine; soldier: number }
  | { type: "hitMarker"; kill: boolean; head: boolean }
  | { type: "hurt"; amount: number; yaw: number }
  | { type: "death"; at: Vec3 }
  | { type: "melee"; hit: boolean }
  | { type: "throw" }
  | { type: "bounce"; at: Vec3 }
  | { type: "pickup"; label: string }
  | { type: "heal" }
  | { type: "alarm"; on: boolean }
  | { type: "message"; text: string; tone: "info" | "good" | "bad" }
  | { type: "radio"; text: string; from: string }
  | { type: "objective"; id: string; state: "done" | "failed" | "new" }
  | { type: "checkpoint"; name: string }
  | { type: "removed"; owner: string }
  | { type: "thunder"; strength: number }
  | { type: "beep" }
  | { type: "splash"; at: Vec3 }
  | { type: "finished"; result: MissionResult };

export type VoiceLine =
  | "curious"
  | "contact"
  | "backup"
  | "search"
  | "lost"
  | "hurt"
  | "reloading"
  | "grenade"
  | "body"
  | "chat"
  | "allclear";

export type ObjectiveSpec = {
  id: string;
  text: string;
  optional?: boolean;
  /** Not listed until the script reveals it. */
  hidden?: boolean;
  /** Where the marker points. */
  target?: Vec3 | string;
};

export type ObjectiveState = ObjectiveSpec & {
  state: "open" | "done" | "failed";
  shown: boolean;
};

export type MissionStats = {
  time: number;
  shots: number;
  hits: number;
  headshots: number;
  kills: number;
  knifeKills: number;
  alarms: number;
  /** Times a soldier fully spotted the player. */
  spotted: number;
  damageTaken: number;
};

export type MissionResult = {
  won: boolean;
  reason: string;
  stats: MissionStats;
  objectives: Array<{
    id: string;
    text: string;
    optional: boolean;
    done: boolean;
  }>;
};

export type Weather = "clear" | "mist" | "rain" | "storm" | "snow";

export type Environment = {
  /** Shown on the briefing. */
  time: string;
  weather: Weather;
  sun: { azimuth: number; height: number; color: number; power: number };
  sky: {
    top: number;
    horizon: number;
    ground: number;
    cloud: number;
    cover: number;
    stars: number;
  };
  ambient: number;
  fog: { color: number; density: number };
  /** 0 pitch dark to 1 full day. Changes how far soldiers see. */
  daylight: number;
  exposure: number;
  /** Tint of the forest floor, for snow and dry ground. */
  ground?: { tint: number; snow: number };
};

export type MissionDefinition = {
  id: string;
  number: number;
  name: string;
  place: string;
  brief: string[];
  approaches: string[];
  env: Environment;
  objectives: ObjectiveSpec[];
  loadout: Array<{ weapon: WeaponId; rounds: number }>;
  armor: number;
  xp: number;
  /** Weapon added to the armoury when the mission is done. */
  unlock?: WeaponId;
  parMinutes: number;
  /** Slow camera moves behind the menu. */
  shots: Array<{
    from: [number, number, number];
    to: [number, number, number];
    look: [number, number, number];
  }>;
  build: () => LevelData;
  start?: (sim: Simulation) => void;
  tick?: (sim: Simulation, dt: number) => void;
  used?: (sim: Simulation, interactive: InteractiveState) => void;
  destroyed?: (sim: Simulation, owner: string) => void;
};

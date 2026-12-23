export type FireMode = "auto" | "burst" | "semi";

export type WeaponId =
  | "knife"
  | "p9s"
  | "vk74"
  | "mr4"
  | "kestrel"
  | "breacher"
  | "longbow"
  | "grenade"
  | "charge";

export type WeaponSlot = 1 | 2 | 3 | 4 | 5 | 6;

export type WeaponSpec = {
  id: WeaponId;
  name: string;
  kind: string;
  slot: WeaponSlot;
  damage: number;
  /** Pellets per shot. */
  pellets: number;
  /** Shots per minute. */
  rate: number;
  modes: FireMode[];
  magazine: number;
  /** Most spare rounds that can be carried. */
  reserve: number;
  /** Cone half-angle in degrees from the hip, and through the sights. */
  hip: number;
  aimed: number;
  /** Kick per shot in degrees: up, and sideways. */
  kick: number;
  sway: number;
  /** Muzzle speed in m/s. */
  speed: number;
  /** Damage starts to drop after this many metres. */
  range: number;
  /** How far soldiers hear a shot, in metres. */
  noise: number;
  reload: number;
  /** Extra seconds when the chamber is empty. */
  emptyReload: number;
  /** Field of view while aiming, in degrees. */
  aimFov: number;
  /** Seconds to bring the sights up. */
  aimTime: number;
  /** Walking speed multiplier. */
  weight: number;
  scope?: boolean;
  /** Loads one shell at a time. */
  shells?: boolean;
  bolt?: boolean;
};

/** Every weapon is invented for this game. Tune the gun play here. */
export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  knife: {
    id: "knife",
    name: "Combat knife",
    kind: "Knife",
    slot: 1,
    damage: 130,
    pellets: 1,
    rate: 85,
    modes: ["semi"],
    magazine: 0,
    reserve: 0,
    hip: 0,
    aimed: 0,
    kick: 0,
    sway: 0,
    speed: 0,
    range: 1.7,
    noise: 3,
    reload: 0,
    emptyReload: 0,
    aimFov: 70,
    aimTime: 0.2,
    weight: 1.06,
  },
  p9s: {
    id: "p9s",
    name: "P9-S",
    kind: "Silenced pistol",
    slot: 2,
    damage: 38,
    pellets: 1,
    rate: 330,
    modes: ["semi"],
    magazine: 15,
    reserve: 75,
    hip: 1.5,
    aimed: 0.28,
    kick: 1.25,
    sway: 0.4,
    speed: 330,
    range: 22,
    noise: 9,
    reload: 1.9,
    emptyReload: 0.35,
    aimFov: 42,
    aimTime: 0.16,
    weight: 1.04,
  },
  vk74: {
    id: "vk74",
    name: "VK-74",
    kind: "Assault rifle",
    slot: 3,
    damage: 42,
    pellets: 1,
    rate: 620,
    modes: ["auto", "semi"],
    magazine: 30,
    reserve: 180,
    hip: 2.5,
    aimed: 0.32,
    kick: 0.92,
    sway: 0.42,
    speed: 780,
    range: 70,
    noise: 105,
    reload: 2.5,
    emptyReload: 0.7,
    aimFov: 34,
    aimTime: 0.26,
    weight: 0.96,
  },
  mr4: {
    id: "mr4",
    name: "MR-4 SD",
    kind: "Silenced carbine",
    slot: 3,
    damage: 33,
    pellets: 1,
    rate: 760,
    modes: ["auto", "burst", "semi"],
    magazine: 30,
    reserve: 180,
    hip: 2.2,
    aimed: 0.24,
    kick: 0.66,
    sway: 0.28,
    speed: 620,
    range: 55,
    noise: 18,
    reload: 2.3,
    emptyReload: 0.6,
    aimFov: 30,
    aimTime: 0.23,
    weight: 0.98,
  },
  kestrel: {
    id: "kestrel",
    name: "Kestrel 9",
    kind: "Submachine gun",
    slot: 3,
    damage: 27,
    pellets: 1,
    rate: 880,
    modes: ["auto", "burst", "semi"],
    magazine: 32,
    reserve: 192,
    hip: 1.8,
    aimed: 0.5,
    kick: 0.5,
    sway: 0.36,
    speed: 400,
    range: 26,
    noise: 70,
    reload: 2.1,
    emptyReload: 0.5,
    aimFov: 36,
    aimTime: 0.19,
    weight: 1.02,
  },
  breacher: {
    id: "breacher",
    name: "Breacher 12",
    kind: "Shotgun",
    slot: 4,
    damage: 17,
    pellets: 9,
    rate: 72,
    modes: ["semi"],
    magazine: 7,
    reserve: 42,
    hip: 3.4,
    aimed: 2.3,
    kick: 4.2,
    sway: 1.1,
    speed: 420,
    range: 12,
    noise: 110,
    reload: 0.62,
    emptyReload: 0.5,
    aimFov: 44,
    aimTime: 0.24,
    weight: 0.97,
    shells: true,
  },
  longbow: {
    id: "longbow",
    name: "Longbow .338",
    kind: "Sniper rifle",
    slot: 5,
    damage: 145,
    pellets: 1,
    rate: 42,
    modes: ["semi"],
    magazine: 5,
    reserve: 30,
    hip: 5,
    aimed: 0.03,
    kick: 4.6,
    sway: 0.7,
    speed: 900,
    range: 300,
    noise: 140,
    reload: 3.2,
    emptyReload: 0.6,
    aimFov: 11,
    aimTime: 0.38,
    weight: 0.88,
    scope: true,
    bolt: true,
  },
  grenade: {
    id: "grenade",
    name: "F-2 grenade",
    kind: "Grenade",
    slot: 6,
    damage: 170,
    pellets: 1,
    rate: 40,
    modes: ["semi"],
    magazine: 1,
    reserve: 6,
    hip: 0,
    aimed: 0,
    kick: 0,
    sway: 0,
    speed: 17,
    range: 8,
    noise: 130,
    reload: 0.6,
    emptyReload: 0,
    aimFov: 66,
    aimTime: 0.2,
    weight: 1.02,
  },
  charge: {
    id: "charge",
    name: "C-4 charge",
    kind: "Explosive",
    slot: 6,
    damage: 420,
    pellets: 1,
    rate: 30,
    modes: ["semi"],
    magazine: 1,
    reserve: 4,
    hip: 0,
    aimed: 0,
    kick: 0,
    sway: 0,
    speed: 0,
    range: 11,
    noise: 180,
    reload: 0.6,
    emptyReload: 0,
    aimFov: 70,
    aimTime: 0.2,
    weight: 1,
  },
};

export type DifficultyId = "easy" | "normal" | "hard";

export type Difficulty = {
  id: DifficultyId;
  name: string;
  blurb: string;
  /** How fast soldiers notice things. */
  detection: number;
  sightRange: number;
  damage: number;
  /** Enemy aim error multiplier. */
  spread: number;
  /** Seconds before a soldier shoots at a new target. */
  reaction: number;
  /** Supplies picked up. */
  supplies: number;
  backup: number;
  medkits: number;
  /** Health slowly returns up to this value, at this speed per second. */
  recoverTo: number;
  recovery: number;
  /** How many soldiers may shoot at the player at the same time. */
  attackers: number;
  /** Length of the pause between two bursts. */
  pause: number;
  /** Most health that one bullet can take. */
  maxHit: number;
  soldierHealth: number;
  /** Chance of grenades. */
  grenades: number;
  /** How far a soldier calls others to a fight, in metres. */
  shout: number;
};

/** Measured with a simulated beginner. The three levels must stay clearly apart. */
export const DIFFICULTIES: Record<DifficultyId, Difficulty> = {
  easy: {
    id: "easy",
    name: "Easy",
    blurb:
      "Guards notice you late and miss often. Your health comes back, and there are plenty of supplies.",
    detection: 0.4,
    sightRange: 0.7,
    damage: 0.35,
    spread: 2,
    reaction: 1.4,
    supplies: 1.6,
    backup: 2,
    medkits: 5,
    recoverTo: 80,
    recovery: 7,
    attackers: 2,
    pause: 1.7,
    maxHit: 18,
    soldierHealth: 0.7,
    grenades: 0.2,
    shout: 14,
  },
  normal: {
    id: "normal",
    name: "Medium",
    blurb: "Fair fights. Use cover, stay quiet, and heal when it is calm.",
    detection: 0.75,
    sightRange: 0.9,
    damage: 0.6,
    spread: 1.35,
    reaction: 0.9,
    supplies: 1,
    backup: 4,
    medkits: 3,
    recoverTo: 45,
    recovery: 4,
    attackers: 3,
    pause: 1.25,
    maxHit: 45,
    soldierHealth: 0.9,
    grenades: 0.7,
    shout: 22,
  },
  hard: {
    id: "hard",
    name: "Hard",
    blurb:
      "Sharp guards who hit hard and attack together. Little ammunition, and extra patrols.",
    detection: 1.2,
    sightRange: 1.05,
    damage: 1,
    spread: 0.95,
    reaction: 0.6,
    supplies: 0.7,
    backup: 6,
    medkits: 2,
    recoverTo: 0,
    recovery: 0,
    attackers: 6,
    pause: 1,
    maxHit: 100,
    soldierHealth: 1,
    grenades: 1,
    shout: 30,
  },
};

export type RoleSpec = {
  name: string;
  health: number;
  /** Share of body damage that armour stops. */
  armor: number;
  helmet: boolean;
  weapon: WeaponId;
  /** Multipliers: aim error, sight range, walking speed. */
  spread: number;
  sight: number;
  speed: number;
  /** Chance to throw a grenade at a player who hides. */
  grenades: number;
  /** 0 holds back, 1 pushes forward. */
  nerve: number;
};

export const ROLES: Record<import("./level").SoldierRole, RoleSpec> = {
  guard: {
    name: "Security guard",
    health: 85,
    armor: 0,
    helmet: false,
    weapon: "kestrel",
    spread: 1.35,
    sight: 0.95,
    speed: 1,
    grenades: 0,
    nerve: 0.25,
  },
  soldier: {
    name: "Soldier",
    health: 100,
    armor: 0.2,
    helmet: true,
    weapon: "vk74",
    spread: 1.1,
    sight: 1,
    speed: 1,
    grenades: 0.35,
    nerve: 0.5,
  },
  sniper: {
    name: "Sniper",
    health: 90,
    armor: 0.1,
    helmet: false,
    weapon: "longbow",
    spread: 0.5,
    sight: 1.7,
    speed: 0.95,
    grenades: 0,
    nerve: 0,
  },
  leader: {
    name: "Patrol leader",
    health: 120,
    armor: 0.3,
    helmet: true,
    weapon: "vk74",
    spread: 0.95,
    sight: 1.15,
    speed: 1.05,
    grenades: 0.5,
    nerve: 0.6,
  },
  commando: {
    name: "Commando",
    health: 135,
    armor: 0.4,
    helmet: true,
    weapon: "mr4",
    spread: 0.72,
    sight: 1.25,
    speed: 1.15,
    grenades: 0.6,
    nerve: 0.85,
  },
  heavy: {
    name: "Heavy trooper",
    health: 230,
    armor: 0.62,
    helmet: true,
    weapon: "breacher",
    spread: 1.15,
    sight: 0.95,
    speed: 0.8,
    grenades: 0.2,
    nerve: 1,
  },
};

/** Slots hold one long gun of each kind, so picking up another swaps it. */
export const SLOT_LABELS: Record<WeaponSlot, string> = {
  1: "Knife",
  2: "Sidearm",
  3: "Rifle",
  4: "Shotgun",
  5: "Sniper",
  6: "Explosives",
};

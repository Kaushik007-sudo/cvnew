/** Static data for Violet Velocity: tracks (levels), cars, and driver ranks. */

export const GAME_NAME = "Violet Velocity";

export type SceneryKind = "city" | "coast" | "canyon" | "alpine" | "crown";

export type TrackEnvironment = {
  scenery: SceneryKind;
  night: boolean;
  wet: boolean;
  weather: "none" | "rain" | "snow";
  skyTop: number;
  skyHorizon: number;
  sunColor: number;
  sunIntensity: number;
  /** Direction towards the sun or moon (x, y, z). */
  sunDirection: [number, number, number];
  ambientSky: number;
  ambientGround: number;
  ambientIntensity: number;
  fogNear: number;
  fogFar: number;
  ground: number;
  verge: number;
  barrier: number;
  accents: [number, number, number];
  exposure: number;
};

export type TrackDefinition = {
  id: string;
  level: number;
  name: string;
  location: string;
  tagline: string;
  laps: number;
  /** Rival pace: 1 matches the best car on the ideal line. */
  rivalPace: number;
  roadHalfWidth: number;
  /** Control points: x, z, height. */
  points: Array<[number, number, number]>;
  /** Covered sections as fractions of the lap. */
  tunnels: Array<[number, number]>;
  /** CSS gradient for the level card. */
  card: string;
  environment: TrackEnvironment;
};

export type CarDefinition = {
  id: string;
  name: string;
  className: string;
  unlockRank: number;
  color: number;
  /** m/s */
  topSpeed: number;
  /** m/s² from standstill */
  acceleration: number;
  /** m/s² of cornering force */
  grip: number;
  nitroPower: number;
  shape: "tuner" | "muscle" | "gt" | "hyper";
};

export const TRACKS: TrackDefinition[] = [
  {
    id: "harbor-nights",
    level: 1,
    name: "Harbor Nights",
    location: "Port Meridian",
    tagline: "Neon docks, wide corners. Learn to fly.",
    laps: 2,
    rivalPace: 0.8,
    roadHalfWidth: 9.5,
    points: [
      [-420, -260, 0],
      [-120, -285, 0],
      [200, -260, 0],
      [400, -190, 1],
      [445, 20, 3],
      [330, 180, 4],
      [90, 160, 3],
      [-60, 230, 2],
      [-230, 330, 1],
      [-440, 270, 0],
      [-520, 40, 0],
    ],
    tunnels: [],
    card: "linear-gradient(135deg,#0b1030,#4a2fb0 55%,#3b9dff)",
    environment: {
      scenery: "city",
      night: true,
      wet: false,
      weather: "none",
      skyTop: 0x050817,
      skyHorizon: 0x2a2150,
      sunColor: 0x9db4ff,
      sunIntensity: 0.9,
      sunDirection: [-0.4, 0.75, 0.5],
      ambientSky: 0x7a86d8,
      ambientGround: 0x2a1c3c,
      ambientIntensity: 1.5,
      fogNear: 120,
      fogFar: 780,
      ground: 0x14161f,
      verge: 0x2b2e3b,
      barrier: 0x3c4152,
      accents: [0x8b5cff, 0x37e6e6, 0x3b9dff],
      exposure: 1.15,
    },
  },
  {
    id: "palm-coast",
    level: 2,
    name: "Palm Coast",
    location: "Isla Corallo",
    tagline: "Golden hour on an island ring road.",
    laps: 2,
    rivalPace: 0.85,
    roadHalfWidth: 9,
    points: [
      [-380, -300, 6],
      [-90, -350, 7],
      [180, -290, 10],
      [300, -150, 14],
      [480, -90, 16],
      [560, 90, 12],
      [420, 260, 8],
      [190, 230, 7],
      [30, 130, 10],
      [-130, 170, 12],
      [-210, 330, 9],
      [-410, 360, 6],
      [-540, 200, 5],
      [-500, -90, 5],
    ],
    tunnels: [],
    card: "linear-gradient(135deg,#1c3f77,#ff7a59 60%,#ffd27a)",
    environment: {
      scenery: "coast",
      night: false,
      wet: false,
      weather: "none",
      skyTop: 0x2f5fa8,
      skyHorizon: 0xffb27a,
      sunColor: 0xffc48a,
      sunIntensity: 3.4,
      sunDirection: [0.75, 0.32, 0.55],
      ambientSky: 0xa9c4ff,
      ambientGround: 0x8a6a50,
      ambientIntensity: 1.35,
      fogNear: 260,
      fogFar: 1500,
      ground: 0x6f9a4a,
      verge: 0xcdb48a,
      barrier: 0xe8e4da,
      accents: [0x7c5cff, 0x19b7c9, 0xffd166],
      exposure: 0.95,
    },
  },
  {
    id: "crimson-canyon",
    level: 3,
    name: "Crimson Canyon",
    location: "Red Mesa Desert",
    tagline: "High walls, blind crests, no mercy.",
    laps: 2,
    rivalPace: 0.89,
    roadHalfWidth: 8.5,
    points: [
      [-460, -120, 10],
      [-300, -290, 8],
      [-60, -300, 6],
      [80, -180, 12],
      [230, -90, 20],
      [390, -190, 26],
      [560, -90, 24],
      [560, 130, 16],
      [400, 260, 12],
      [200, 180, 18],
      [40, 100, 24],
      [-120, 180, 22],
      [-190, 340, 16],
      [-390, 340, 12],
      [-490, 150, 12],
    ],
    tunnels: [[0.44, 0.5]],
    card: "linear-gradient(135deg,#5b1a12,#c8492a 55%,#f5b26b)",
    environment: {
      scenery: "canyon",
      night: false,
      wet: false,
      weather: "none",
      skyTop: 0x3d7cc4,
      skyHorizon: 0xf3cfa4,
      sunColor: 0xfff0d6,
      sunIntensity: 3.6,
      sunDirection: [-0.5, 0.7, 0.35],
      ambientSky: 0xbcd4ff,
      ambientGround: 0xa65c3a,
      ambientIntensity: 1.3,
      fogNear: 260,
      fogFar: 1300,
      ground: 0xb5552f,
      verge: 0xc27a4c,
      barrier: 0xd9cbb8,
      accents: [0x6d4aff, 0xffc145, 0xffffff],
      exposure: 0.88,
    },
  },
  {
    id: "alpine-frost",
    level: 4,
    name: "Alpine Frost",
    location: "Mount Silvaren",
    tagline: "Snowfall, hairpins, and thin air.",
    laps: 2,
    rivalPace: 0.92,
    roadHalfWidth: 8.5,
    points: [
      [-430, -330, 5],
      [-160, -360, 8],
      [60, -290, 14],
      [140, -130, 22],
      [310, -90, 30],
      [420, -230, 36],
      [590, -200, 38],
      [620, 10, 34],
      [470, 140, 28],
      [470, 320, 22],
      [270, 390, 18],
      [130, 250, 20],
      [-20, 120, 22],
      [-180, 200, 18],
      [-270, 370, 12],
      [-480, 340, 8],
      [-540, 110, 6],
      [-420, -80, 5],
      [-540, -210, 4],
    ],
    tunnels: [[0.62, 0.68]],
    card: "linear-gradient(135deg,#1b3a5c,#6ea8d8 55%,#f2f8ff)",
    environment: {
      scenery: "alpine",
      night: false,
      wet: false,
      weather: "snow",
      skyTop: 0x3f77b5,
      skyHorizon: 0xb9cfe4,
      sunColor: 0xfff6e8,
      sunIntensity: 2.1,
      sunDirection: [0.6, 0.42, -0.5],
      ambientSky: 0xd9e8ff,
      ambientGround: 0x9fb2c8,
      ambientIntensity: 0.75,
      fogNear: 140,
      fogFar: 950,
      ground: 0xc9d8e6,
      verge: 0xc3d1de,
      barrier: 0x8b98a6,
      accents: [0x6d4aff, 0x1d7fd1, 0xffffff],
      exposure: 0.8,
    },
  },
  {
    id: "monsoon-metro",
    level: 5,
    name: "Monsoon Metro",
    location: "Kaveri City",
    tagline: "Rain-soaked streets under electric light.",
    laps: 3,
    rivalPace: 0.95,
    roadHalfWidth: 8.5,
    points: [
      [-400, -280, 0],
      [-130, -300, 0],
      [70, -240, 2],
      [110, -70, 5],
      [260, 10, 8],
      [420, -90, 8],
      [540, 30, 5],
      [470, 210, 2],
      [280, 260, 0],
      [110, 180, 0],
      [-30, 280, 0],
      [-200, 330, 0],
      [-310, 200, 0],
      [-250, 40, 1],
      [-370, -60, 1],
      [-500, -170, 0],
    ],
    tunnels: [[0.03, 0.09]],
    card: "linear-gradient(135deg,#04141c,#0b5563 55%,#2affc6)",
    environment: {
      scenery: "city",
      night: true,
      wet: true,
      weather: "rain",
      skyTop: 0x04090f,
      skyHorizon: 0x14323f,
      sunColor: 0x9fd8ff,
      sunIntensity: 0.8,
      sunDirection: [0.3, 0.8, -0.4],
      ambientSky: 0x6fa8c0,
      ambientGround: 0x14242c,
      ambientIntensity: 1.6,
      fogNear: 80,
      fogFar: 620,
      ground: 0x0e1418,
      verge: 0x222b32,
      barrier: 0x35424c,
      accents: [0x2affc6, 0x9b6bff, 0x4d7cff],
      exposure: 1.2,
    },
  },
  {
    id: "skyline-crown",
    level: 6,
    name: "Skyline Crown",
    location: "Above the clouds",
    tagline: "The final run. Only one leaves first.",
    laps: 3,
    rivalPace: 0.985,
    roadHalfWidth: 8.5,
    points: [
      [-460, -250, 40],
      [-200, -330, 44],
      [60, -260, 52],
      [190, -110, 60],
      [360, -180, 66],
      [540, -140, 64],
      [590, 50, 56],
      [450, 170, 50],
      [270, 120, 52],
      [130, 220, 56],
      [180, 380, 54],
      [20, 480, 48],
      [-150, 380, 44],
      [-140, 200, 46],
      [-300, 110, 48],
      [-450, 210, 44],
      [-590, 90, 40],
      [-570, -120, 38],
    ],
    tunnels: [],
    card: "linear-gradient(135deg,#1b0b3a,#8a2be2 50%,#ffb347)",
    environment: {
      scenery: "crown",
      night: true,
      wet: false,
      weather: "none",
      skyTop: 0x140a38,
      skyHorizon: 0xc2577f,
      sunColor: 0xffb08a,
      sunIntensity: 1.7,
      sunDirection: [0.2, 0.3, 0.9],
      ambientSky: 0xa58be8,
      ambientGround: 0x4b2a5c,
      ambientIntensity: 1.5,
      fogNear: 220,
      fogFar: 1200,
      ground: 0x6b3f78,
      verge: 0x2a2140,
      barrier: 0x3a2d5c,
      accents: [0xff5cc8, 0x8b5cff, 0x35e0ff],
      exposure: 1.05,
    },
  },
];

export const CARS: CarDefinition[] = [
  {
    id: "kestrel",
    name: "Kestrel S2",
    className: "Street tuner",
    unlockRank: 1,
    color: 0x9a3dff,
    topSpeed: 73,
    acceleration: 17,
    grip: 34,
    nitroPower: 1,
    shape: "tuner",
  },
  {
    id: "brute",
    name: "Brute 77",
    className: "Muscle",
    unlockRank: 2,
    color: 0xff2f92,
    topSpeed: 78,
    acceleration: 19,
    grip: 33,
    nitroPower: 1.05,
    shape: "muscle",
  },
  {
    id: "vanta",
    name: "Vanta GT",
    className: "Grand tourer",
    unlockRank: 4,
    color: 0xc4ccd6,
    topSpeed: 83,
    acceleration: 20,
    grip: 37,
    nitroPower: 1.1,
    shape: "gt",
  },
  {
    id: "seraph",
    name: "Seraph X1",
    className: "Hypercar",
    unlockRank: 6,
    color: 0x00bfd0,
    topSpeed: 89,
    acceleration: 23,
    grip: 40,
    nitroPower: 1.2,
    shape: "hyper",
  },
];

export const RIVALS = [
  { name: "Riya Blaze", color: 0xffc400, shape: "gt" },
  { name: "Kai Storm", color: 0x18c36b, shape: "tuner" },
  { name: "Vex", color: 0xff5a1f, shape: "hyper" },
  { name: "Nova Sen", color: 0xf2f4f8, shape: "muscle" },
  { name: "Duke Raven", color: 0x15171c, shape: "gt" },
] as const;

export const RANKS = [
  { title: "Rookie", xp: 0 },
  { title: "Street Racer", xp: 300 },
  { title: "Night Runner", xp: 800 },
  { title: "Contender", xp: 1500 },
  { title: "Pro Driver", xp: 2500 },
  { title: "Elite", xp: 3800 },
  { title: "Legend", xp: 5500 },
  { title: "Velocity Royalty", xp: 8000 },
] as const;

export function getTrack(id: string) {
  return TRACKS.find((track) => track.id === id) ?? TRACKS[0];
}

export function getCar(id: string) {
  return CARS.find((car) => car.id === id) ?? CARS[0];
}

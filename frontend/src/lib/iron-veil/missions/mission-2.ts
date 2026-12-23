import { LevelBuilder, seeded } from "../builder";
import type { MissionDefinition } from "../state";
import {
  helicopterExit,
  patrol,
  post,
  reach,
  runCountdown,
  watchQuiet,
} from "./scripts";
import {
  furnishOffice,
  hills,
  pathDistance,
  rectDistance,
  smooth,
  terrainFrom,
} from "./shared";
import { barracks, clutter, hut, item, mainGate } from "./templates";

const TOP = 26;
const BASE: [number, number, number, number] = [-40, -70, 58, 12];
const ROAD: Array<[number, number]> = [
  [30, 12],
  [30, 28],
  [58, 52],
  [22, 78],
  [66, 104],
  [52, 150],
];
const TRAIL: Array<[number, number]> = [
  [-74, 116],
  [-88, 72],
  [-76, 24],
  [-60, -10],
  [-52, -40],
  [-60, -78],
  [-86, -100],
];
const LANDING = { x: -90, z: -104 };

const rise = (z: number) => 4 + (TOP - 4) * (1 - smooth(6, 118, z));

function build() {
  const terrain = terrainFrom({
    half: 150,
    base: (x, z) =>
      rise(z) +
      hills(x, z + 30, 38, 4.2) +
      Math.max(0, x - 66) * 0.42 -
      smooth(-66, -110, x) * 5,
    rim: { from: 116, height: 38 },
    roads: [{ points: ROAD, width: 7, blend: 10, y: (_x, z) => rise(z) }],
    pads: [
      { rect: BASE, y: TOP, blend: 15 },
      {
        rect: [LANDING.x - 12, LANDING.z - 12, LANDING.x + 12, LANDING.z + 12],
        y: 23,
        blend: 16,
      },
      { rect: [-80, 111, -68, 121], y: 5, blend: 12 },
    ],
  });
  const b = new LevelBuilder(terrain);
  const random = seeded(207);
  const { level } = b;
  const y = TOP;
  const in1 = y + 0.1;
  const in2 = y + 3.3;

  level.start = { x: -74, z: 116, yaw: 2.75 };
  level.labels = [
    { x: 20, z: -38, text: "Control" },
    { x: -18, z: -50, text: "Radar" },
    { x: -22, z: -8, text: "Barracks" },
    { x: 46, z: -18, text: "Generator" },
    { x: 6, z: -8, text: "Duty office" },
    { x: LANDING.x, z: LANDING.z, text: "Extraction" },
  ];
  level.paint.push(
    { layer: "soil", kind: "path", points: TRAIL, width: 1.8, soft: 1.4 },
    { layer: "gravel", kind: "path", points: ROAD, width: 8, soft: 1.6 },
    {
      layer: "gravel",
      kind: "rect",
      x0: -38,
      z0: -68,
      x1: 56,
      z1: 10,
      soft: 3,
    },
    {
      layer: "asphalt",
      kind: "rect",
      x0: 22,
      z0: -28,
      x1: 38,
      z1: 11,
      soft: 0.5,
    },
    {
      layer: "asphalt",
      kind: "rect",
      x0: -6,
      z0: -28,
      x1: 40,
      z1: -20,
      soft: 0.5,
    },
    {
      layer: "gravel",
      kind: "rect",
      x0: LANDING.x - 8,
      z0: LANDING.z - 8,
      x1: LANDING.x + 8,
      z1: LANDING.z + 8,
      soft: 3,
    },
  );

  // Fence around the summit. One panel on the west side can be cut.
  b.fence(-40, -70, 58, -70);
  b.fence(58, -70, 58, 12);
  b.fence(-40, 12, 24.4, 12);
  b.fence(35.6, 12, 58, 12);
  b.fence(-40, -70, -40, -41.2);
  b.fence(-40, -41.2, -40, -38.6, { id: "cut" });
  b.fence(-40, -38.6, -40, 12);
  for (const x of [24.4, 35.6])
    b.box("concrete", x, y - 0.5, 12, 0.6, 3.6, 0.6, { color: 0xb5b3a7 });
  mainGate(b, 30, 12, y);
  hut(b, 40, 15.6, { y, door: "w", id: "gate-hut", w: 5, d: 4.4, desk: true });
  b.prop("sandbags", 23, 16.4, { y });
  b.prop("barrierBlock", 27.6, 24.5);
  b.prop("hedgehog", 35.4, 23.4);
  b.prop("signBoard", 23.2, 13.4, { y, text: "MILITARY ZONE" });

  // Control building
  b.building({
    x: 20,
    z: -38,
    y,
    w: 24,
    d: 13,
    floors: 2,
    wall: "concrete",
    color: 0xbfc2bf,
    inside: 0xcfd4d2,
    trim: 0x3e4a52,
    dado: 0x7e93a0,
    doors: [
      { side: "s", at: 0, width: 2, height: 2.3, id: "ctl-front" },
      { side: "e", at: 3.6, id: "ctl-side" },
      { side: "n", at: -8, id: "ctl-back" },
    ],
    windows: [
      ...[-9, -5.4, 5.4, 9].map((at) => ({ side: "s" as const, at })),
      ...[-9, -5.4, 1.4, 5.4, 9].map((at) => ({
        side: "s" as const,
        at,
        floor: 1,
      })),
      ...[-2, 3].map((at) => ({ side: "n" as const, at, bars: true })),
      ...[-8, -3, 5].map((at) => ({ side: "n" as const, at, floor: 1 })),
      { side: "w", at: 0, floor: 1 },
    ],
    rooms: [
      { axis: "x", at: 1.2, from: -11.7, to: -2, doors: [{ at: -7 }] },
      { axis: "x", at: 1.2, from: 2, to: 11.7, doors: [{ at: 6 }] },
      { axis: "z", at: -2, from: 1.2, to: 6.2 },
      { axis: "z", at: 2, from: 1.2, to: 6.2 },
      {
        axis: "x",
        at: -1.2,
        from: -11.7,
        to: 6.5,
        doors: [{ at: -8 }, { at: 1 }],
      },
      { axis: "z", at: -4, from: -6.2, to: -1.2 },
      {
        axis: "z",
        at: 6.5,
        from: -6.2,
        to: -1.2,
        doors: [{ at: -3.6, open: true }],
      },
      {
        axis: "x",
        at: 1.2,
        from: -11.7,
        to: 11.7,
        floor: 1,
        doors: [
          { at: -7 },
          { at: 4, id: "signals", key: "signals key card", kind: "steel" },
        ],
      },
      { axis: "z", at: -1, from: 1.2, to: 6.2, floor: 1 },
      {
        axis: "x",
        at: -1.2,
        from: -11.7,
        to: 4,
        floor: 1,
        doors: [{ at: -6 }],
      },
      { axis: "z", at: 4, from: -6.2, to: -1.2, floor: 1 },
    ],
    stairs: [{ x: 11, z: -0.2, dir: "n", width: 1.3 }],
  });
  // Ground floor
  furnishOffice(b, 11.4, -34.2, 1, in1);
  furnishOffice(b, 15, -34.2, 1, in1);
  b.prop("cabinet", 9, -32.1, { y: in1, turn: 2 });
  b.prop("mapBoard", 8.6, -34.4, { y: in1, turn: 1 });
  b.prop("table", 27, -34, { y: in1 });
  b.prop("bench", 27, -33, { y: in1 });
  b.prop("bench", 27, -35, { y: in1 });
  b.prop("locker", 23.2, -32.2, { y: in1, turn: 2 });
  b.prop("locker", 24.2, -32.2, { y: in1, turn: 2 });
  for (const x of [17.4, 18.3, 19.2, 22.6, 23.5])
    b.prop("serverRack", x, -43.6, { y: in1 });
  b.prop("shelf", 10, -43.8, { y: in1 });
  for (const [x, z] of [
    [13, -34.4],
    [20, -34],
    [27, -34],
    [12, -41.6],
    [21, -41.6],
    [14, -38],
    [26, -38],
    [29, -41],
  ])
    b.ceilingLamp(x, in1 + 2.86, z, 7, 0xe8f0ff);
  // Upper floor: signals room behind the locked door
  b.prop("screenWall", 26, -32.05, { y: in2, turn: 2 });
  b.prop("consoleBank", 22.4, -32.4, { y: in2, turn: 2 });
  b.prop("consoleBank", 26, -34, { y: in2, turn: 2 });
  b.prop("officeChair", 26, -35, { y: in2 });
  for (const z of [-33, -34])
    b.prop("serverRack", 31.2, z, { y: in2, turn: 3 });
  furnishOffice(b, 12.6, -34, 1, in2);
  b.prop("sofa", 16.6, -32.2, { y: in2, turn: 2 });
  for (const x of [10.6, 13.2, 21]) b.prop("bed", x, -43, { y: in2 });
  b.prop("table", 17, -41.6, { y: in2 });
  for (const [x, z] of [
    [13, -34.4],
    [21.6, -34.6],
    [28, -34.6],
    [14, -41.6],
    [20, -41.6],
    [15, -38],
    [26, -39],
  ])
    b.ceilingLamp(x, in2 + 3.1, z, 7, 0xe8f0ff);
  item(b, "signals-terminal", "terminal", 26, in2 + 1.1, -34.2, "n", {
    label: "Shut down enemy signals",
    hold: 6,
  });
  item(b, "flight-plan", "evidence", 12.6, in2 + 0.86, -34, "e", {
    label: "Take flight schedule",
    hold: 0.5,
    item: "Flight schedule",
  });
  item(b, "ctl-alarm", "alarm", 17.86, in1 + 1.4, -33.4, "e");
  item(b, "ctl-ammo", "ammo", 10, in1 + 1.1, -43.6, "s");
  item(b, "ctl-armor", "armor", 21, in2 + 0.7, -42.6, "s");
  b.prop("satDish", 12, -36, { y: y + 6.8 });
  b.prop("satDish", 15, -42, { y: y + 6.8, turn: 1 });
  b.prop("airUnit", 26, -41, { y: y + 6.8 });
  b.ladder(7.7, -40, y, y + 6.9, "e");

  // Main radar on its bunker
  b.building({
    x: -18,
    z: -50,
    y,
    w: 10,
    d: 10,
    storey: 4.2,
    wall: "concrete",
    color: 0xb9bcb8,
    floorMat: "slab",
    parapet: false,
    doors: [{ side: "e", at: 2, id: "radar" }],
    windows: [{ side: "s", at: 0, bars: true }],
  });
  b.prop("radarDish", -18, -50, {
    y: y + 4.55,
    turn: 0,
    scale: 1.35,
    id: "main-radar",
  });
  b.prop("consoleBank", -18, -54.2, { y: in1 });
  b.prop("serverRack", -21, -54, { y: in1 });
  b.prop("serverRack", -22, -54, { y: in1 });
  b.prop("pipeRun", -22.4, -49.4, { y: in1 });
  b.ceilingLamp(-18, y + 4, -50, 10, 0xe8f0ff);
  b.ladder(-23.35, -52, y, y + 4.6, "e");
  item(b, "radar-charge", "plantCharge", -13.4, y + 1.2, -51.4, "e", {
    label: "Plant charge on the radar bunker",
    hold: 3,
  });
  b.prop("radarDish", 46, -56, { y, scale: 0.8, turn: 1 });

  // Duty office: the signals key card is kept here
  b.building({
    x: 6,
    z: -8,
    y,
    w: 10,
    d: 7,
    wall: "brick",
    color: 0xb4aea8,
    inside: 0xcfd0c4,
    doors: [
      { side: "e", at: 1.6, id: "duty" },
      { side: "n", at: -3, id: "duty-back" },
    ],
    windows: [
      { side: "s", at: -2 },
      { side: "s", at: 2 },
      { side: "e", at: -1.4 },
    ],
    rooms: [{ axis: "z", at: -1.2, from: -3.2, to: 3.2, doors: [{ at: 1.2 }] }],
  });
  b.prop("consoleBank", 7.8, -10.8, { y: in1 });
  b.prop("officeChair", 7.8, -9.7, { y: in1, turn: 2 });
  furnishOffice(b, 2.8, -9.4, 1, in1);
  b.prop("locker", 1.6, -5.1, { y: in1, turn: 2 });
  b.ceilingLamp(8, y + 3, -8, 7);
  b.ceilingLamp(2.6, y + 3, -8, 6);
  item(b, "signals-card", "keycard", 2.8, y + 0.92, -9.1, "e", {
    label: "Take signals key card",
    hold: 0,
    item: "signals key card",
  });
  item(b, "camera-terminal", "terminal", 7.8, y + 1.25, -10.6, "s", {
    label: "Shut down cameras",
    hold: 3,
  });

  // Generator house: switching it off puts the summit in the dark
  b.building({
    x: 46,
    z: -18,
    y,
    w: 10,
    d: 8,
    wall: "corrugated",
    color: 0x7f8c93,
    storey: 3.6,
    floorMat: "slab",
    dado: null,
    doors: [
      { side: "w", at: 1.6, id: "gen" },
      { side: "s", at: -2, id: "gen-back" },
    ],
    windows: [{ side: "n", at: 0, sill: 1.6, height: 0.9 }],
  });
  b.prop("generator", 48, -18.6, { y: in1 });
  b.prop("generator", 45.4, -18.6, { y: in1 });
  b.prop("transformer", 53.6, -18, { y });
  b.prop("fuelTank", 46, -26.5, { y, turn: 1 });
  b.ceilingLamp(45, y + 3.4, -16.4, 9);
  item(b, "power", "valve", 50.68, y + 1.35, -16.2, "w", {
    label: "Switch off the generator",
    hold: 2.5,
  });
  b.box("metal", 50.6, y + 0.9, -16.2, 0.18, 0.9, 0.6, {
    color: 0x8c2a1e,
    block: false,
  });

  barracks(b, -22, -8, { y, id: "bar", color: 0x7d8a8e, roofColor: 0x5c676b });
  hut(b, 0, -62, {
    y,
    door: "s",
    id: "store",
    w: 8,
    windows: false,
    wall: "concrete",
  });
  b.prop("ammoCrate", -2.4, -63.6, { y: in1 });
  b.prop("ammoCrate", 2.4, -63.6, { y: in1 });
  b.prop("shelf", 0, -63.9, { y: in1 });
  item(b, "store-charges", "charges", -2.4, y + 0.65, -63.5, "s");
  item(b, "store-ammo", "ammo", 2.4, y + 0.65, -63.5, "s");
  item(b, "store-grenades", "grenades", 0, y + 1.1, -63.6, "s");
  item(b, "fence-west", "fenceCut", -40, y + 0.95, -39.9, "w", {
    label: "Cut fence",
    hold: 4,
    item: "fence-cut",
  });

  // Yard
  b.prop("radioMast", 34, -60, { y });
  b.prop("helicopter", 48, -40, { y, turn: 1 });
  b.prop("truck", 18, 5, { y, turn: 1 });
  b.prop("jeep", 42, 4, { y, turn: 0 });
  b.prop("jeep", 46, 4, { y, turn: 2 });
  b.prop("flagpole", 13, -26, { y });
  b.prop("loudspeaker", -4, -20, { y });
  for (const [x, z, turn] of [
    [21, -14, 1],
    [40.6, -8, 3],
    [-6, -30, 0],
    [2, 5, 0],
    [-32, -24, 1],
    [30, -52, 0],
    [-6, -44, 3],
  ] as const)
    b.lampPost(x, z, turn, 30, 0xffe0b0);
  b.tower(-35.5, 7.5, "e", { searchlight: 0.7 });
  b.tower(53.5, -65.5, "w", {
    searchlight: 2.7,
    soldier: { role: "sniper" },
  });
  b.tower(53.5, 7.5, "w", { searchlight: 0.2, soldier: { minDifficulty: 1 } });
  level.cameras.push(
    {
      id: "cam-gate",
      x: 24.4,
      y: y + 3.5,
      z: 11.4,
      yaw: 2.6,
      sweep: 0.9,
      range: 22,
    },
    {
      id: "cam-ctl",
      x: 20,
      y: y + 3.7,
      z: -31.2,
      yaw: 0,
      sweep: 1.1,
      range: 20,
    },
    {
      id: "cam-radar",
      x: -13.2,
      y: y + 3.8,
      z: -45.4,
      yaw: 1.2,
      sweep: 0.8,
      range: 17,
    },
  );

  // Soldiers
  post(b, "guard", 34.6, 16.4, 0);
  post(b, "guard", 27, 9.4, 0.2);
  post(b, "guard", 7.6, -9, Math.PI, { y: in1 });
  post(b, "soldier", 26, -35.6, 0, { y: in2 });
  post(b, "guard", 20, -41, 0, { y: in1 });
  post(b, "soldier", -24, -8, 0.4, { y: in1 });
  post(b, "guard", 43.6, -15.6, -1.5, { y: in1 });
  patrol(
    b,
    "guard",
    [
      [11, -38, 4],
      [28.6, -37.6, 4],
    ],
    { y: in1 },
  );
  patrol(
    b,
    "soldier",
    [
      [10, -38, 4],
      [27, -38, 3],
    ],
    { y: in2, minDifficulty: 1 },
  );
  patrol(b, "leader", [
    [30, 6, 3],
    [30, -24, 2],
    [2, -24, 4],
    [30, -24],
  ]);
  patrol(b, "soldier", [
    [-33, 3, 3],
    [-7, 3, 2],
    [14, -1, 3],
    [-7, 3],
  ]);
  patrol(b, "soldier", [
    [-30, -20, 3],
    [-30, -60, 4],
    [-8, -58, 3],
    [-8, -34, 2],
  ]);
  patrol(b, "guard", [
    [38, -30, 3],
    [38, -52, 3],
    [18, -52, 3],
    [38, -52],
  ]);
  patrol(b, "soldier", [
    [54, -8, 3],
    [54, -30, 2],
    [40, -28, 3],
    [40, -10, 2],
  ]);
  patrol(
    b,
    "guard",
    [
      [-34, -30, 5],
      [-36, -56, 4],
    ],
    { minDifficulty: 1 },
  );
  patrol(b, "soldier", [
    [34, 40, 3],
    [52, 54, 4],
    [30, 26, 3],
  ]);
  patrol(
    b,
    "commando",
    [
      [-54, -30, 4],
      [-64, -76, 5],
    ],
    { minDifficulty: 2 },
  );
  clutter(b, random, [-36, -66, 54, 8], 30, {
    y,
    keep: (x, z) =>
      (x > 24 && x < 36 && z > -28) || Math.hypot(x - 48, z + 40) < 12,
  });

  level.reinforcements = [
    { x: 30, z: 34 },
    { x: -34, z: -2 },
    { x: 52, z: -60 },
  ];
  level.zones = [{ id: "station", x0: -39.4, z0: -69.4, x1: 57.4, z1: 11.4 }];

  const near = (x: number, z: number) =>
    rectDistance(x, z, BASE) < 7 ||
    pathDistance(x, z, ROAD) < 7 ||
    pathDistance(x, z, TRAIL) < 2.4 ||
    Math.hypot(x - LANDING.x, z - LANDING.z) < 19 ||
    Math.hypot(x - level.start.x, z - level.start.z) < 5;
  b.forest({
    random,
    count: 720,
    half: 144,
    clear: near,
    // Trees thin out towards the summit.
    density: (_x, z) => 0.25 + 0.75 * smooth(-20, 90, z),
  });
  b.rocks({
    random,
    count: 300,
    half: 140,
    clear: (x, z) =>
      rectDistance(x, z, BASE) < 4 ||
      pathDistance(x, z, ROAD) < 6 ||
      pathDistance(x, z, TRAIL) < 2.4 ||
      Math.hypot(x - LANDING.x, z - LANDING.z) < 13,
  });
  return level;
}

export const mission2: MissionDefinition = {
  id: "radar-station",
  number: 2,
  name: "Radar Station",
  place: "Mount Orlen, 1,900 m",
  brief: [
    "The files from Karsk show that every border unit talks through one station: the radar on Mount Orlen. While it works, nothing of ours can fly in the valley.",
    "Get onto the summit and shut the signals room down. It is on the upper floor of the control building, behind a door that needs a signals key card.",
    "Snow is moving in and will hide you, but not for long. A helicopter will set down on the shelf north-west of the station once the radar is blind.",
  ],
  approaches: [
    "West trail: a goat path climbs to a fence panel that can be cut.",
    "Main road: short, but it leads straight to the gate and a searchlight.",
    "Generator house: switch it off, and lamps and cameras go dark.",
  ],
  env: {
    time: "16:50, snowfall",
    weather: "snow",
    sun: { azimuth: 4.2, height: 0.24, color: 0xcfd8ea, power: 1.5 },
    sky: {
      top: 0x5d6f86,
      horizon: 0xaab6c6,
      ground: 0x8a93a0,
      cloud: 0xb9c3d0,
      cover: 0.86,
      stars: 0,
    },
    ambient: 0.92,
    fog: { color: 0x9aa7b8, density: 0.0088 },
    daylight: 0.6,
    exposure: 1.25,
    ground: { tint: 0xd8dde6, snow: 1 },
  },
  objectives: [
    {
      id: "enter",
      text: "Get inside the radar station",
      target: { x: -39, y: 27, z: -39.9 },
    },
    {
      id: "card",
      text: "Take the signals key card from the duty office",
      target: "signals-card",
    },
    {
      id: "signals",
      text: "Shut down the signals room",
      target: "signals-terminal",
    },
    {
      id: "leave",
      text: "Reach the helicopter on the north-west shelf",
      hidden: true,
      target: { x: LANDING.x, y: 25, z: LANDING.z },
    },
    {
      id: "radar",
      text: "Blow up the main radar",
      optional: true,
      target: "radar-charge",
    },
    {
      id: "flights",
      text: "Take the flight schedule",
      optional: true,
      target: "flight-plan",
    },
    { id: "quiet", text: "Finish without an alarm", optional: true },
  ],
  loadout: [
    { weapon: "mr4", rounds: 90 },
    { weapon: "p9s", rounds: 45 },
    { weapon: "grenade", rounds: 2 },
  ],
  armor: 50,
  xp: 1200,
  unlock: "breacher",
  parMinutes: 14,
  shots: [
    { from: [-58, 34, 14], to: [-50, 34, 22], look: [4, 29, -34] },
    { from: [-2, 27.6, -30], to: [2, 27.8, -34], look: [-18, 33, -50] },
    { from: [66, 36, -76], to: [58, 36, -80], look: [6, 28, -30] },
    { from: [36, 19, 58], to: [40, 20, 52], look: [30, 27, 12] },
  ],
  build,
  start: (sim) => {
    sim.later(2.5, () =>
      sim.radio(
        "Ghost, the trail in front of you goes up the west side. The road is watched.",
      ),
    );
    sim.later(11, () =>
      sim.radio(
        "The duty office is the brick hut in the yard. The key card for the signals room is kept there.",
      ),
    );
  },
  used: (sim, entry) => {
    if (entry.id === "signals-card") {
      sim.complete("card");
      sim.radio(
        "That opens the signals room, upstairs in the control building.",
      );
      sim.checkpoint("Signals key card");
    }
    if (entry.id === "camera-terminal") {
      sim.disableCameras();
      sim.message("Cameras are off", "good");
    }
    if (entry.id === "power") {
      sim.flags.powerOff = 1;
      sim.message("The station is dark", "good");
      sim.radio("Lights are out. Use your night vision.");
    }
    if (entry.id === "flight-plan") sim.complete("flights");
    if (entry.id === "radar-charge") {
      sim.flags.countdown = 25;
      sim.message("25 seconds. Move away from the radar");
    }
    if (entry.id === "signals-terminal") {
      sim.complete("signals");
      sim.reveal("leave");
      sim.radio(
        "Their network just went quiet. Come out through the west fence and follow the trail north to the shelf.",
      );
      sim.checkpoint("Signals down");
    }
  },
  destroyed: (sim, owner) => {
    if (owner === "main-radar") {
      sim.complete("radar");
      sim.raiseAlarm(sim.player);
    }
  },
  tick: (sim, dt) => {
    reach(
      sim,
      "enter",
      "station",
      "You are on the summit. Find the duty office first.",
      "On the summit",
    );
    watchQuiet(sim);
    runCountdown(sim, dt, () => {
      sim.charges = sim.charges.filter((one) => one.tag !== "radar-charge");
      sim.explode({ x: -14.5, y: TOP + 5.2, z: -50 }, 600, 15, -1);
    });
    helicopterExit(sim, LANDING, {
      id: "leave",
      ready: sim.isDone("signals"),
      reason: "The valley is blind. Our aircraft can fly again.",
    });
  },
};

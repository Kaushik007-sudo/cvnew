import { LevelBuilder, seeded } from "../builder";
import type { MissionDefinition } from "../state";
import {
  downed,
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
  terrainFrom,
} from "./shared";
import { barracks, clutter, hut, item, mainGate, warehouse } from "./templates";

const BASE: [number, number, number, number] = [-76, -62, 76, 52];
const ROAD: Array<[number, number]> = [
  [16, 52],
  [16, 82],
  [44, 108],
  [40, 180],
];
const DITCH: Array<[number, number]> = [
  [-104, 40],
  [-78, 30],
  [-54, 22],
];
const TRAIL: Array<[number, number]> = [
  [-104, 100],
  [-112, 70],
  [-104, 40],
];
const LANDING = { x: 58, z: -44 };
const Y = 6;
const LAUNCHERS = [
  { id: "launcher-1", charge: "charge-1", x: -44, z: -36 },
  { id: "launcher-2", charge: "charge-2", x: -6, z: -42 },
  { id: "launcher-3", charge: "charge-3", x: 32, z: -30 },
];
/** Seconds until the missiles fly after the guidance is cut. */
const LAUNCH = 420;

function build() {
  const terrain = terrainFrom({
    half: 165,
    base: (x, z) => Y + 1 + hills(x, z, 88, 5),
    rim: { from: 126, height: 40 },
    roads: [{ points: ROAD, width: 7, blend: 12, y: () => Y }],
    pads: [
      { rect: BASE, y: Y, blend: 14 },
      { rect: [-110, 94, -98, 106], y: 9, blend: 10 },
    ],
    cuts: [{ points: DITCH, width: 2.2, bank: 3, bottom: Y - 2.2 }],
  });
  const b = new LevelBuilder(terrain);
  const random = seeded(818);
  const { level } = b;
  const y = Y;
  const in1 = y + 0.1;
  const in2 = in1 + 3.2;

  level.start = { x: -104, z: 100, yaw: -2.9 };
  level.labels = [
    ...LAUNCHERS.map((one, k) => ({
      x: one.x,
      z: one.z,
      text: `Launcher ${k + 1}`,
    })),
    { x: -4, z: 4, text: "Control bunker" },
    { x: 48, z: 14, text: "Command post" },
    { x: -52, z: 6, text: "Barracks" },
    { x: -34, z: 36, text: "Assembly hall" },
    { x: LANDING.x, z: LANDING.z, text: "Landing pad" },
  ];
  level.paint.push(
    { layer: "soil", kind: "path", points: TRAIL, width: 1.8, soft: 1.4 },
    { layer: "gravel", kind: "path", points: ROAD, width: 9, soft: 1.6 },
    { layer: "asphalt", kind: "path", points: ROAD, width: 6, soft: 0.5 },
    {
      layer: "gravel",
      kind: "rect",
      x0: -72,
      z0: -58,
      x1: 72,
      z1: 48,
      soft: 3,
    },
    {
      layer: "asphalt",
      kind: "rect",
      x0: 12.4,
      z0: -18,
      x1: 19.6,
      z1: 52,
      soft: 0.5,
    },
    {
      layer: "asphalt",
      kind: "rect",
      x0: -56,
      z0: -22,
      x1: 66,
      z1: -14,
      soft: 0.5,
    },
    {
      layer: "asphalt",
      kind: "rect",
      x0: LANDING.x - 9,
      z0: LANDING.z - 9,
      x1: LANDING.x + 9,
      z1: LANDING.z + 9,
      soft: 0.5,
    },
    ...LAUNCHERS.map(
      (one) =>
        ({
          layer: "asphalt",
          kind: "rect",
          x0: one.x - 8,
          z0: one.z - 8,
          x1: one.x + 8,
          z1: -14,
          soft: 0.5,
        }) as const,
    ),
  );

  // Fence. The ditch runs under it in the west.
  b.fence(-76, 52, 10.2, 52);
  b.fence(21.8, 52, 76, 52);
  b.fence(76, -62, 76, 52);
  b.fence(-76, -62, 76, -62);
  b.fence(-76, -62, -76, 26.4);
  b.fence(-76, 26.4, -76, 32, { height: 1.4, floor: y + 0.3 });
  b.fence(-76, 32, -76, 41);
  b.fence(-76, 41, -76, 43.6, { id: "cut" });
  b.fence(-76, 43.6, -76, 52);
  mainGate(b, 16, 52, y, 1);
  hut(b, 26.4, 57, { y, door: "w", id: "gate-hut", w: 5, d: 4.4, desk: true });
  b.prop("signBoard", 7.6, 53.2, { y, text: "MISSILE SITE" });
  b.prop("sandbags", 7.6, 57, { y });
  item(b, "fence-west", "fenceCut", -76, y + 0.95, 42.3, "w", {
    label: "Cut fence",
    hold: 4,
    item: "fence-cut",
  });

  // Launchers between blast walls
  LAUNCHERS.forEach(({ id, charge, x, z }, k) => {
    b.prop("missileLauncher", x - 0.6, z + 0.6, { y, turn: 0, id });
    b.prop("missileUp", x + 4.2, z - 3.6, { y, id: `missile-${k + 1}` });
    for (const side of [-1, 1]) {
      b.solid(
        "concrete",
        x + side * 8.4 - 0.5,
        y - 0.3,
        z - 9,
        x + side * 8.4 + 0.5,
        y + 3,
        z + 7,
        { color: 0xa9a598 },
      );
      b.solid(
        "sandbag",
        x + side * 9.5 - 0.6,
        y - 0.3,
        z - 8,
        x + side * 9.5 + 0.6,
        y + 1.6,
        z + 6,
        { color: 0x8d8467 },
      );
    }
    b.solid("concrete", x - 8.9, y - 0.3, z - 9.5, x + 8.9, y + 3, z - 8.5, {
      color: 0xa9a598,
    });
    b.box("metal", x + 6.6, y, z + 4, 1.1, 1.5, 0.6, { color: 0x5d6b58 });
    b.trim("glow", x + 6.6, y + 1.2, z + 4.32, 0.5, 0.1, 0.02, 0xff5a3a);
    b.lampPost(x - 7, z + 8.6, 2, 26, 0xffe6c0);
    item(b, charge, "plantCharge", x - 2.35, y + 1.25, z + 0.6, "w", {
      label: `Plant charge on launcher ${k + 1}`,
      hold: 3,
    });
  });

  // Control bunker, with earth banks against the walls
  b.building({
    x: -4,
    z: 4,
    y,
    w: 28,
    d: 15,
    storey: 3.4,
    wall: "concrete",
    color: 0xa7a598,
    inside: 0xbfc4bb,
    dado: 0x4c5f58,
    trim: 0x40453e,
    floorMat: "slab",
    doors: [
      { side: "s", at: -9, width: 1.4, id: "ctl-front" },
      { side: "n", at: 9, id: "ctl-back" },
      { side: "e", at: 0, id: "ctl-side" },
    ],
    windows: [-3, 2, 7].map((at) => ({
      side: "s" as const,
      at,
      sill: 1.7,
      height: 0.6,
      width: 2,
    })),
    rooms: [
      {
        axis: "z",
        at: -5,
        from: -7.2,
        to: 7.2,
        doors: [{ at: 4 }, { at: -4 }],
      },
      { axis: "z", at: 7, from: -7.2, to: 7.2, doors: [{ at: 4 }] },
      { axis: "x", at: 0, from: -13.7, to: -5, doors: [{ at: -9 }] },
    ],
  });
  b.solid("sandbag", -14.4, y - 0.2, -5.4, 2.6, y + 1.5, -3.8, {
    color: 0x8d8467,
  });
  b.solid("sandbag", -19.6, y - 0.2, -2, -18.2, y + 1.5, 11, {
    color: 0x8d8467,
  });
  b.prop("screenWall", -1.6, -3, { y: in1 });
  b.prop("consoleBank", -5, 0.4, { y: in1 });
  b.prop("consoleBank", -1.6, 0.4, { y: in1 });
  b.prop("consoleBank", -5, 5.4, { y: in1 });
  b.prop("consoleBank", -1.6, 5.4, { y: in1 });
  for (const [x, z] of [
    [-5, 1.7],
    [-1.6, 1.7],
    [-5, 6.7],
    [-1.6, 6.7],
  ])
    b.prop("officeChair", x, z, { y: in1 });
  for (const x of [5, 6.2, 7.4, 8.6]) b.prop("serverRack", x, -2.7, { y: in1 });
  b.prop("generator", 7, 9.4, { y: in1, turn: 1 });
  furnishOffice(b, -14, 0, 1, in1);
  b.prop("cabinet", -10.4, -2.8, { y: in1 });
  b.prop("table", -15.4, 9.4, { y: in1 });
  b.prop("locker", -17, 6, { y: in1, turn: 1 });
  for (const [x, z] of [
    [-13, 0.4],
    [-13, 7.6],
    [-6, 2.4],
    [-6, 8.6],
    [0, 2.4],
    [0, 8.6],
    [6.6, 1],
    [6.6, 8],
  ])
    b.ceilingLamp(x, in1 + 3.1, z, 8, 0xdfeaff);
  item(b, "guidance", "terminal", -1.6, in1 + 1.15, 0.8, "s", {
    label: "Cut the missile guidance",
    hold: 6,
  });
  item(b, "ctl-alarm", "alarm", -8.88, in1 + 1.4, 10.4, "e");
  item(b, "ctl-med", "medkit", -15.4, in1 + 1, 9.4, "n");
  item(b, "ctl-ammo", "ammo", -14.8, in1 + 1, 9.4, "n");

  // Command post, where Colonel Volkh watches the launch
  b.building({
    x: 48,
    z: 14,
    y,
    w: 24,
    d: 14,
    floors: 2,
    wall: "plaster",
    color: 0xbdb7a2,
    inside: 0xd8d4c4,
    dado: 0x5d3a34,
    trim: 0x3a332c,
    doors: [
      { side: "w", at: 0, width: 1.6, height: 2.3, id: "cmd-front" },
      { side: "e", at: 3, id: "cmd-back" },
      { side: "n", at: -6, id: "cmd-side" },
    ],
    windows: [
      ...[-8, -3, 3, 8].flatMap((at) => [
        { side: "s" as const, at },
        { side: "s" as const, at, floor: 1 },
        { side: "n" as const, at: at + 1, floor: 1 },
      ]),
      { side: "w", at: -4, floor: 1, width: 2.4 },
      { side: "w", at: 3, floor: 1, width: 2.4 },
    ],
    rooms: [
      { axis: "z", at: 2, from: -6.7, to: 6.7, doors: [{ at: 3 }] },
      { axis: "x", at: -1, from: 2, to: 11.7, doors: [{ at: 5 }] },
      { axis: "z", at: 1, from: -6.7, to: 6.7, floor: 1, doors: [{ at: 3 }] },
    ],
    stairs: [{ x: -8.2, z: -5.7, dir: "e", width: 1.6 }],
  });
  b.trim("wood", 41, in1, 14, 9, 0.012, 2.4, 0x6e2622);
  b.prop("mapBoard", 44, 20.7, { y: in1, turn: 2 });
  b.prop("sofa", 38, 20.3, { y: in1, turn: 2 });
  furnishOffice(b, 56, 17.6, 2, in1);
  furnishOffice(b, 57, 9.6, 3, in1);
  b.prop("bunk", 52.4, 8.8, { y: in1 });
  b.prop("screenWall", 48.6, 11.4, { y: in2, turn: 3, scale: 0.8 });
  b.prop("table", 41.4, 15, { y: in2, scale: 1.2 });
  b.prop("officeChair", 41.4, 13.6, { y: in2 });
  b.prop("officeChair", 43, 16.4, { y: in2, turn: 2 });
  b.prop("consoleBank", 37.4, 18, { y: in2, turn: 1 });
  b.prop("sofa", 57, 20.3, { y: in2, turn: 2 });
  b.prop("bed", 57.6, 9.2, { y: in2 });
  furnishOffice(b, 53, 12, 1, in2);
  b.prop("safe", 50.2, 20.2, { y: in2, turn: 2 });
  for (const [x, z] of [
    [40, 14],
    [46, 18],
    [55, 17],
    [55, 10],
  ]) {
    b.ceilingLamp(x, in1 + 2.86, z, 8);
    b.ceilingLamp(x, in2 + 3.1, z, 8);
  }
  item(b, "ledger", "evidence", 53, in2 + 0.82, 12, "e", {
    label: "Take Volkh's ledger",
    hold: 1.5,
    item: "Volkh's ledger",
  });
  item(b, "cmd-armor", "armor", 57, in1 + 0.85, 9.6, "w");
  b.prop("flagpole", 33.4, 10, { y });
  b.prop("flagpole", 33.4, 18, { y });

  // The rest of the base
  barracks(b, -54, 4, { y, id: "bar-a", wall: "plaster", color: 0xaaa68f });
  warehouse(b, -34, 36, {
    y,
    w: 28,
    d: 18,
    gate: "e",
    back: "n",
    id: "hall",
    random,
    height: 7,
    color: 0x7b8478,
    empty: true,
  });
  b.prop("missile", -40, 33, { y: in1, turn: 1 });
  b.prop("missile", -40, 38, { y: in1, turn: 1 });
  b.prop("missile", -29, 38, { y: in1, turn: 1 });
  b.prop("toolCart", -31, 31, { y: in1 });
  b.prop("toolCart", -34, 42.4, { y: in1 });
  b.prop("ammoCrate", -46.8, 31, { y: in1, turn: 1 });
  b.prop("ammoCrate", -46.8, 33, { y: in1, turn: 1 });
  item(b, "hall-rounds", "ammo", -46.7, in1 + 0.6, 31, "e");
  item(b, "hall-grenades", "grenades", -46.7, in1 + 0.6, 33, "e");
  item(b, "hall-charge", "plantCharge", -34.6, in1 + 0.9, 38, "s", {
    label: "Plant charge on the warheads",
    hold: 3,
  });
  b.prop("fuelTank", 66, 34, { y, turn: 0 });
  b.prop("fuelBarrel", 62.4, 36, { y });
  b.prop("fuelBarrel", 62.2, 35.2, { y });
  b.prop("radarDish", 66, -10, { y, scale: 1.1, turn: 3 });
  b.prop("satDish", 60, -4, { y, turn: 1 });
  b.prop("truck", 28, -18, { y, turn: 1 });
  b.prop("truck", -20, -18, { y, turn: 1 });
  b.prop("apc", 10, -26, { y, turn: 0 });
  b.prop("apc", 26, 34, { y, turn: 0 });
  b.prop("jeep", 32, 26, { y, turn: 0 });
  b.prop("loudspeaker", 6, -13, { y });
  b.prop("loudspeaker", -32, 22, { y });
  b.prop("waterTower", -66, -20, { y });
  b.tower(-70, 46, "e", { searchlight: 2 });
  b.tower(70, 46, "w", { searchlight: -2 });
  b.tower(-70, -56, "e", { searchlight: 0.8, soldier: { role: "sniper" } });
  b.tower(18, -56, "w", { soldier: { role: "sniper", minDifficulty: 1 } });
  for (const [x, z, turn] of [
    [10, 20, 1],
    [10, 40, 1],
    [30, 2, 0],
    [-24, 18, 2],
    [50, -34, 1],
  ] as const)
    b.lampPost(x, z, turn, 26, 0xffe6c0);
  level.cameras.push(
    {
      id: "cam-gate",
      x: 21.8,
      y: y + 3.4,
      z: 51.6,
      yaw: 3.4,
      sweep: 0.9,
      range: 20,
    },
    {
      id: "cam-control",
      x: -10,
      y: y + 3.1,
      z: 11.8,
      yaw: -0.4,
      sweep: 0.9,
      range: 18,
    },
    {
      id: "cam-command",
      x: 35.7,
      y: y + 3.3,
      z: 18,
      yaw: -1.4,
      sweep: 0.9,
      range: 19,
    },
  );

  // Soldiers
  post(b, "leader", 43.6, 12.6, -1.4, {
    y: in2,
    tag: "volkh",
    weapon: "longbow",
  });
  post(b, "heavy", 39, 18.8, -1, { y: in2 });
  post(b, "commando", 46.6, 18.6, -2.4, { y: in2 });
  post(b, "commando", 42, 11, -1.4, { y: in1 });
  post(b, "guard", 55, 15.4, -1.5, { y: in1 });
  post(b, "guard", 12.4, 49, 0);
  post(b, "guard", 19.6, 56, 0);
  post(b, "guard", -5, 2.4, Math.PI, { y: in1 });
  post(b, "guard", -1.6, 7.6, Math.PI, { y: in1 });
  post(b, "commando", 1, 1, -1.5, { y: in1 });
  post(b, "leader", -11, 1.2, 0, { y: in1 });
  post(b, "soldier", -13, 13, 0);
  post(b, "soldier", -40, -26, 0);
  post(b, "soldier", -2, -32, 0);
  post(b, "heavy", 36, -20, 0);
  post(b, "soldier", -22, 32, 1.4, { y: in1 });
  post(b, "commando", LANDING.x - 7, LANDING.z + 7, -1);
  patrol(b, "soldier", [
    [-50, -16, 3],
    [-10, -12, 3],
    [22, -13, 3],
    [-10, -12],
  ]);
  patrol(b, "commando", [
    [22, -8, 3],
    [22, 22, 3],
    [14, 30, 3],
  ]);
  patrol(b, "commando", [
    [48, -22, 3],
    [22, -24, 3],
    [22, -44, 4],
    [22, -24],
  ]);
  patrol(b, "soldier", [
    [-24, -26, 3],
    [-24, -50, 4],
  ]);
  patrol(b, "soldier", [
    [-66, 14, 4],
    [-66, -10, 3],
    [-36, -10, 3],
    [-36, 14, 3],
  ]);
  patrol(b, "soldier", [
    [-54, 20, 4],
    [-12, 22, 3],
    [6, 34, 3],
  ]);
  patrol(b, "guard", [
    [-52, 46, 4],
    [-52, 28, 3],
    [-66, 36, 3],
  ]);
  patrol(b, "leader", [
    [34, 34, 3],
    [56, 28, 3],
    [66, 14, 3],
    [56, 28],
  ]);
  patrol(
    b,
    "heavy",
    [
      [-24, -2, 4],
      [-24, 14, 4],
    ],
    { minDifficulty: 1 },
  );
  patrol(
    b,
    "commando",
    [
      [68, -30, 4],
      [68, 4, 4],
    ],
    { minDifficulty: 1 },
  );
  clutter(b, random, [-72, -58, 72, 48], 34, {
    y,
    keep: (x, z) =>
      LAUNCHERS.some(
        (one) => Math.abs(one.x - x) < 12 && z < -13 && z > one.z - 13,
      ) ||
      Math.hypot(x - LANDING.x, z - LANDING.z) < 13 ||
      (x > 9 && x < 23 && z > -20) ||
      (x > -21 && x < 13 && z > -8 && z < 16) ||
      (x < -50 && z > 18 && z < 36),
  });

  level.reinforcements = [
    { x: 16, z: 62 },
    { x: -62, z: 14 },
    { x: 64, z: -20 },
  ];
  level.zones = [{ id: "base", x0: -75.4, z0: -61.4, x1: 75.4, z1: 51.4 }];

  const clear = (x: number, z: number) =>
    rectDistance(x, z, BASE) < 8 ||
    pathDistance(x, z, ROAD) < 7 ||
    pathDistance(x, z, TRAIL) < 2.6 ||
    pathDistance(x, z, DITCH) < 4.6 ||
    Math.hypot(x - level.start.x, z - level.start.z) < 6;
  b.forest({
    random,
    count: 820,
    half: 158,
    clear,
    density: (x, z) =>
      Math.sin(x * 0.05 + 2) * Math.cos(z * 0.043) > -0.1 ? 1 : 0.1,
  });
  b.rocks({
    random,
    count: 300,
    half: 156,
    clear: (x, z) =>
      rectDistance(x, z, BASE) < 4 ||
      pathDistance(x, z, ROAD) < 5 ||
      pathDistance(x, z, TRAIL) < 2.4 ||
      pathDistance(x, z, DITCH) < 3.6,
  });
  return level;
}

export const mission8: MissionDefinition = {
  id: "final-strike",
  number: 8,
  name: "Final Strike",
  place: "Skarn launch site",
  brief: [
    "Skarn. Three launchers stand on the plateau, and they fire at sunrise. This is the end of it, one way or the other.",
    "Cut the guidance in the control bunker first. When you do, Colonel Volkh will order a launch by hand, and you will have seven minutes to put a charge on each launcher.",
    "Volkh is in the command post on the east side. He does not leave this mountain. When it is done, Raven 2 lands on the pad in the north-east corner.",
  ],
  approaches: [
    "Ditch: it runs under the west fence and comes up between the barracks and the assembly hall.",
    "West fence: cut a panel behind the assembly hall.",
    "Volkh first: without him nobody calls for help from the command post, but the noise wakes the base.",
  ],
  env: {
    time: "05:10, sunrise",
    weather: "clear",
    sun: { azimuth: 1.35, height: 0.17, color: 0xffb070, power: 5 },
    sky: {
      top: 0x3c5a8e,
      horizon: 0xf7b27c,
      ground: 0x4a3c38,
      cloud: 0xffb48c,
      cover: 0.5,
      stars: 0.12,
    },
    ambient: 0.92,
    fog: { color: 0xb59a8c, density: 0.0026 },
    daylight: 0.78,
    exposure: 1.35,
    ground: { tint: 0xe0cda6, snow: 0 },
  },
  objectives: [
    {
      id: "enter",
      text: "Get into the launch site",
      target: { x: -56, y: 6, z: 23 },
    },
    {
      id: "guidance",
      text: "Cut the missile guidance in the control bunker",
      target: "guidance",
    },
    {
      id: "launchers",
      text: "Destroy the three launchers",
      target: "charge-1",
    },
    {
      id: "volkh",
      text: "Stop Colonel Volkh in the command post",
      target: { x: 43, y: 10, z: 13 },
    },
    {
      id: "leave",
      text: "Reach the helicopter on the landing pad",
      hidden: true,
      target: { x: LANDING.x, y: Y, z: LANDING.z },
    },
    {
      id: "ledger",
      text: "Take Volkh's ledger from his office",
      optional: true,
      target: "ledger",
    },
    {
      id: "warheads",
      text: "Blow up the warheads in the assembly hall",
      optional: true,
      target: "hall-charge",
    },
    { id: "quiet", text: "Cut the guidance without an alarm", optional: true },
  ],
  loadout: [
    { weapon: "mr4", rounds: 180 },
    { weapon: "p9s", rounds: 60 },
    { weapon: "grenade", rounds: 4 },
    { weapon: "charge", rounds: 2 },
  ],
  armor: 100,
  xp: 3000,
  parMinutes: 20,
  shots: [
    { from: [-20, 9.6, -16], to: [-14, 9.4, -18], look: [-7, 10, -42] },
    { from: [18, 14, 30], to: [12, 14, 28], look: [-8, 7, -34] },
    { from: [-48, 8.2, -20], to: [-50, 8.6, -22], look: [-43, 9.6, -38] },
    { from: [1.4, 7.9, 10], to: [0.4, 7.9, 9], look: [-4, 7.6, -3] },
  ],
  build,
  start: (sim) => {
    sim.later(2.5, () =>
      sim.radio(
        "Ghost, this is the last one. Follow the trail down to the ditch. It takes you under the west fence.",
      ),
    );
    sim.later(11, () =>
      sim.radio(
        "They all want to see that sunrise. Make sure the missiles do not.",
      ),
    );
  },
  used: (sim, entry) => {
    if (entry.id === "ledger") sim.complete("ledger");
    if (entry.id === "guidance") {
      sim.complete("guidance");
      if (sim.alarm.count === 0) sim.complete("quiet");
      if (!sim.isDone("launchers")) {
        sim.flags.launch = 1;
        sim.flags.countdown = LAUNCH;
        sim.radio(
          "All batteries, launch by hand! Seven minutes! Find him!",
          "Colonel Volkh",
        );
        sim.later(6, () =>
          sim.radio("You heard the man. One charge on each launcher. Go."),
        );
      }
      sim.checkpoint("Guidance cut");
    }
    if (entry.id === "hall-charge") {
      sim.message("The charge goes off in 25 seconds");
      sim.later(25, () => {
        sim.charges = sim.charges.filter((one) => one.tag !== "hall-charge");
        for (const x of [-40, -29])
          sim.explode({ x, y: Y + 1.4, z: 38 }, 520, 13, -1);
        sim.complete("warheads");
        sim.raiseAlarm({ x: -20, y: Y, z: 36 });
      });
    }
    const launcher = LAUNCHERS.find((one) => one.charge === entry.id);
    if (launcher) {
      sim.message("The charge goes off in 12 seconds");
      sim.later(12, () => {
        sim.charges = sim.charges.filter((one) => one.tag !== entry.id);
        sim.explode({ x: launcher.x, y: Y + 1.6, z: launcher.z }, 560, 13, -1);
        // The missile next to it goes up a moment later.
        sim.later(0.7, () =>
          sim.explode(
            { x: launcher.x + 4.2, y: Y + 3, z: launcher.z - 3.6 },
            560,
            13,
            -1,
          ),
        );
      });
    }
  },
  destroyed: (sim, owner) => {
    const k = LAUNCHERS.findIndex((one) => one.id === owner);
    if (k < 0) return;
    sim.flags[owner] = 1;
    // A launcher that is gone needs no charge.
    sim.enable(LAUNCHERS[k].charge, false);
    sim.raiseAlarm({
      x: LAUNCHERS[k].x,
      y: Y,
      z: LAUNCHERS[k].z + 9,
    });
    const left = LAUNCHERS.filter((one) => !sim.flags[one.id]);
    if (left.length > 0) {
      sim.objective("launchers").target = left[0].charge;
      sim.radio(
        left.length === 2
          ? "One launcher down. Two to go."
          : "Two down. One more.",
      );
      return;
    }
    sim.complete("launchers");
    sim.flags.countdown = 0;
    sim.flags.launch = 0;
    sim.radio("All three are burning. Nothing flies from Skarn today.");
    sim.checkpoint("Launchers destroyed");
  },
  tick: (sim, dt) => {
    reach(
      sim,
      "enter",
      "base",
      "You are in. The control bunker is in the middle of the base.",
      "Inside the launch site",
    );
    if (!sim.isDone("guidance")) watchQuiet(sim);
    runCountdown(sim, dt, () =>
      sim.finish(false, "The missiles were launched."),
    );
    if (!sim.isDone("volkh") && downed(sim, "volkh")) {
      sim.complete("volkh");
      sim.radio("Volkh is down. It is over for them.");
    }
    if (
      sim.isDone("guidance") &&
      sim.isDone("launchers") &&
      sim.isDone("volkh") &&
      !sim.objective("leave").shown
    ) {
      sim.reveal("leave");
      sim.radio("Time to go home, Ghost. North-east corner, on the pad.");
    }
    helicopterExit(sim, LANDING, {
      id: "leave",
      reason:
        "Skarn is burning, Volkh is gone, and the sun comes up over a quiet border.",
      near: 60,
      ready: Boolean(sim.objective("leave").shown),
      line: "Raven 2 on final. It is a beautiful morning, Ghost. Let us go home.",
    });
  },
};

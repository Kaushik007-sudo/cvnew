import { LevelBuilder, seeded } from "../builder";
import type { MissionDefinition } from "../state";
import {
  allUsed,
  downed,
  patrol,
  post,
  reach,
  runCountdown,
  watchQuiet,
  win,
} from "./scripts";
import {
  furnishOffice,
  hills,
  pathDistance,
  rectDistance,
  terrainFrom,
} from "./shared";
import { clutter, hut, item, warehouse } from "./templates";

const YARD: [number, number, number, number] = [-60, -34, 62, 36];
const RAIL: Array<[number, number]> = [
  [-160, -4],
  [160, -4],
];
const ROAD: Array<[number, number]> = [
  [62, 14],
  [88, 22],
  [104, 62],
  [96, 150],
];
const TRAIL: Array<[number, number]> = [
  [-96, 98],
  [-70, 74],
  [-34, 56],
  [-26, 42],
];
const JEEP = { x: 103, z: 78 };
const TRACKERS = ["tracker-1", "tracker-2", "tracker-3"];

function build() {
  const terrain = terrainFrom({
    half: 140,
    base: (x, z) =>
      5 + hills(x, z, 42, 4.4) + Math.max(0, Math.abs(z) - 60) * 0.12,
    rim: { from: 108, height: 24 },
    roads: [
      { points: RAIL, width: 20, blend: 12, y: () => 2 },
      { points: ROAD, width: 6, blend: 8, y: () => 2.6 },
    ],
    pads: [
      { rect: YARD, y: 2, blend: 12 },
      { rect: [-102, 92, -90, 104], y: 9, blend: 10 },
      { rect: [98, 72, 109, 84], y: 2.6, blend: 8 },
    ],
  });
  const b = new LevelBuilder(terrain);
  const random = seeded(505);
  const { level } = b;
  const y = 2;
  const in1 = y + 0.1;
  const in2 = y + 3.3;

  level.start = { x: -96, z: 98, yaw: 2.3 };
  level.labels = [
    { x: 0, z: -23, text: "Station" },
    { x: 40, z: -23, text: "Freight shed" },
    { x: -44, z: -22, text: "Ammunition" },
    { x: 46, z: 24, text: "Substation" },
    { x: -26, z: 22, text: "Tents" },
    { x: 12, z: 24, text: "Command tent" },
    { x: JEEP.x, z: JEEP.z, text: "Jeep" },
  ];
  level.paint.push(
    { layer: "soil", kind: "path", points: TRAIL, width: 1.8, soft: 1.4 },
    { layer: "soil", kind: "rect", x0: -58, z0: -32, x1: 60, z1: 34, soft: 4 },
    { layer: "gravel", kind: "path", points: RAIL, width: 19, soft: 1.4 },
    { layer: "gravel", kind: "path", points: ROAD, width: 6, soft: 1.4 },
    {
      layer: "asphalt",
      kind: "rect",
      x0: 18,
      z0: 8,
      x1: 62,
      z1: 18,
      soft: 0.6,
    },
  );

  // Three tracks. The ends run on into the dark.
  for (const z of [-10, -4, 2]) {
    for (const s of [-0.72, 0.72]) {
      b.trim("metal", 0, y + 0.1, z + s, 272, 0.13, 0.08, 0x8a7a6a);
    }
    for (let x = -96; x <= 96; x += 1.1)
      b.trim("wood", x, y - 0.03, z, 0.26, 0.13, 2.3, 0x6b5a48);
  }
  // Trains
  const wagon = (x: number, z: number, color: number) =>
    b.prop("railWagon", x, z, { y: y + 0.18, turn: 1, color });
  for (const [k, color] of [0x5b4a3a, 0x4a5644, 0x5b4a3a, 0x54504a].entries())
    wagon(-27 + k * 12.4, -4, color);
  for (const [k, color] of [0x4a5644, 0x4a5644].entries())
    wagon(24 + k * 12.4, 2, color);
  for (const [k, color] of [0x6a4436, 0x54504a].entries())
    wagon(-46 + k * 12.4, 2, color);
  item(b, "tracker-1", "evidence", -14.6, y + 1.4, -2.55, "s", {
    label: "Attach tracker to the wagon",
    hold: 2,
    item: "Tracker attached",
  });
  item(b, "tracker-2", "evidence", 24, y + 1.4, 3.45, "s", {
    label: "Attach tracker to the wagon",
    hold: 2,
    item: "Tracker attached",
  });
  item(b, "tracker-3", "evidence", 10.2, y + 1.4, -5.45, "n", {
    label: "Attach tracker to the wagon",
    hold: 2,
    item: "Tracker attached",
  });

  // Fence with gaps for the rails. One panel in the south can be cut.
  b.fence(-60, -34, 62, -34);
  b.fence(-60, -34, -60, -14);
  b.fence(-60, 6, -60, 36);
  b.fence(62, -34, 62, -14);
  b.fence(62, 6, 62, 9.6);
  b.fence(62, 18.4, 62, 36);
  b.fence(-60, 36, -27.3, 36);
  b.fence(-27.3, 36, -24.7, 36, { id: "cut" });
  b.fence(-24.7, 36, 62, 36);
  b.door({
    id: "barrier",
    x: 62,
    y,
    z: 10,
    width: 7,
    height: 1.2,
    axis: "z",
    sign: 1,
    kind: "barrier",
  });
  item(b, "fence-south", "fenceCut", -26, y + 0.95, 36, "s", {
    label: "Cut fence",
    hold: 4,
    item: "fence-cut",
  });
  hut(b, 57, 5.6, { y, door: "w", id: "road-hut", w: 5, d: 4.4, desk: true });

  // Station: two floors, with the yard master's office upstairs
  b.building({
    x: 0,
    z: -23,
    y,
    w: 28,
    d: 11,
    floors: 2,
    wall: "brick",
    color: 0xb8a596,
    inside: 0xd3cdb8,
    dado: 0x6f5e4a,
    trim: 0x40372c,
    doors: [
      { side: "s", at: -2, width: 2, height: 2.3, id: "st-front" },
      { side: "w", at: 0, id: "st-side" },
      { side: "n", at: 6, id: "st-back" },
    ],
    windows: [
      ...[-11, -7, 3, 7, 11].map((at) => ({ side: "s" as const, at })),
      ...[-11, -7, -2, 3, 7, 11].map((at) => ({
        side: "s" as const,
        at,
        floor: 1,
      })),
      ...[-10, -5, 1].map((at) => ({ side: "n" as const, at })),
      ...[-10, -5, 1, 7].map((at) => ({ side: "n" as const, at, floor: 1 })),
    ],
    rooms: [
      { axis: "z", at: -6, from: -5.2, to: 5.2, doors: [{ at: 0 }] },
      { axis: "z", at: 4, from: -5.2, to: 5.2, doors: [{ at: 1 }] },
      { axis: "x", at: 0, from: -13.7, to: -6, doors: [{ at: -10 }] },
      { axis: "z", at: -4, from: -5.2, to: 5.2, floor: 1, doors: [{ at: 1 }] },
      { axis: "z", at: 5, from: -5.2, to: 5.2, floor: 1, doors: [{ at: 1 }] },
    ],
    stairs: [{ x: 13, z: 3, dir: "n", width: 1.3 }],
  });
  for (const x of [-3.6, 1.4]) b.prop("bench", x, -20.2, { y: in1 });
  b.prop("bench", -1, -26.6, { y: in1 });
  b.prop("table", -10, -20, { y: in1 });
  b.prop("bench", -10, -19, { y: in1 });
  b.prop("sink", -12.6, -26, { y: in1, turn: 1 });
  b.prop("shelf", -9, -27.8, { y: in1 });
  furnishOffice(b, 8.6, -20.6, 2, in1);
  b.prop("cabinet", 6, -27.9, { y: in1 });
  b.prop("consoleBank", 0, -19.4, { y: in2, turn: 2 });
  b.prop("officeChair", 0, -20.6, { y: in2 });
  b.prop("mapBoard", 0, -28.15, { y: in2 });
  furnishOffice(b, -9.4, -23, 1, in2);
  b.prop("bed", -12.6, -26.8, { y: in2 });
  b.prop("locker", -6, -28, { y: in2 });
  for (const [x, z] of [
    [-10, -20.4],
    [-10, -26],
    [-1, -23],
    [8, -23],
  ]) {
    b.ceilingLamp(x, in1 + 2.86, z, 8);
    b.ceilingLamp(x, in2 + 3.1, z, 8);
  }
  item(b, "timetable", "evidence", -9.4, in2 + 0.86, -23, "e", {
    label: "Photograph the train timetable",
    hold: 2,
    item: "Train timetable",
  });
  item(b, "st-med", "medkit", -12.5, y + 1.05, -26, "e");
  item(b, "st-alarm", "alarm", 3.88, y + 1.4, -26, "w");
  item(b, "st-ammo", "ammo", 6, y + 1.5, -27.8, "s");
  // Platform
  b.solid("concrete", -20, y - 0.3, -17.4, 20, y + 0.32, -13.6, {
    color: 0xaeaca0,
  });
  for (const x of [-18, -9, 0, 9, 18])
    b.box("metal", x, y + 0.3, -15.6, 0.16, 3.4, 0.16, { color: 0x3f463d });
  b.solid("corrugated", -20, y + 3.7, -17.3, 20, y + 3.82, -13.6, {
    color: 0x4f5a52,
  });
  for (const x of [-13.5, -4.5, 4.5, 13.5])
    b.ceilingLamp(x, y + 3.65, -15.6, 8, 0xffd9a0);

  warehouse(b, 41, -23.4, {
    y,
    w: 26,
    d: 14,
    gate: "s",
    back: "w",
    id: "shed",
    random,
    color: 0x6f7d74,
  });
  item(b, "shed-charges", "charges", 44, y + 1.1, -23.1, "s");
  item(b, "shed-armor", "armor", 38, y + 1.1, -23.1, "s");

  // Ammunition dump between earth-filled walls
  for (const [x0, z0, x1, z1] of [
    [-56, -31, -34, -30],
    [-56, -30, -55, -18],
    [-35, -30, -34, -18],
  ])
    b.solid("sandbag", x0, y - 0.2, z0, x1, y + 1.7, z1, { color: 0x8d8467 });
  for (const x of [-51, -47, -43, -39])
    for (const z of [-28, -25])
      for (let n = 0; n < 2; n += 1)
        b.prop("ammoCrate", x, z, { y: y + n * 0.45, tilt: random() * 0.2 });
  b.prop("fuelTank", -45, -21, { y, turn: 1, id: "dump-tank" });
  item(b, "dump-charge", "plantCharge", -45, y + 1.1, -19.65, "s", {
    label: "Plant charge on the ammunition",
    hold: 3,
  });

  // Tents
  for (const [x, z] of [
    [-42, 15],
    [-42, 26],
    [-31, 15],
    [-14, 15],
    [-14, 27],
    [-3, 15],
  ]) {
    b.prop("tent", x, z, { y, turn: 0 });
    b.prop("bed", x - 1.4, z - 1.2, { y });
    b.prop("bed", x + 1.4, z - 1.2, { y });
    b.prop("locker", x, z - 2.2, { y });
  }
  b.prop("campfire", -23, 20, { y });
  b.light({
    x: -23,
    y: y + 0.8,
    z: 20,
    color: 0xff8a3a,
    power: 16,
    range: 13,
    flame: true,
  });
  for (const [x, z, turn] of [
    [-23, 22.4, 0],
    [-20.4, 20, 1],
    [-25.6, 20, 1],
  ] as const)
    b.prop("bench", x, z, { y, turn });
  // Command tent: two joined tents, with the major inside
  b.prop("tent", 12, 25, { y, scale: 1.3 });
  b.prop("table", 12, 24, { y });
  b.prop("officeChair", 12, 23.2, { y });
  b.prop("satDish", 17, 24, { y });
  b.prop("generator", 17.6, 28, { y });
  b.light({ x: 12, y: y + 2.6, z: 24.6, color: 0xffd9a0, power: 7, range: 8 });
  item(b, "guidance-codes", "documents", 12, y + 0.85, 24.2, "s", {
    label: "Take the guidance codes",
    hold: 1.5,
    item: "Guidance codes",
  });

  // Substation
  b.fence(38, 19.6, 41, 19.6, { height: 2.2, wire: false });
  b.fence(43, 19.6, 58, 19.6, { height: 2.2, wire: false });
  b.fence(38, 19.6, 38, 33, { height: 2.2, wire: false });
  b.fence(58, 19.6, 58, 33, { height: 2.2, wire: false });
  b.fence(38, 33, 58, 33, { height: 2.2, wire: false });
  for (const x of [49, 53])
    for (const z of [23, 29]) b.prop("transformer", x, z, { y });
  hut(b, 43.4, 28, { y, door: "n", id: "sub-hut", w: 5, d: 5, windows: false });
  b.box("metal", 41.5, y + 0.9, 28.4, 0.18, 0.9, 0.6, {
    color: 0x8c2a1e,
    block: false,
  });
  item(b, "power", "valve", 41.6, y + 1.35, 28.4, "e", {
    label: "Cut the power",
    hold: 3,
  });

  // Yard
  b.prop("waterTower", -26, -22, { y });
  b.prop("loudspeaker", 21, -13, { y });
  b.prop("truck", 24, 13, { y, turn: 1 });
  b.prop("truck", 33, 13, { y, turn: 1 });
  b.prop("jeep", 47, 14.4, { y, turn: 3 });
  b.prop("apc", 27, 26, { y, turn: 0 });
  b.prop("apc", 32.6, 26, { y, turn: 0 });
  b.tower(-55.5, 31.5, "e", { searchlight: 2.1 });
  b.tower(57.6, -29.5, "w", { searchlight: -1.3, soldier: { role: "sniper" } });
  b.tower(-55.5, -12, "e", { searchlight: 1.2, soldier: { minDifficulty: 1 } });
  for (const [x, z, turn] of [
    [-38, 9, 0],
    [-8, 9, 0],
    [20, 9, 0],
    [46, 9, 0],
    [-30, -15, 2],
    [30, -14.6, 2],
    [-36, 32, 2],
    [4, 32, 2],
    [36, 22, 3],
  ] as const)
    b.lampPost(x, z, turn, 42, 0xffcf8a);
  level.cameras.push(
    {
      id: "cam-platform",
      x: -13.8,
      y: y + 3.3,
      z: -17,
      yaw: 0.4,
      sweep: 0.8,
      range: 17,
    },
    {
      id: "cam-sub",
      x: 38.4,
      y: y + 3,
      z: 19.9,
      yaw: -2.6,
      sweep: 0.9,
      range: 17,
    },
  );

  // The way out
  b.prop("jeep", JEEP.x, JEEP.z, { turn: 2 });
  item(b, "jeep", "vehicle", JEEP.x - 1.1, 3.5, JEEP.z, "w", {
    label: "Drive away",
    hold: 1,
    locked: true,
  });

  // Soldiers
  post(b, "leader", 13.4, 26.6, 0, { tag: "major" });
  post(b, "soldier", 9.2, 30, 0);
  post(b, "guard", -23, 23.4, Math.PI);
  post(b, "soldier", -19.4, 20, -1.57);
  post(b, "guard", 59.4, 9, 1.57);
  post(b, "guard", 44, 22.4, 3);
  post(b, "guard", 0.4, -21.6, 0.2, { y: in1 });
  post(b, "guard", 1.4, -21.4, 0, { y: in2 });
  post(b, "guard", -58, -4, -1.57);
  patrol(b, "soldier", [
    [-34, -0.9, 3],
    [-6, -1, 3],
    [18, -1, 3],
    [40, -1, 4],
  ]);
  patrol(b, "soldier", [
    [36, -7, 3],
    [2, -7, 4],
    [-30, -7, 3],
  ]);
  patrol(b, "guard", [
    [-16, -15.4, 4],
    [16, -15.4, 4],
  ]);
  patrol(b, "soldier", [
    [-37, 8, 3],
    [-37, 32, 4],
    [-20, 32, 3],
    [-8, 21, 3],
    [-8, 9, 2],
  ]);
  patrol(b, "soldier", [
    [22, 20, 3],
    [22, 32, 3],
    [35.4, 32, 3],
    [35.4, 20, 2],
  ]);
  patrol(b, "guard", [
    [-32, -24, 4],
    [-32, -17, 3],
    [-46, -17, 4],
  ]);
  patrol(b, "soldier", [
    [52, 12, 3],
    [20, 11, 3],
  ]);
  patrol(b, "guard", [
    [41, -20, 4],
    [41, -14, 4],
    [24, -20, 3],
  ]);
  patrol(b, "soldier", [
    [-70, -2, 4],
    [-68, 30, 4],
    [-46, 44, 4],
  ]);
  patrol(
    b,
    "soldier",
    [
      [70, 14, 3],
      [96, 40, 4],
      [70, -4, 3],
    ],
    { minDifficulty: 1 },
  );
  patrol(
    b,
    "commando",
    [
      [4, 11, 3],
      [4, 31, 3],
      [-8, 31, 2],
    ],
    { minDifficulty: 2 },
  );
  clutter(b, random, [-56, -32, 58, 34], 22, {
    y,
    keep: (_x, z) => z > -13.4 && z < 7.6,
  });

  level.reinforcements = [
    { x: 72, z: 14 },
    { x: -58, z: 2 },
    { x: 16, z: -30 },
  ];
  level.zones = [{ id: "yard", x0: -59.4, z0: -33.4, x1: 61.4, z1: 35.4 }];

  const clear = (x: number, z: number) =>
    rectDistance(x, z, YARD) < 7 ||
    pathDistance(x, z, RAIL) < 13 ||
    pathDistance(x, z, ROAD) < 7 ||
    pathDistance(x, z, TRAIL) < 2.4 ||
    Math.hypot(x - JEEP.x, z - JEEP.z) < 8 ||
    Math.hypot(x - level.start.x, z - level.start.z) < 5;
  b.forest({ random, count: 1000, half: 134, clear });
  b.rocks({
    random,
    count: 170,
    half: 130,
    clear: (x, z) =>
      rectDistance(x, z, YARD) < 4 ||
      pathDistance(x, z, RAIL) < 12 ||
      pathDistance(x, z, ROAD) < 5 ||
      pathDistance(x, z, TRAIL) < 2.4 ||
      Math.hypot(x - JEEP.x, z - JEEP.z) < 7,
  });
  return level;
}

export const mission5: MissionDefinition = {
  id: "night-operation",
  number: 5,
  name: "Night Operation",
  place: "Dresh Junction",
  brief: [
    "The plant is gone, but finished warheads left it by rail. Tonight the train stands at Dresh Junction before it moves on to a base that we do not know.",
    "Cut the power at the substation so that you can work in the dark. Put trackers on the three marked wagons, and take the guidance codes from Major Sorin's tent.",
    "Nobody must know you were there until the train has left. A jeep is hidden on the forest road in the south-east.",
  ],
  approaches: [
    "South fence: one panel behind the tents can be cut.",
    "Tracks: the rails run through gaps in the fence, with one guard on the west side.",
    "Under the trains: wagons hide you from the platform and the towers.",
  ],
  env: {
    time: "01:25, clear night",
    weather: "clear",
    sun: { azimuth: 2.5, height: 0.72, color: 0x9db8e8, power: 0.75 },
    sky: {
      top: 0x070d1c,
      horizon: 0x1c2a44,
      ground: 0x0d1118,
      cloud: 0x2a3650,
      cover: 0.3,
      stars: 1,
    },
    ambient: 1.35,
    fog: { color: 0x141f33, density: 0.0052 },
    daylight: 0.12,
    exposure: 1.7,
  },
  objectives: [
    {
      id: "enter",
      text: "Get into the rail yard",
      target: { x: -26, y: 3, z: 35 },
    },
    { id: "power", text: "Cut the power at the substation", target: "power" },
    {
      id: "trackers",
      text: "Attach trackers to the three marked wagons",
      target: "tracker-1",
    },
    {
      id: "codes",
      text: "Take the guidance codes from the command tent",
      target: "guidance-codes",
    },
    {
      id: "leave",
      text: "Reach the jeep on the forest road",
      hidden: true,
      target: "jeep",
    },
    {
      id: "major",
      text: "Take out Major Sorin",
      optional: true,
      target: { x: 13, y: 3, z: 27 },
    },
    {
      id: "timetable",
      text: "Photograph the timetable in the station",
      optional: true,
      target: "timetable",
    },
    {
      id: "dump",
      text: "Blow up the ammunition dump",
      optional: true,
      target: "dump-charge",
    },
    { id: "quiet", text: "Finish without an alarm", optional: true },
  ],
  loadout: [
    { weapon: "mr4", rounds: 90 },
    { weapon: "p9s", rounds: 60 },
    { weapon: "grenade", rounds: 1 },
  ],
  armor: 40,
  xp: 1700,
  parMinutes: 15,
  shots: [
    { from: [-52, 7, 6.5], to: [-44, 7, 7], look: [4, 3, -8] },
    { from: [-27.6, 3.6, 27], to: [-25, 3.6, 28], look: [-14, 3, 8] },
    { from: [30, 9, 34], to: [24, 9, 35], look: [-4, 2, -6] },
    { from: [20.6, 3.8, -15.4], to: [18.6, 3.8, -15], look: [-20, 3.4, -11] },
  ],
  build,
  start: (sim) => {
    sim.later(2.5, () =>
      sim.radio(
        "Ghost, the yard is lit from end to end. The substation in the south-east corner feeds all of it.",
      ),
    );
    sim.later(11, () =>
      sim.radio(
        "Press N for night vision. Once the lights are out, they are blind and you are not.",
      ),
    );
  },
  used: (sim, entry) => {
    if (entry.id === "power") {
      sim.flags.powerOff = 1;
      sim.complete("power");
      sim.message("The yard is dark", "good");
      sim.radio("Beautiful. Now the wagons and the tent.");
      sim.checkpoint("Power cut");
    }
    if (entry.id === "timetable") sim.complete("timetable");
    if (entry.id === "dump-charge") {
      sim.flags.countdown = 60;
      sim.message("60 seconds. Get away from the ammunition");
    }
    if (TRACKERS.includes(entry.id)) {
      const next = TRACKERS.find(
        (id) => !sim.interactives.find((one) => one.id === id)?.used,
      );
      if (next) sim.objective("trackers").target = next;
      else {
        sim.complete("trackers");
        sim.checkpoint("Trackers set");
      }
    }
    if (entry.id === "guidance-codes") {
      sim.complete("codes");
      sim.checkpoint("Guidance codes");
    }
    if (entry.id === "jeep")
      win(sim, "leave", "The train rolls on, and we know where it goes.");
  },
  tick: (sim, dt) => {
    reach(
      sim,
      "enter",
      "yard",
      "You are in the yard. The substation is on the east side.",
      "In the yard",
    );
    watchQuiet(sim);
    if (!sim.isDone("major") && downed(sim, "major")) {
      sim.complete("major");
      sim.radio("Sorin is down. They will need weeks to replace him.");
    }
    runCountdown(sim, dt, () => {
      sim.charges = sim.charges.filter((one) => one.tag !== "dump-charge");
      sim.explode({ x: -45, y: 3.4, z: -21 }, 600, 16, -1);
      for (let k = 0; k < 4; k += 1)
        sim.later(0.4 + k * 0.45, () =>
          sim.explode({ x: -51 + k * 4, y: 2.6, z: -26 }, 300, 11, -1),
        );
      sim.complete("dump");
      sim.raiseAlarm({ x: -45, y: 2, z: -18 });
    });
    if (
      sim.isDone("power") &&
      sim.isDone("codes") &&
      allUsed(sim, TRACKERS) &&
      !sim.objective("leave").shown
    ) {
      sim.reveal("leave");
      sim.enable("jeep");
      sim.radio(
        "That is everything. Take the road gate or the fence, and follow the forest road south to the jeep.",
      );
    }
  },
};

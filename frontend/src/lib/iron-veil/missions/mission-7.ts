import { LevelBuilder, seeded } from "../builder";
import type { MissionDefinition } from "../state";
import {
  downed,
  helicopterExit,
  patrol,
  post,
  reach,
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

const GROUNDS: [number, number, number, number] = [-62, -50, 62, 50];
const ROAD: Array<[number, number]> = [
  [0, 50],
  [0, 78],
  [-26, 104],
  [-20, 170],
];
const TRAIL: Array<[number, number]> = [
  [84, 104],
  [78, 60],
  [84, 10],
  [80, -40],
  [56, -62],
];
/** Centre of the headquarters, and its roof. */
const HQ = { x: 0, z: -16 };
const Y = 3;
const ROOF = Y + 0.1 + 3 * 3.2 + 0.24;
const HATCH = { x: -16, z: -22 };

function build() {
  const terrain = terrainFrom({
    half: 150,
    base: (x, z) => 3 + hills(x, z, 71, 4),
    rim: { from: 116, height: 26 },
    roads: [{ points: ROAD, width: 7, blend: 10, y: () => Y }],
    pads: [
      { rect: GROUNDS, y: Y, blend: 14 },
      { rect: [78, 98, 90, 110], y: 6, blend: 10 },
    ],
  });
  const b = new LevelBuilder(terrain);
  const random = seeded(717);
  const { level } = b;
  const y = Y;
  const in1 = y + 0.1;
  const in2 = in1 + 3.2;
  const in3 = in2 + 3.2;

  level.start = { x: 84, z: 104, yaw: -2.9 };
  level.labels = [
    { x: HQ.x, z: HQ.z, text: "Headquarters" },
    { x: 0, z: 22, text: "Parade ground" },
    { x: 44, z: 18, text: "Motor pool" },
    { x: -44, z: 28, text: "Guard barracks" },
    { x: -50, z: -28, text: "Power house" },
    { x: 46, z: -32, text: "Relay mast" },
  ];
  level.paint.push(
    { layer: "soil", kind: "path", points: TRAIL, width: 1.8, soft: 1.4 },
    { layer: "gravel", kind: "path", points: ROAD, width: 9, soft: 1.6 },
    { layer: "asphalt", kind: "path", points: ROAD, width: 6, soft: 0.5 },
    {
      layer: "asphalt",
      kind: "rect",
      x0: -26,
      z0: 0,
      x1: 26,
      z1: 50,
      soft: 0.5,
    },
    {
      layer: "asphalt",
      kind: "rect",
      x0: 24,
      z0: 4,
      x1: 60,
      z1: 34,
      soft: 0.5,
    },
    {
      layer: "gravel",
      kind: "rect",
      x0: -58,
      z0: -46,
      x1: 58,
      z1: 0,
      soft: 1.6,
    },
  );

  // Wall and gate. A fallen tree has opened the fence in the north-east.
  b.fence(-62, 50, -5.8, 50);
  b.fence(5.8, 50, 62, 50);
  b.fence(-62, -50, -62, 50);
  b.fence(62, -50, 62, 2);
  b.fence(62, 2, 62, 4.6, { id: "cut" });
  b.fence(62, 4.6, 62, 50);
  b.fence(-62, -50, 50, -50);
  b.fence(53.4, -50, 62, -50);
  mainGate(b, 0, 50, y, 1);
  hut(b, 10.4, 55, { y, door: "w", id: "gate-hut", w: 5, d: 4.4, desk: true });
  b.prop("signBoard", -8.6, 51.2, { y, text: "RESTRICTED" });
  b.prop("sandbags", -8.6, 55, { y });
  b.prop("hedgehog", -5, 63);
  item(b, "fence-east", "fenceCut", 62, y + 0.95, 3.3, "e", {
    label: "Cut fence",
    hold: 4,
    item: "fence-cut",
  });
  b.solid("wood", 51.4, y + 0.1, -53.6, 52, y + 0.62, -45.6, {
    color: 0x5b4a3a,
  });

  // Headquarters: three floors
  b.building({
    x: HQ.x,
    z: HQ.z,
    y,
    w: 46,
    d: 20,
    floors: 3,
    wall: "concrete",
    color: 0xb2b0a6,
    inside: 0xd8d4c4,
    dado: 0x5d3a34,
    trim: 0x33302b,
    floorMat: "tiles",
    roofHole: [
      HATCH.x - HQ.x - 0.8,
      HATCH.z - HQ.z - 0.3,
      HATCH.x - HQ.x + 0.8,
      HATCH.z - HQ.z + 1.3,
    ],
    doors: [
      { side: "s", at: 0, width: 2.4, height: 2.5, id: "hq-front" },
      { side: "n", at: 14, id: "hq-kitchen" },
      { side: "w", at: 5, id: "hq-side" },
    ],
    windows: [
      ...[-19, -15, -11, -5, 5, 11, 15, 19].flatMap((at) => [
        { side: "s" as const, at },
        { side: "s" as const, at, floor: 1 },
        { side: "s" as const, at, floor: 2 },
      ]),
      { side: "s", at: 0, floor: 1, width: 2.6 },
      { side: "s", at: 0, floor: 2, width: 2.6 },
      ...[-18, -12, -4, 4, 10, 18].flatMap((at) => [
        { side: "n" as const, at },
        { side: "n" as const, at, floor: 1 },
      ]),
      ...[-18, -4, 3].map((at) => ({ side: "n" as const, at, floor: 2 })),
      { side: "e", at: 5 },
      { side: "e", at: 5, floor: 1 },
      { side: "e", at: -5, floor: 1 },
    ],
    rooms: [
      // Ground floor: lobby in the middle, security in the west, mess in the east
      {
        axis: "z",
        at: -8,
        from: -9.7,
        to: 9.7,
        doors: [{ at: 5 }, { at: -6 }],
      },
      { axis: "z", at: 8.6, from: -9.7, to: 9.7, doors: [{ at: 6 }] },
      { axis: "x", at: 0, from: -22.7, to: -8, doors: [{ at: -15 }] },
      { axis: "x", at: 0, from: 8.6, to: 22.7, doors: [{ at: 15 }] },
      // First floor: officers. The west wing is behind the red door.
      {
        axis: "z",
        at: -8,
        from: -9.7,
        to: 9.7,
        floor: 1,
        doors: [{ at: 4, key: "red key card", id: "red-door" }],
      },
      {
        axis: "z",
        at: 8.6,
        from: -9.7,
        to: 9.7,
        floor: 1,
        doors: [{ at: 6 }, { at: -7 }],
      },
      { axis: "x", at: -1, from: 8.6, to: 22.7, floor: 1, doors: [{ at: 18 }] },
      {
        axis: "x",
        at: -1,
        from: -19.4,
        to: -8,
        floor: 1,
        doors: [{ at: -14 }],
      },
      // Second floor: war room and vault
      { axis: "z", at: -11, from: -9.7, to: 9.7, floor: 2, doors: [{ at: 3 }] },
      {
        axis: "z",
        at: 8.6,
        from: -9.7,
        to: 9.7,
        floor: 2,
        doors: [{ at: -4, key: "blue key card", id: "vault-door" }],
      },
    ],
    stairs: [
      { x: 7.4, z: 1.6, dir: "n", width: 1.7 },
      { x: -21.6, z: 1.6, dir: "s", width: 1.7, floor: 1 },
    ],
  });
  // Entrance: steps, columns, and a canopy
  b.solid("concrete", -6, y - 0.2, -6, 6, y + 0.08, -2.6, { color: 0x9c9a90 });
  for (const x of [-5.2, -2.2, 2.2, 5.2])
    b.box("concrete", x, y, -3.4, 0.6, 3.5, 0.6, { color: 0xc6c3b6 });
  b.solid("concrete", -6.4, y + 3.5, -6, 6.4, y + 3.95, -2.4, {
    color: 0xc0bdb0,
  });
  for (const x of [-3.6, 3.6]) b.ceilingLamp(x, y + 3.45, -4.2, 11);
  for (const [x, z] of [
    [-10, -1.5],
    [10, -1.5],
  ])
    b.prop("flagpole", x, z, { y });

  // Pillars, and more lamps in the big rooms
  for (const floor of [in1, in2, in3])
    for (const x of [-4.4, 4.4])
      for (const z of [-11, -18.4]) {
        b.box("concrete", x, floor, z, 0.62, 2.96, 0.62, { color: 0xc4bda9 });
        b.trim("wood", x, floor, z, 0.7, 1.05, 0.7, 0x5a3322);
        b.ceilingLamp(x * 1.45, floor + 2.92, z + 2.6, 5);
      }
  // Ground floor
  b.trim("wood", 0, in1, -12.5, 3, 0.012, 11, 0x6e2622);
  b.prop("desk", -4, -20.6, { y: in1 });
  b.prop("officeChair", -4, -21.8, { y: in1 });
  b.prop("mapBoard", -1, -25.5, { y: in1 });
  b.prop("sofa", 4.4, -6.9, { y: in1, turn: 2 });
  b.prop("sofa", -5.2, -6.9, { y: in1, turn: 2 });
  for (const z of [-9, -13.4]) b.prop("bench", -7.3, z, { y: in1, turn: 1 });
  b.prop("consoleBank", -15, -25, { y: in1 });
  b.prop("screenWall", -19.8, -25.5, { y: in1, scale: 0.9 });
  b.prop("officeChair", -15, -23.7, { y: in1 });
  furnishOffice(b, -20, -20, 1, in1);
  b.prop("serverRack", -9, -25.2, { y: in1 });
  b.prop("serverRack", -10, -25.2, { y: in1 });
  for (const x of [-20.6, -18.2]) b.prop("bunk", x, -13.8, { y: in1 });
  b.prop("table", -13, -10, { y: in1 });
  b.prop("bench", -13, -9, { y: in1 });
  b.prop("bench", -13, -11, { y: in1 });
  for (const x of [-10.4, -9.6]) b.prop("locker", x, -15.4, { y: in1 });
  for (const x of [12, 17]) {
    b.prop("table", x, -10.6, { y: in1 });
    b.prop("bench", x, -9.6, { y: in1 });
    b.prop("bench", x, -11.6, { y: in1 });
  }
  b.prop("sink", 20, -25.2, { y: in1 });
  b.prop("table", 17.4, -20.4, { y: in1 });
  b.prop("shelf", 10.6, -25.2, { y: in1 });
  b.prop("cabinet", 21.8, -19, { y: in1, turn: 3 });
  item(b, "red-card", "keycard", -20, in1 + 0.82, -20, "e", {
    label: "Take red key card",
    hold: 0,
    item: "red key card",
  });
  item(b, "hq-cameras", "terminal", -15, in1 + 1.15, -24.7, "s", {
    label: "Switch off the cameras",
    hold: 2.5,
  });
  item(b, "hq-ammo", "ammo", -17, in1 + 1.2, -15.6, "s");
  item(b, "hq-med", "medkit", 20, in1 + 1, -25, "s");
  item(b, "hq-alarm", "alarm", 2.4, in1 + 1.4, -25.6, "s");
  b.prop("table", -17, -15.6, { y: in1 });

  // First floor
  b.trim("wood", 0, in2, -12.5, 3, 0.012, 11, 0x6e2622);
  b.prop("table", -2.4, -21, { y: in2 });
  for (const z of [-20, -22]) b.prop("bench", -2.4, z, { y: in2 });
  b.prop("sofa", -7.2, -20.4, { y: in2, turn: 1 });
  b.prop("mapBoard", -1, -25.5, { y: in2 });
  b.prop("cabinet", 1.8, -6.7, { y: in2, turn: 2 });
  b.prop("sofa", -6, -6.9, { y: in2, turn: 2 });
  furnishOffice(b, 14.4, -9.6, 2, in2);
  b.prop("sofa", 21.6, -10, { y: in2, turn: 3 });
  b.prop("safe", 21.8, -14.4, { y: in2, turn: 3 });
  b.prop("mapBoard", 13.6, -16.7, { y: in2, turn: 0 });
  furnishOffice(b, 12.4, -21.4, 1, in2);
  for (const x of [16, 17.4, 18.8, 20.2])
    b.prop("cabinet", x, -25.4, { y: in2 });
  furnishOffice(b, -13, -21.4, 1, in2);
  furnishOffice(b, -11.4, -11, 2, in2);
  b.prop("bed", -17.4, -24, { y: in2 });
  b.prop("locker", -15.6, -25.4, { y: in2 });
  item(b, "blue-card", "keycard", 14.4, in2 + 0.82, -9.6, "n", {
    label: "Take blue key card",
    hold: 0,
    item: "blue key card",
  });
  item(b, "roster", "evidence", 12.4, in2 + 0.82, -21.4, "e", {
    label: "Take the officer list",
    hold: 1.5,
    item: "Officer list",
  });
  item(b, "hq-armor", "armor", 20.2, in2 + 1.3, -25, "s");

  // Second floor
  b.prop("screenWall", -4.4, -25.5, { y: in3 });
  b.prop("screenWall", 2, -25.5, { y: in3 });
  b.prop("consoleBank", -4.4, -22, { y: in3, turn: 0 });
  b.prop("consoleBank", 1.6, -22, { y: in3, turn: 0 });
  b.prop("table", -2.6, -13.4, { y: in3, scale: 1.25 });
  b.prop("table", 0.2, -13.4, { y: in3, scale: 1.25 });
  for (const x of [-3.4, -1.4, 0.8])
    for (const [z, turn] of [
      [-14.8, 0],
      [-12, 2],
    ])
      b.prop("officeChair", x, z, { y: in3, turn });
  b.prop("mapBoard", 6, -6.5, { y: in3, turn: 2 });
  b.prop("serverRack", -10, -25, { y: in3 });
  b.prop("serverRack", -9, -25, { y: in3 });
  b.prop("safe", 21.8, -20, { y: in3, turn: 3 });
  b.prop("table", 15, -20, { y: in3 });
  for (const x of [11, 12.2, 13.4, 14.6])
    b.prop("serverRack", x, -25.2, { y: in3 });
  for (const x of [11.4, 14, 16.6, 19.2]) b.prop("shelf", x, -7, { y: in3 });
  b.prop("ammoCrate", 21.4, -10, { y: in3, turn: 1 });
  b.prop("crate", -20.8, -24.6, { y: in3 });
  b.prop("locker", -12, -25.3, { y: in3 });
  item(b, "war-room", "terminal", -4.4, in3 + 1.15, -21.6, "s", {
    label: "Copy the war room files",
    hold: 6,
  });
  item(b, "launch-keys", "documents", 15, in3 + 0.85, -19.8, "s", {
    label: "Take the launch plans",
    hold: 1.5,
    item: "Launch plans",
  });
  item(b, "hq-grenades", "grenades", 21.2, in3 + 0.6, -10, "w");
  b.ladder(HATCH.x, HATCH.z, in3, ROOF + 0.05, "n");
  for (const [x, z] of [
    [-19, -10],
    [-14, -21],
    [0, -10],
    [0, -21],
    [15, -10],
    [15, -21],
  ]) {
    b.ceilingLamp(x, in1 + 2.92, z, 9);
    b.ceilingLamp(x, in2 + 2.92, z, 9);
    b.ceilingLamp(x, in3 + 3.12, z, 9);
  }

  // Roof with a landing pad
  for (const [x0, z0, x1, z1] of [
    [-1.1, 1.3, 1.1, 1.6],
    [-1.1, -0.3, -0.8, 1.3],
    [0.8, -0.3, 1.1, 1.3],
  ])
    b.solid(
      "metal",
      HATCH.x + x0,
      ROOF,
      HATCH.z + z0,
      HATCH.x + x1,
      ROOF + 0.5,
      HATCH.z + z1,
      { color: 0x6d7268 },
    );
  for (let k = 0; k < 28; k += 1) {
    const angle = (k / 28) * Math.PI * 2;
    b.trim(
      "metal",
      2 + Math.sin(angle) * 7.4,
      ROOF,
      HQ.z + Math.cos(angle) * 7.4,
      0.7,
      0.012,
      0.7,
      0xd9d6c4,
    );
  }
  for (const [x, w, d] of [
    [0.7, 0.5, 4.4],
    [3.3, 0.5, 4.4],
    [2, 2.2, 0.5],
  ])
    b.trim("metal", x, ROOF, HQ.z, w, 0.012, d, 0xd9d6c4);
  b.prop("airUnit", 17, -21, { y: ROOF });
  b.prop("airUnit", 17, -13, { y: ROOF });
  b.prop("satDish", 20, -17, { y: ROOF, turn: 1 });
  b.prop("satDish", -20, -10, { y: ROOF });
  b.wallLamp(-13, ROOF + 0.6, -25.7, "s", 9);
  b.wallLamp(12, ROOF + 0.6, -25.7, "s", 9);

  // Grounds
  warehouse(b, 45, 19, {
    y,
    w: 22,
    d: 16,
    gate: "w",
    back: "s",
    id: "motor",
    random,
    color: 0x5e6862,
  });
  item(b, "motor-charges", "charges", 48, y + 1.1, 19.3, "s");
  item(b, "motor-ammo", "ammo", 42, y + 1.1, 19.3, "s");
  barracks(b, -44, 29, { y, id: "guards", wall: "brick", color: 0xb0a39a });
  hut(b, -50, -28, {
    y,
    w: 8,
    d: 6,
    door: "e",
    id: "power-house",
    wall: "concrete",
    windows: false,
  });
  b.prop("generator", -51.6, -26.8, { y: in1 });
  b.prop("transformer", -50, -34.6, { y });
  b.prop("transformer", -54, -34.6, { y });
  b.box("metal", -52, y + 0.95, -30.75, 0.7, 0.9, 0.18, {
    color: 0x8c2a1e,
    block: false,
  });
  item(b, "power", "valve", -52, y + 1.4, -30.6, "s", {
    label: "Cut the power",
    hold: 3,
  });
  b.prop("radioMast", 46, -32, { y });
  b.fence(41, -37, 51, -37, { height: 2.2, wire: false });
  b.fence(41, -37, 41, -27, { height: 2.2, wire: false });
  b.fence(51, -37, 51, -27, { height: 2.2, wire: false });
  item(b, "mast-charge", "plantCharge", 46, y + 1, -30.4, "s", {
    label: "Plant charge on the mast",
    hold: 3,
  });
  b.prop("apc", -18, 12, { y, turn: 1 });
  b.prop("apc", 18, 26, { y, turn: 0 });
  b.prop("jeep", 14, 6, { y, turn: 1 });
  b.prop("jeep", 20, 6, { y, turn: 1 });
  b.prop("truck", 31, 38, { y, turn: 1 });
  b.prop("loudspeaker", -24, 3, { y });
  for (const x of [-9, 9])
    for (const z of [8, 16]) b.prop("barrierBlock", x, z, { y, turn: 0 });
  for (const [x, z] of [
    [-6, 30],
    [6, 36],
  ])
    b.prop("sandbags", x, z, { y });
  b.tower(-56, 44, "e", { searchlight: 2 });
  b.tower(56, 44, "w", { searchlight: -2, soldier: { role: "sniper" } });
  b.tower(-56, -44, "e", { searchlight: 1, soldier: { minDifficulty: 1 } });
  for (const [x, z, turn] of [
    [-12, 22, 1],
    [12, 22, 3],
    [-12, 42, 1],
    [12, 42, 3],
    [-30, -2, 0],
    [30, -2, 0],
    [36, -42, 2],
    [-34, -42, 2],
  ] as const)
    b.lampPost(x, z, turn, 34, 0xe8ecff);
  level.cameras.push(
    {
      id: "cam-front",
      x: 7.4,
      y: y + 3.3,
      z: -5.6,
      yaw: 0.2,
      sweep: 1,
      range: 19,
    },
    {
      id: "cam-back",
      x: 8,
      y: y + 3.3,
      z: -26.4,
      yaw: 2.7,
      sweep: 0.9,
      range: 17,
    },
    {
      id: "cam-lobby",
      x: -7.6,
      y: in1 + 2.7,
      z: -25.4,
      yaw: 0.6,
      sweep: 0.6,
      range: 15,
    },
    {
      id: "cam-war",
      x: 8.2,
      y: in3 + 2.7,
      z: -6.6,
      yaw: -2.4,
      sweep: 0.6,
      range: 15,
    },
  );

  // Soldiers
  post(b, "guard", 3.4, 47, 0);
  post(b, "guard", -3.4, 54, 0);
  post(b, "soldier", -3, -2, 0);
  post(b, "soldier", 3, -2, 0);
  post(b, "guard", -5.6, -22.9, 0, { y: in1 });
  post(b, "commando", 3.4, -23, 0, { y: in1 });
  post(b, "leader", -17.4, -20, 1.4, { y: in1 });
  post(b, "guard", -15, -23.2, Math.PI, { y: in1 });
  post(b, "soldier", 12, -13, 1.5, { y: in1 });
  post(b, "guard", 14, -21.6, 0, { y: in1 });
  post(b, "leader", 14.4, -11.4, 0, { y: in2, tag: "general" });
  post(b, "commando", 11, -14.6, -1, { y: in2 });
  post(b, "commando", -11, -14.6, -1.3, { y: in2 });
  post(b, "heavy", -9.6, -8.4, 1.2, { y: in3 });
  post(b, "commando", 5.6, -19, -1.6, { y: in3 });
  post(b, "guard", -1.4, -20.6, Math.PI, { y: in3 });
  post(b, "soldier", 8, -9, 0.4, { y: ROOF, minDifficulty: 1 });
  post(b, "guard", -44.4, -26.6, 1.5);
  patrol(
    b,
    "commando",
    [
      [0, -8.4, 3],
      [0, -23.6, 4],
    ],
    { y: in1 },
  );
  patrol(
    b,
    "soldier",
    [
      [2, -9, 4],
      [2, -23.4, 3],
      [-5.6, -14, 3],
    ],
    { y: in2 },
  );
  patrol(
    b,
    "commando",
    [
      [-7, -17.6, 4],
      [5, -17.6, 3],
      [5, -9.4, 3],
      [-7, -9.4, 2],
    ],
    { y: in3 },
  );
  patrol(b, "soldier", [
    [-20, 4, 3],
    [20, 2.6, 3],
    [24.6, 30, 3],
    [-20, 34, 3],
  ]);
  patrol(b, "soldier", [
    [-14, 44, 4],
    [-58, 38, 3],
    [-58, 14, 3],
    [-30, 14, 3],
  ]);
  patrol(b, "leader", [
    [28, -4, 3],
    [28, -32, 3],
    [-28, -32, 3],
    [-28, -4, 3],
  ]);
  patrol(b, "soldier", [
    [-28, -40, 4],
    [28, -40, 3],
  ]);
  patrol(b, "guard", [
    [38, -24, 4],
    [56, -24, 3],
    [56, -42, 4],
    [38, -42, 2],
  ]);
  patrol(
    b,
    "commando",
    [
      [58, -6, 4],
      [58, 32, 4],
      [32, 34, 3],
      [32, 6, 3],
    ],
    { minDifficulty: 1 },
  );
  patrol(b, "heavy", [
    [0, 12, 4],
    [0, 28, 4],
  ]);
  patrol(b, "guard", [
    [-42, -22, 3],
    [-42, -38, 3],
    [-56, -40, 3],
    [-42, -38],
  ]);
  clutter(b, random, [-58, -46, 58, 46], 26, {
    y,
    keep: (x, z) =>
      rectDistance(x, z, [-23, -26, 23, 0]) < 3 ||
      Math.abs(x) < 6 ||
      Math.hypot(x - 51.7, z + 49) < 7,
  });

  level.reinforcements = [
    { x: 0, z: 60 },
    { x: -34, z: 24 },
    { x: 30, z: 30 },
  ];
  level.zones = [
    { id: "grounds", x0: -61.4, z0: -49.4, x1: 61.4, z1: 49.4 },
    { id: "hq", x0: -22.6, z0: -25.6, x1: 22.6, z1: -6.4 },
  ];

  const clear = (x: number, z: number) =>
    rectDistance(x, z, GROUNDS) < 7 ||
    pathDistance(x, z, ROAD) < 7 ||
    pathDistance(x, z, TRAIL) < 2.4 ||
    Math.hypot(x - level.start.x, z - level.start.z) < 5;
  b.forest({ random, count: 1000, half: 144, clear });
  b.rocks({
    random,
    count: 180,
    half: 140,
    clear: (x, z) =>
      rectDistance(x, z, GROUNDS) < 4 ||
      pathDistance(x, z, ROAD) < 5 ||
      pathDistance(x, z, TRAIL) < 2.4,
  });
  return level;
}

export const mission7: MissionDefinition = {
  id: "enemy-headquarters",
  number: 7,
  name: "Enemy Headquarters",
  place: "Mount Orlo",
  brief: [
    "Colonel Volkh runs all of this from a headquarters on Mount Orlo. Commandos guard it, and tonight a storm covers the mountain.",
    "Get inside. The red key card opens the west wing on the first floor, and the blue one opens the vault next to the war room. Copy the war room files, and take the launch plans from the vault.",
    "Then climb to the roof. Raven 2 will fly through the storm to pick you up there.",
  ],
  approaches: [
    "North-east corner: a fallen tree has opened the fence, close to the kitchen door.",
    "East fence: cut a panel behind the motor pool.",
    "Power house: without power the cameras and searchlights are blind, and so are the guards.",
  ],
  env: {
    time: "23:50, thunderstorm",
    weather: "storm",
    sun: { azimuth: 2.2, height: 0.7, color: 0x8ea4c8, power: 0.55 },
    sky: {
      top: 0x0b1018,
      horizon: 0x26303c,
      ground: 0x12161a,
      cloud: 0x2c3743,
      cover: 1,
      stars: 0,
    },
    ambient: 1.25,
    fog: { color: 0x1c252e, density: 0.0078 },
    daylight: 0.16,
    exposure: 1.65,
  },
  objectives: [
    {
      id: "enter",
      text: "Get inside the headquarters",
      target: { x: 14, y: 4, z: -26 },
    },
    { id: "red", text: "Find the red key card", target: "red-card" },
    { id: "blue", text: "Find the blue key card", target: "blue-card" },
    { id: "files", text: "Copy the war room files", target: "war-room" },
    {
      id: "plans",
      text: "Take the launch plans from the vault",
      target: "launch-keys",
    },
    {
      id: "leave",
      text: "Climb to the roof and board the helicopter",
      hidden: true,
      target: { x: HATCH.x, y: ROOF - 2, z: HATCH.z },
    },
    {
      id: "general",
      text: "Take out General Harkov",
      optional: true,
      target: { x: 14.4, y: 7, z: -11 },
    },
    {
      id: "roster",
      text: "Take the officer list from the archive",
      optional: true,
      target: "roster",
    },
    {
      id: "mast",
      text: "Blow up the relay mast",
      optional: true,
      target: "mast-charge",
    },
    { id: "quiet", text: "Finish without an alarm", optional: true },
  ],
  loadout: [
    { weapon: "mr4", rounds: 150 },
    { weapon: "p9s", rounds: 60 },
    { weapon: "grenade", rounds: 3 },
  ],
  armor: 80,
  xp: 2200,
  parMinutes: 18,
  shots: [
    { from: [20, 6, 36], to: [14, 6, 38], look: [-2, 8, -10] },
    { from: [1.6, 11.7, -7.2], to: [0.4, 11.6, -7.6], look: [-3, 10.4, -25] },
    { from: [-1.6, 5.4, -7.2], to: [-0.6, 5.3, -8], look: [3.4, 4.6, -25] },
    { from: [-30, 9, 24], to: [-26, 9, 28], look: [4, 6, -8] },
  ],
  build,
  start: (sim) => {
    sim.later(2.5, () =>
      sim.radio(
        "Ghost, the storm hides your steps and your shots. Follow the trail north, and look for the fallen tree.",
      ),
    );
    sim.later(11, () =>
      sim.radio(
        "These are not conscripts. Commandos hunt in pairs, and the heavy ones do not stop for a few rounds.",
      ),
    );
  },
  used: (sim, entry) => {
    if (entry.id === "red-card") {
      sim.complete("red");
      sim.checkpoint("Red key card");
    }
    if (entry.id === "blue-card") {
      sim.complete("blue");
      sim.checkpoint("Blue key card");
    }
    if (entry.id === "roster") sim.complete("roster");
    if (entry.id === "hq-cameras") {
      for (const camera of sim.cameras) camera.alive = false;
      sim.message("Cameras are off", "good");
    }
    if (entry.id === "power") {
      sim.flags.powerOff = 1;
      sim.message("The power is out. Press N for night vision", "good");
      sim.radio("The whole mountain just went dark.");
    }
    if (entry.id === "war-room") {
      sim.complete("files");
      sim.radio(
        "I am reading it now. Skarn, three launchers, tomorrow at sunrise. Volkh is already there.",
      );
      sim.checkpoint("War room files");
    }
    if (entry.id === "launch-keys") {
      sim.complete("plans");
      sim.checkpoint("Launch plans");
    }
    if (entry.id === "mast-charge") {
      sim.message("The charge goes off in 30 seconds");
      sim.later(30, () => {
        sim.charges = sim.charges.filter((one) => one.tag !== "mast-charge");
        sim.explode({ x: 46, y: 4, z: -32 }, 520, 11, -1);
        sim.complete("mast");
        sim.raiseAlarm({ x: 46, y: 3, z: -24 });
      });
    }
  },
  tick: (sim) => {
    reach(
      sim,
      "enter",
      "hq",
      "You are inside. The security room is in the west wing on this floor. Start there.",
      "Inside",
    );
    watchQuiet(sim);
    if (!sim.isDone("general") && downed(sim, "general"))
      sim.complete("general");
    if (
      sim.isDone("files") &&
      sim.isDone("plans") &&
      !sim.objective("leave").shown
    ) {
      sim.reveal("leave");
      sim.radio(
        "Get to the roof. The ladder is in the room west of the war room.",
      );
    }
    helicopterExit(
      sim,
      { x: 2, z: HQ.z },
      {
        id: "leave",
        reason: "You left the mountain with the launch plans.",
        near: 40,
        ready: sim.isDone("plans") && sim.isDone("files"),
        line: "Raven 2, coming in through the storm. Stay clear of the pad.",
      },
    );
  },
};

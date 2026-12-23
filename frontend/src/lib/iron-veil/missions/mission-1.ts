import { LevelBuilder, seeded } from "../builder";
import type { MissionDefinition } from "../state";
import {
  furnishBarracks,
  furnishOffice,
  hills,
  pathDistance,
  rectDistance,
  terrainFrom,
} from "./shared";

const BASE: [number, number, number, number] = [-62, -48, 62, 48];
const ROAD: Array<[number, number]> = [
  [10, 30],
  [10, 72],
  [22, 96],
  [48, 118],
  [96, 132],
  [170, 138],
];
const RIVER: Array<[number, number]> = [
  [-170, -66],
  [-110, -76],
  [-50, -84],
  [10, -80],
  [60, -88],
  [120, -78],
  [170, -86],
];
const DITCH: Array<[number, number]> = [
  [-30, -84],
  [-30, -36],
];
const TRACK: Array<[number, number]> = [
  [-66, 104],
  [-78, 62],
  [-74, 20],
  [-80, -30],
  [-58, -66],
];
const LANDING = { x: 88, z: -124 };

function build() {
  const terrain = terrainFrom({
    half: 170,
    base: (x, z) =>
      hills(x + 40, z, 52, 5.5) +
      2 +
      Math.max(0, z - 60) * 0.1 +
      Math.max(0, -x - 70) * 0.09,
    rim: { from: 132, height: 26 },
    pads: [
      { rect: BASE, y: 0, blend: 26 },
      {
        rect: [LANDING.x - 13, LANDING.z - 13, LANDING.x + 13, LANDING.z + 13],
        y: 2,
        blend: 16,
      },
      { rect: [-76, 100, -64, 110], y: 11, blend: 14 },
      { rect: [64, -112, 71, -97], y: 0.15, blend: 7 },
      { rect: [64, -75, 71, -64], y: 0.15, blend: 7 },
    ],
    roads: [
      {
        points: ROAD,
        width: 7,
        blend: 9,
        y: (x, z) => Math.max(0, (Math.hypot(x - 10, z - 60) - 12) * 0.03),
      },
    ],
    cuts: [
      { points: RIVER, width: 7, bank: 9, bottom: -2.6 },
      { points: DITCH, width: 2.4, bank: 1.7, bottom: -1.9 },
    ],
    water: { level: -1.75, points: RIVER, width: 24 },
  });
  const b = new LevelBuilder(terrain);
  const random = seeded(41);
  const { level } = b;

  level.start = { x: -70, z: 106, yaw: 2.45 };
  level.labels = [
    { x: 28, z: -23, text: "HQ" },
    { x: -40, z: -24, text: "Barracks A" },
    { x: -40, z: -4, text: "Barracks B" },
    { x: -38, z: 27, text: "Warehouse" },
    { x: 3, z: -8, text: "Security" },
    { x: 48, z: 30, text: "Fuel depot" },
    { x: 24, z: 33, text: "Motor pool" },
    { x: LANDING.x, z: LANDING.z, text: "Extraction" },
  ];

  // Ground paint: later strokes lie on top.
  level.paint.push(
    { layer: "soil", kind: "rect", x0: -61, z0: -47, x1: 61, z1: 47, soft: 5 },
    { layer: "soil", kind: "path", points: TRACK, width: 2.2, soft: 1.6 },
    { layer: "soil", kind: "path", points: RIVER, width: 22, soft: 5 },
    { layer: "gravel", kind: "path", points: RIVER, width: 11, soft: 4 },
    { layer: "gravel", kind: "path", points: ROAD, width: 9, soft: 1.6 },
    { layer: "asphalt", kind: "path", points: ROAD, width: 6, soft: 0.5 },
    {
      layer: "gravel",
      kind: "rect",
      x0: 30,
      z0: 16,
      x1: 60,
      z1: 46,
      soft: 1.5,
    },
    {
      layer: "asphalt",
      kind: "rect",
      x0: -20,
      z0: -16,
      x1: 52,
      z1: 14,
      soft: 0.4,
    },
    {
      layer: "asphalt",
      kind: "rect",
      x0: -20,
      z0: 14,
      x1: 38,
      z1: 44,
      soft: 0.4,
    },
    {
      layer: "asphalt",
      kind: "path",
      points: [
        [-54, 9],
        [-18, 9],
      ],
      width: 7,
      soft: 0.5,
    },
    {
      layer: "gravel",
      kind: "rect",
      x0: -24,
      z0: -44,
      x1: 6,
      z1: -20,
      soft: 1.2,
    },
    {
      layer: "asphalt",
      kind: "rect",
      x0: -19,
      z0: -42,
      x1: 1,
      z1: -22,
      soft: 0.3,
    },
    {
      layer: "gravel",
      kind: "rect",
      x0: LANDING.x - 9,
      z0: LANDING.z - 9,
      x1: LANDING.x + 9,
      z1: LANDING.z + 9,
      soft: 3,
    },
  );

  // Perimeter. The west side has a worn panel that can be cut open.
  b.perimeterWall(-62, 48, 4.4, 48);
  b.perimeterWall(15.6, 48, 62, 48);
  b.perimeterWall(62, -48, 62, 48);
  b.fence(-62, -48, -32.6, -48);
  b.fence(-27.4, -48, 62, -48);
  b.fence(-62, -48, -62, 13);
  b.fence(-62, 13, -62, 15.6, { id: "cut" });
  b.fence(-62, 15.6, -62, 48);
  // Storm drain where the ditch passes under the fence.
  b.solid("concrete", -32.7, -2.6, -48.5, -31.4, 0.5, -47.4, {
    color: 0xb8b6aa,
  });
  b.solid("concrete", -28.6, -2.6, -48.5, -27.3, 0.5, -47.4, {
    color: 0xb8b6aa,
  });
  b.solid("concrete", -32.7, -0.62, -48.5, -27.3, 0.5, -47.4, {
    color: 0xb8b6aa,
  });
  b.fence(-32.6, -48, -27.4, -48, { height: 2.1, floor: 0.5 });

  // Main gate and guard house.
  b.door({
    id: "gate-w",
    x: 4.6,
    y: 0,
    z: 48,
    width: 5.3,
    height: 2.7,
    axis: "x",
    sign: 1,
    kind: "gate",
  });
  b.door({
    id: "gate-e",
    x: 15.4,
    y: 0,
    z: 48,
    width: 5.3,
    height: 2.7,
    axis: "x",
    sign: -1,
    kind: "gate",
  });
  b.door({
    id: "barrier",
    x: 6.4,
    y: 0,
    z: 54,
    width: 7,
    height: 1.2,
    axis: "x",
    sign: 1,
    kind: "barrier",
  });
  b.building({
    x: 19.5,
    z: 51.5,
    w: 5.4,
    d: 4.6,
    wall: "plaster",
    color: 0xb7bda6,
    storey: 2.8,
    doors: [{ side: "w", at: -0.8, width: 1.05 }],
    windows: [
      { side: "w", at: 1, width: 1, sill: 1.05 },
      { side: "s", at: 0, width: 2.4, sill: 1.05 },
      { side: "n", at: 0, width: 1.4, sill: 1.05 },
    ],
  });
  furnishOffice(b, 20.6, 52.3, 0, 0.1);
  b.prop("cabinet", 21.7, 49.8, { y: 0.1, turn: 3 });
  b.ceilingLamp(19.5, 2.6, 51.5, 6);
  b.prop("sandbags", 2.6, 52.6);
  b.prop("sandbags", 1, 53.8, { turn: 1 });
  b.prop("barrierBlock", 6.6, 62, { turn: 0 });
  b.prop("barrierBlock", 13.6, 67.5, { turn: 0 });
  b.prop("hedgehog", 3.4, 60.4);
  b.prop("hedgehog", 16.8, 61.5, { tilt: 0.4 });
  b.prop("signBoard", 3.4, 56.6, { text: "RESTRICTED AREA" });
  b.prop("signBoard", -61.7, 36, { turn: 3, text: "NO ENTRY" });

  // Headquarters: two floors, two stairs in, and the commander's office upstairs.
  b.building({
    x: 28,
    z: -25,
    w: 28,
    d: 15,
    floors: 2,
    wall: "plaster",
    color: 0xc3bda2,
    inside: 0xd6d6c4,
    trim: 0x47503f,
    doors: [
      { side: "s", at: 0, width: 2, height: 2.3, id: "hq-front" },
      { side: "w", at: 3.6, id: "hq-side" },
      { side: "n", at: 10.4, id: "hq-back" },
    ],
    windows: [
      ...[-11, -7.6, -4.2, 4.2, 7.6, 11].map((at) => ({
        side: "s" as const,
        at,
      })),
      ...[-11, -7.6, -4.2, 0, 4.2, 7.6, 11].map((at) => ({
        side: "s" as const,
        at,
        floor: 1,
      })),
      ...[-10.5, -6.5, -2, 3, 7].map((at) => ({
        side: "n" as const,
        at,
        bars: true,
      })),
      ...[-10.5, -6.5, -2, 3, 7, 11].map((at) => ({
        side: "n" as const,
        at,
        floor: 1,
      })),
      { side: "w", at: -3.4 },
      { side: "w", at: -3.4, floor: 1 },
      { side: "e", at: 0, bars: true },
      { side: "e", at: 2.6, floor: 1 },
    ],
    rooms: [
      {
        axis: "x",
        at: 1.4,
        from: -13.7,
        to: -2.2,
        doors: [{ at: -9.5 }, { at: -4.2 }],
      },
      { axis: "x", at: 1.4, from: 2.2, to: 13.7, doors: [{ at: 6.4 }] },
      { axis: "x", at: -1.4, from: -13.7, to: -2.2, doors: [{ at: -8 }] },
      { axis: "x", at: -1.4, from: 2.2, to: 8.2, doors: [{ at: 5 }] },
      { axis: "z", at: -2.2, from: -7.2, to: -1.4 },
      { axis: "z", at: -7, from: 1.4, to: 7.2 },
      { axis: "z", at: 2.2, from: -7.2, to: -1.4 },
      {
        axis: "z",
        at: 8.2,
        from: -7.2,
        to: -1.4,
        doors: [{ at: -3, open: true }],
      },
      // Upper floor
      {
        axis: "x",
        at: 1.4,
        from: -13.7,
        to: 13.7,
        floor: 1,
        doors: [
          { at: -10 },
          { at: -3 },
          { at: 7.4, id: "office", key: "office key card", kind: "steel" },
        ],
      },
      {
        axis: "x",
        at: -1.4,
        from: -13.7,
        to: 2.2,
        floor: 1,
        doors: [{ at: -8 }, { at: 0 }],
      },
      { axis: "z", at: -5.5, from: -7.2, to: -1.4, floor: 1 },
      { axis: "z", at: -6.4, from: 1.4, to: 7.2, floor: 1 },
      { axis: "z", at: 3.4, from: 1.4, to: 7.2, floor: 1 },
      { axis: "z", at: 2.2, from: -7.2, to: -1.4, floor: 1 },
    ],
    stairs: [{ x: 12.98, z: -1.2, dir: "n", width: 1.35 }],
  });
  const hy = 0.1;
  const hy2 = 3.3;
  // Ground floor
  b.prop("bench", 25.2, -18.6, { y: hy, turn: 1 });
  b.prop("bench", 30.8, -18.6, { y: hy, turn: 3 });
  b.prop("mapBoard", 23.4, -18.05 - 5.4, { y: hy, turn: 2 });
  furnishOffice(b, 17.4, -20.4, 1, hy);
  b.prop("cabinet", 15, -23.1, { y: hy });
  b.prop("cabinet", 19.4, -18.1, { y: hy, turn: 2 });
  furnishOffice(b, 24, -20.6, 2, hy);
  b.prop("serverRack", 15.2, -31.6, { y: hy });
  b.prop("serverRack", 16.2, -31.6, { y: hy });
  b.prop("serverRack", 17.2, -31.6, { y: hy });
  b.prop("monitorDesk", 21, -31.5, { y: hy });
  b.prop("officeChair", 21, -30.4, { y: hy, turn: 2 });
  b.prop("table", 35.6, -20.4, { y: hy, turn: 1 });
  b.prop("bench", 34.3, -20.4, { y: hy, turn: 1 });
  b.prop("bench", 36.9, -20.4, { y: hy, turn: 1 });
  b.prop("sink", 39.4, -18.1, { y: hy, turn: 2 });
  b.prop("shelf", 32.6, -31.8, { y: hy });
  b.prop("ammoCrate", 34.9, -31.6, { y: hy });
  b.prop("ammoCrate", 34.9, -31.6, { y: hy + 0.45, tilt: 0.1 });
  for (const [x, z] of [
    [18, -21],
    [24, -21],
    [28, -20],
    [35, -21],
    [18, -29],
    [28, -29],
    [33, -29],
    [36.8, -29],
    [20, -25],
    [35, -25],
  ])
    b.ceilingLamp(x, hy + 2.86, z, 7);
  // Upper floor
  b.prop("table", 18, -21, { y: hy2 });
  b.prop("table", 20, -21, { y: hy2 });
  for (const x of [17.2, 18.6, 20, 21.2]) {
    b.prop("officeChair", x, -19.9, { y: hy2, turn: 2 });
    b.prop("officeChair", x, -22, { y: hy2 });
  }
  b.prop("mapBoard", 14.45, -20.7, { y: hy2, turn: 1 });
  furnishOffice(b, 24.4, -20, 2, hy2);
  furnishOffice(b, 28, -20, 2, hy2);
  b.prop("cabinet", 30.7, -23.1, { y: hy2 });
  b.prop("bed", 15.4, -30.6, { y: hy2 });
  b.prop("bed", 17.8, -30.6, { y: hy2 });
  b.prop("locker", 20.6, -32, { y: hy2 });
  b.prop("cabinet", 24.4, -32, { y: hy2 });
  b.prop("shelf", 27.6, -32, { y: hy2 });
  // Commander's office (south east corner)
  b.prop("desk", 36.4, -20.6, { y: hy2, turn: 3 });
  b.prop("officeChair", 37.3, -20.6, { y: hy2, turn: 3 });
  b.prop("sofa", 34.4, -18.1, { y: hy2, turn: 2 });
  b.prop("safe", 33, -23.05, { y: hy2 });
  b.prop("mapBoard", 31.55, -19.6, { y: hy2, turn: 1 });
  b.prop("cabinet", 41.35, -22.4, { y: hy2, turn: 3 });
  b.prop("cabinet", 41.35, -21.4, { y: hy2, turn: 3 });
  b.prop("shelf", 38.6, -23.2, { y: hy2 });
  b.box("sandbag", 36.2, hy2, -20.6, 3.4, 0.012, 2.6, {
    color: 0x5b2720,
    block: false,
  });
  b.box("sandbag", 36.2, hy2 + 0.002, -20.6, 3.0, 0.012, 2.2, {
    color: 0x84765a,
    block: false,
  });
  for (const [x, z] of [
    [18, -21],
    [26, -21],
    [36, -20.5],
    [18, -29],
    [27, -29],
    [22, -25],
    [34, -29],
    [31, -25],
  ])
    b.ceilingLamp(x, hy2 + 3.1, z, 7);
  b.ladder(12.7, -29.5, 0, 6.9, "e");
  level.interactives.push(
    {
      id: "safe",
      kind: "documents",
      x: 33,
      y: hy2 + 0.6,
      z: -22.65,
      yaw: 0,
      label: "Open safe",
      hold: 4,
      item: "Border deployment files",
    },
    {
      id: "hq-alarm",
      kind: "alarm",
      x: 25.95,
      y: hy + 1.4,
      z: -23.55,
      yaw: 0,
      label: "Disable alarm panel",
      hold: 1.4,
    },
    {
      id: "hq-med",
      kind: "medkit",
      x: 39.4,
      y: hy + 1,
      z: -18.2,
      yaw: Math.PI,
      label: "Take medkit",
      hold: 0,
    },
    {
      id: "hq-ammo",
      kind: "ammo",
      x: 34.9,
      y: hy + 1.05,
      z: -31.5,
      yaw: 0,
      label: "Take ammunition",
      hold: 0.6,
    },
    {
      id: "hq-armor",
      kind: "armor",
      x: 27.4,
      y: hy2 + 0.75,
      z: -31.75,
      yaw: 0,
      label: "Take body armour",
      hold: 0.6,
    },
  );
  b.prop("satDish", 20, -29, { y: 6.77 });
  b.prop("airUnit", 24, -20, { y: 6.77 });
  b.prop("airUnit", 34, -30, { y: 6.77 });
  b.prop("flagpole", 20.5, -13);

  // Security post: cameras are run from here, and the office key card is kept here.
  b.building({
    x: 3,
    z: -8,
    w: 10,
    d: 7,
    wall: "brick",
    color: 0xb4aea8,
    inside: 0xcfd0c4,
    doors: [
      { side: "e", at: 1.6, id: "sec" },
      { side: "n", at: -3.2, id: "sec-back" },
    ],
    windows: [
      { side: "s", at: -2 },
      { side: "s", at: 2 },
      { side: "e", at: -1.4, bars: true },
    ],
    rooms: [{ axis: "z", at: -1.4, from: -3.2, to: 3.2, doors: [{ at: 1.2 }] }],
  });
  b.prop("consoleBank", 4.6, -10.75, { y: 0.1 });
  b.prop("officeChair", 4.6, -9.6, { y: 0.1, turn: 2 });
  b.prop("locker", 2.4, -10.9, { y: 0.1 });
  furnishOffice(b, -0.2, -9.6, 1, 0.1);
  b.prop("locker", -1.4, -5.1, { y: 0.1, turn: 2 });
  b.ceilingLamp(5, 2.96, -8, 7);
  b.ceilingLamp(-0.4, 2.96, -8, 6);
  level.interactives.push(
    {
      id: "camera-terminal",
      kind: "terminal",
      x: 4.6,
      y: 1.25,
      z: -10.55,
      yaw: 0,
      label: "Shut down cameras",
      hold: 3,
    },
    {
      id: "office-card",
      kind: "keycard",
      x: -0.25,
      y: 0.9,
      z: -9.3,
      yaw: 0,
      label: "Take office key card",
      hold: 0,
      item: "office key card",
    },
    {
      id: "sec-alarm",
      kind: "alarm",
      x: 7.6,
      y: 1.5,
      z: -8.6,
      yaw: -Math.PI / 2,
      label: "Disable alarm panel",
      hold: 1.4,
    },
  );

  // Barracks
  for (const z of [-27, -7]) {
    b.building({
      x: -42,
      z,
      w: 25,
      d: 9,
      wall: "corrugated",
      color: 0x8b9379,
      roof: "pitched",
      roofColor: 0x6a7260,
      doors: [
        { side: "s", at: 0, width: 1.4 },
        { side: "e", at: 0 },
      ],
      windows: [-9.5, -6, 5, 9].flatMap((at) => [
        { side: "n" as const, at },
        { side: "s" as const, at },
      ]),
      rooms: [{ axis: "z", at: 8, from: -4.2, to: 4.2, doors: [{ at: 0 }] }],
    });
    furnishBarracks(b, -46, z, 16.5, 8.4);
    b.prop("sink", -32, z - 3.7, { y: 0.1 });
    b.prop("bench", -31, z + 3.6, { y: 0.1, turn: 2 });
    b.ceilingLamp(-32, 3, z, 5);
  }
  level.interactives.push(
    {
      id: "barracks-med",
      kind: "medkit",
      x: -32,
      y: 1.05,
      z: -30.6,
      yaw: 0,
      label: "Take medkit",
      hold: 0,
    },
    {
      id: "barracks-alarm",
      kind: "alarm",
      x: -29.35,
      y: 1.5,
      z: -9.4,
      yaw: Math.PI / 2,
      label: "Disable alarm panel",
      hold: 1.4,
    },
  );

  // Warehouse with a loading door, shelves, and crates to hide behind.
  b.building({
    x: -38,
    z: 27,
    w: 30,
    d: 20,
    wall: "corrugated",
    color: 0x7f8c93,
    storey: 6.4,
    dado: null,
    roof: "pitched",
    roofColor: 0x5f676b,
    floorMat: "slab",
    inside: 0xb8bab0,
    doors: [
      {
        side: "e",
        at: 2,
        width: 4.6,
        height: 4.2,
        kind: "gate",
        id: "wh-gate",
        open: true,
      },
      { side: "n", at: -9, id: "wh-north" },
      { side: "w", at: 4, id: "wh-west" },
    ],
    windows: [-10, -3, 4, 11].flatMap((at) => [
      { side: "s" as const, at, sill: 4.2, height: 1.1, width: 2.4 },
      { side: "n" as const, at: at + 1.5, sill: 4.2, height: 1.1, width: 2.4 },
    ]),
  });
  for (const x of [-49, -45.5, -42])
    for (const z of [20.4, 23.4]) b.prop("shelf", x, z, { y: 0.1 });
  for (const [x, z, k] of [
    [-34, 20, 2],
    [-32.7, 20.1, 1],
    [-34.2, 33.6, 2],
    [-35.5, 33.5, 1],
    [-40, 29, 2],
    [-41.3, 29.1, 1],
    [-40.1, 30.3, 1],
    [-47.6, 33.4, 2],
    [-48.9, 32.2, 1],
    [-29, 34.4, 1],
  ])
    for (let n = 0; n < k; n += 1)
      b.prop("crate", x, z, {
        y: 0.1 + n * 1.2,
        tilt: (random() - 0.5) * 0.12,
      });
  b.prop("forklift", -30.6, 30.5, { y: 0.1, turn: 3 });
  b.prop("pallet", -29.4, 21, { y: 0.1 });
  b.prop("pallet", -45, 28, { y: 0.1 });
  b.prop("toolCart", -52, 29.4, { y: 0.1, turn: 1 });
  b.prop("container", -46.6, 27.2, { y: 0.1, turn: 1, color: 0x6b4a36 });
  for (const [x, z] of [
    [-46, 22],
    [-46, 31],
    [-38, 25],
    [-31, 22],
    [-31, 32],
  ])
    b.ceilingLamp(x, 6.1, z, 20);
  b.prop("ammoCrate", -51.6, 19, { y: 0.1 });
  b.prop("ammoCrate", -51.6, 19.7, { y: 0.1 });
  level.interactives.push(
    {
      id: "wh-charges",
      kind: "charges",
      x: -51.6,
      y: 0.65,
      z: 19.7,
      yaw: Math.PI / 2,
      label: "Take C-4 charges",
      hold: 1,
    },
    {
      id: "wh-ammo",
      kind: "ammo",
      x: -51.6,
      y: 0.65,
      z: 19,
      yaw: Math.PI / 2,
      label: "Take ammunition",
      hold: 0.6,
    },
    {
      id: "wh-grenades",
      kind: "grenades",
      x: -29.4,
      y: 0.5,
      z: 21,
      yaw: 0,
      label: "Take grenades",
      hold: 0.4,
    },
    {
      id: "fence-west",
      kind: "fenceCut",
      x: -62,
      y: 0.95,
      z: 14.3,
      yaw: -Math.PI / 2,
      label: "Cut fence",
      hold: 4,
      item: "fence-cut",
    },
  );

  // Fuel depot
  b.fence(41, 19, 41, 44, { height: 2.2, wire: false });
  b.fence(41, 19, 57, 19, { height: 2.2, wire: false });
  for (const z of [26, 34]) {
    b.prop("fuelTank", 50, z, { turn: 1, id: `prop-fuelTank-${z}` });
    b.box("concrete", 50, 0, z - 2.4, 9, 0.5, 0.25, { color: 0xb8b6aa });
    b.box("concrete", 50, 0, z + 2.4, 9, 0.5, 0.25, { color: 0xb8b6aa });
  }
  for (const [x, z] of [
    [44.6, 40.8],
    [45.3, 40.9],
    [44.9, 41.5],
    [56, 21.4],
    [56.7, 21.6],
    [58.4, 29],
  ])
    b.prop("fuelBarrel", x, z);
  b.building({
    x: 53,
    z: 42.5,
    w: 9,
    d: 6,
    wall: "brick",
    color: 0xb4aea8,
    storey: 3,
    floorMat: "slab",
    doors: [{ side: "n", at: -2.4, id: "gen" }],
    windows: [
      { side: "w", at: 0 },
      { side: "n", at: 2 },
    ],
  });
  b.prop("generator", 55.2, 42.7, { y: 0.1 });
  b.prop("pipeRun", 53.2, 42.4, { y: 0.1, turn: 0 });
  b.prop("toolCart", 50, 44.7, { y: 0.1, turn: 2 });
  b.ceilingLamp(52.4, 2.8, 42.5, 6);
  level.interactives.push({
    id: "gen-med",
    kind: "medkit",
    x: 50,
    y: 1.1,
    z: 44.7,
    yaw: Math.PI,
    label: "Take medkit",
    hold: 0,
  });

  // Motor pool under an open roof
  for (const x of [15, 22, 29, 36])
    for (const z of [23.5, 31.5])
      b.box("metal", x, 0, z, 0.2, 4, 0.2, { color: 0x5a6253 });
  b.solid("corrugated", 14.4, 4, 22.6, 36.6, 4.12, 32.4, { color: 0x79816e });
  b.solid("metal", 14.6, 3.78, 23.4, 36.4, 4, 23.6, { color: 0x5a6253 });
  b.solid("metal", 14.6, 3.78, 31.4, 36.4, 4, 31.6, { color: 0x5a6253 });
  b.prop("truck", 18.5, 27.6, { turn: 0 });
  b.prop("truck", 25.6, 27.4, { turn: 2 });
  b.prop("jeep", 32.6, 28, { turn: 0 });
  b.prop("tireStack", 36.9, 24.6);
  b.prop("tireStack", 37.1, 26);
  b.prop("toolCart", 22.2, 24.4, { turn: 2 });
  b.prop("barrel", 15.3, 32.2);
  b.prop("barrel", 15.9, 32.6);
  b.light({
    x: 22,
    y: 3.6,
    z: 27.5,
    color: 0xffd9a0,
    power: 12,
    range: 13,
    down: true,
  });
  b.light({
    x: 31,
    y: 3.6,
    z: 27.5,
    color: 0xffd9a0,
    power: 12,
    range: 13,
    down: true,
  });
  b.prop("apc", -8, 27, { turn: 1 });

  // Yard clutter gives cover on every route.
  b.prop("helicopter", -9, -32, { turn: 0 });
  b.prop("container", -15.5, 20.5, { turn: 0, color: 0x4d5b46 });
  b.prop("container", -12.6, 20.7, { turn: 0, color: 0x7a5a3a });
  b.prop("container", -15.4, 37.6, { turn: 1, color: 0x51606b });
  b.prop("container", 8.4, -30.5, { turn: 0, color: 0x4d5b46 });
  for (const [x, z] of [
    [-24, 3.5],
    [-22.8, 3.7],
    [-23.4, 5],
    [45.2, -9],
    [46.4, -9.1],
    [45.8, -10.4],
    [-20.6, -17.5],
    [10.6, 14.2],
    [11.9, 14.3],
  ])
    b.prop("crate", x, z, { tilt: (random() - 0.5) * 0.2 });
  b.prop("crate", -23.2, 3.6, { y: 1.2, tilt: 0.3 });
  b.prop("crate", 45.8, -9.1, { y: 1.2, tilt: 0.2 });
  for (const [x, z, turn] of [
    [14, 4, 0],
    [17, 4, 0],
    [-5, 6, 1],
    [38, 5, 0],
    [41, 5, 0],
    [-18, -6, 1],
  ] as const)
    b.prop("barrierBlock", x, z, { turn });
  for (const [x, z, turn] of [
    [24, -14.6, 0],
    [32, -14.6, 0],
    [-26.5, 16, 1],
    [2, 38, 0],
    [18, 40.6, 0],
  ] as const)
    b.prop("sandbags", x, z, { turn });
  for (const [x, z] of [
    [-26, 34.5],
    [-26.2, 35.4],
    [-25.4, 35],
    [44, 2],
    [9, -4.6],
  ])
    b.prop("barrel", x, z);
  b.prop("tireStack", -56, 30);
  b.prop("pallet", -58, 20);
  b.prop("crate", -57.4, 9.5);
  // Cover across the open yard
  b.prop("container", 15.6, -1, { turn: 1, color: 0x51606b });
  b.prop("jeep", -12, -2.4, { turn: 1 });
  b.prop("jeep", 24.6, -5.2, { turn: 3 });
  b.prop("truck", 34.5, -5.4, { turn: 1 });
  for (const [x, z] of [
    [22, 13.4],
    [23.3, 13.6],
    [22.6, 14.8],
    [-11.4, 15.4],
    [-10.2, 15.2],
  ])
    b.prop("crate", x, z, { tilt: (random() - 0.5) * 0.3 });
  b.prop("crate", 22.6, 13.7, { y: 1.2, tilt: 0.25 });
  b.prop("sandbags", 31, 13.8, { turn: 0 });
  b.prop("sandbags", 1.6, 25, { turn: 1 });
  b.prop("barrierBlock", 1.6, 30.5, { turn: 1 });
  b.prop("pallet", 20.4, 15.2);
  b.prop("barrel", 24.6, 15);
  b.prop("transformer", 57, -14);
  b.prop("radioMast", 53, -37);
  b.building({
    x: 46,
    z: -37,
    w: 6,
    d: 5,
    wall: "concrete",
    storey: 2.8,
    floorMat: "slab",
    doors: [{ side: "s", at: 0, id: "radio" }],
  });
  b.prop("serverRack", 44.4, -38.6, { y: 0.1 });
  b.prop("serverRack", 45.4, -38.6, { y: 0.1 });
  b.ceilingLamp(46, 2.6, -37, 5);
  level.interactives.push({
    id: "radio-intel",
    kind: "evidence",
    x: 45.4,
    y: 1.3,
    z: -38.15,
    yaw: 0,
    label: "Copy radio codes",
    hold: 5,
    item: "Radio codes",
  });
  for (const [x, z, turn] of [
    [-22, 12.5, 1],
    [2, 16, 1],
    [12, -14.5, 0],
    [40, -14.4, 0],
    [-26.6, -17, 1],
    [39, 15, 3],
    [2.4, 44.5, 1],
    [-52, 9.8, 0],
  ] as const)
    b.lampPost(x, z, turn);

  // Guard towers
  b.tower(-56, 42, "e", { searchlight: 0.6 });
  b.tower(56.5, 11, "w", { searchlight: 1.57, soldier: { role: "sniper" } });
  b.tower(56, -43, "w", { searchlight: 2.6 });
  b.tower(-56.5, -42, "e", { searchlight: 3.6 });

  // Cameras
  level.cameras.push(
    {
      id: "camera-gate",
      x: 16.4,
      y: 3.5,
      z: 47.6,
      yaw: Math.PI,
      sweep: 0.9,
      range: 22,
    },
    {
      id: "camera-hq",
      x: 28,
      y: 3.75,
      z: -17.2,
      yaw: 0,
      sweep: 1.1,
      range: 20,
    },
    {
      id: "camera-sec",
      x: 8.2,
      y: 3.1,
      z: -5.6,
      yaw: 0.8,
      sweep: 0.8,
      range: 18,
    },
    {
      id: "camera-wh",
      x: -22.7,
      y: 4.9,
      z: 30.5,
      yaw: 1.57,
      sweep: 0.9,
      range: 20,
    },
    {
      id: "camera-hall",
      x: 14.5,
      y: 2.8,
      z: -25,
      yaw: 1.57,
      sweep: 0.15,
      range: 13,
    },
  );

  // Soldiers
  const guard = b.soldier.bind(b);
  guard({ role: "guard", x: 14, z: 56, yaw: 0, tag: "gate" });
  guard({ role: "guard", x: 7.5, z: 45, yaw: 0.2, tag: "gate" });
  guard({ role: "guard", x: 18.6, z: 52.6, yaw: 0, tag: "gate" });
  guard({
    role: "soldier",
    x: -10,
    z: 9,
    yaw: 1.5,
    patrol: [
      { x: -20, z: 9, wait: 3 },
      { x: 10, z: 9 },
      { x: 44, z: 9, wait: 4 },
      { x: 10, z: 10.5 },
    ],
  });
  guard({
    role: "leader",
    x: 8,
    z: 18,
    yaw: 0,
    patrol: [
      { x: 8, z: 18 },
      { x: 8, z: 42, wait: 4 },
      { x: -4, z: 40 },
      { x: -4, z: 16, wait: 2 },
    ],
  });
  guard({
    role: "soldier",
    x: 9.4,
    z: 19.4,
    yaw: 0,
    patrol: [
      { x: 9.4, z: 19.4 },
      { x: 9.6, z: 43, wait: 4 },
      { x: -5.4, z: 41 },
      { x: -5.2, z: 17.4, wait: 2 },
    ],
  });
  guard({ role: "guard", x: 24, z: -12, yaw: 0, tag: "hq" });
  guard({ role: "guard", x: 32, z: -12, yaw: 0, tag: "hq", minDifficulty: 1 });
  guard({
    role: "soldier",
    x: 11,
    z: -20,
    yaw: 0,
    patrol: [
      { x: 11.4, z: -16, wait: 2 },
      { x: 11.4, z: -36 },
      { x: 28, z: -36, wait: 3 },
      { x: 44, z: -30 },
      { x: 44, z: -15, wait: 2 },
    ],
  });
  guard({
    role: "guard",
    x: 27.5,
    z: -25,
    y: 0.1,
    yaw: 0,
    patrol: [
      { x: 16, z: -25, y: 0.1, wait: 3 },
      { x: 38.6, z: -25, y: 0.1, wait: 3 },
    ],
  });
  guard({ role: "guard", x: 20.8, z: -29.6, y: 0.1, yaw: Math.PI });
  guard({
    role: "soldier",
    x: 30,
    z: -25,
    y: 3.3,
    yaw: 0,
    patrol: [
      { x: 16, z: -25, y: 3.3, wait: 4 },
      { x: 33.6, z: -25.4, y: 3.3, wait: 4 },
    ],
  });
  guard({
    role: "leader",
    x: 37,
    z: -19.4,
    y: 3.3,
    yaw: -1.4,
    minDifficulty: 1,
  });
  guard({
    role: "guard",
    x: 4.6,
    z: -9,
    y: 0.1,
    yaw: Math.PI,
    tag: "security",
  });
  guard({
    role: "guard",
    x: 10,
    z: -9,
    yaw: 1.2,
    tag: "security",
    patrol: [
      { x: 10.2, z: -3, wait: 5 },
      { x: 10.4, z: -13, wait: 4 },
      { x: -4, z: -13.4, wait: 2 },
    ],
  });
  guard({
    role: "soldier",
    x: -46,
    z: -17,
    yaw: 0,
    patrol: [
      { x: -54, z: -17, wait: 2 },
      { x: -25, z: -14.6, wait: 3 },
      { x: -26.8, z: 0, wait: 2 },
      { x: -52, z: 1.6, wait: 2 },
    ],
  });
  guard({ role: "soldier", x: -43, z: -7, y: 0.1, yaw: 0.5 });
  guard({
    role: "soldier",
    x: -47,
    z: -27,
    y: 0.1,
    yaw: 1.5,
    minDifficulty: 1,
  });
  guard({
    role: "guard",
    x: -36,
    z: 26,
    y: 0.1,
    yaw: 1.5,
    patrol: [
      { x: -30, z: 25.5, y: 0.1, wait: 4 },
      { x: -37, z: 26.5, y: 0.1, wait: 3 },
      { x: -50.4, z: 25, y: 0.1, wait: 3 },
    ],
  });
  guard({
    role: "guard",
    x: -56,
    z: 6,
    yaw: -1.5,
    patrol: [
      { x: -57.6, z: 3, wait: 3 },
      { x: -57.4, z: 36, wait: 4 },
    ],
  });
  guard({
    role: "soldier",
    x: 46,
    z: 23,
    yaw: 0,
    patrol: [
      { x: 45, z: 22.4, wait: 3 },
      { x: 45, z: 39.4, wait: 4 },
      { x: 58.6, z: 38 },
      { x: 58.6, z: 23, wait: 2 },
    ],
  });
  guard({
    role: "soldier",
    x: -4,
    z: -38,
    yaw: 2,
    patrol: [
      { x: -2.6, z: -44, wait: 3 },
      { x: -22, z: -44, wait: 3 },
      { x: -22, z: -25, wait: 2 },
      { x: 3, z: -24 },
    ],
  });
  guard({
    role: "guard",
    x: 24,
    z: 34,
    yaw: 0,
    tag: "motor",
    patrol: [
      { x: 22, z: 34, wait: 6 },
      { x: 34, z: 34, wait: 5 },
    ],
  });
  // Outside patrol on the forest track
  guard({
    role: "soldier",
    x: -76,
    z: 24,
    yaw: 0,
    patrol: [
      { x: -74, z: 24, wait: 4 },
      { x: -78, z: -22, wait: 3 },
      { x: -62, z: -58, wait: 4 },
      { x: -78, z: -22 },
    ],
  });
  guard({
    role: "soldier",
    x: 74,
    z: -70,
    yaw: 0,
    minDifficulty: 1,
    patrol: [
      { x: 72, z: -62, wait: 4 },
      { x: 78, z: -20, wait: 3 },
    ],
  });
  guard({ role: "sniper", x: -48, z: -13.2, yaw: 0, minDifficulty: 2 });
  guard({
    role: "commando",
    x: 34,
    z: 8,
    yaw: 0,
    minDifficulty: 2,
    patrol: [
      { x: 20, z: 1 },
      { x: 46, z: 1, wait: 2 },
      { x: 34, z: 11 },
    ],
  });

  level.reinforcements = [
    { x: 10, z: 66 },
    { x: -52, z: -36 },
    { x: 57, z: 45.6 },
  ];
  level.zones = [
    {
      id: "base",
      x0: BASE[0] + 0.5,
      z0: BASE[1] + 0.8,
      x1: BASE[2],
      z1: BASE[3],
    },
    {
      id: "landing",
      x0: LANDING.x - 16,
      z0: LANDING.z - 16,
      x1: LANDING.x + 16,
      z1: LANDING.z + 16,
    },
  ];
  b.prop("campfire", 92, -116);
  b.prop("crate", 80, -129, { tilt: 0.3 });

  // A foot bridge and stepping stones cross the river.
  b.solid("wood", 66, 0.1, -99, 68.4, 0.28, -73, { color: 0x9c8a70 });
  for (const z of [-97, -92, -86, -80, -75])
    for (const s of [66.1, 68.3])
      b.box("wood", s, -3, z, 0.16, 4.2, 0.16, { color: 0x8a7860 });
  b.solid("wood", 66.05, 1.05, -98, 66.15, 1.15, -74, {
    color: 0x8a7860,
    block: false,
  });
  b.solid("wood", 68.25, 1.05, -98, 68.35, 1.15, -74, {
    color: 0x8a7860,
    block: false,
  });

  const keepClear = (x: number, z: number) =>
    rectDistance(x, z, BASE) < 9 ||
    pathDistance(x, z, ROAD) < 8 ||
    pathDistance(x, z, RIVER) < 9 ||
    pathDistance(x, z, TRACK) < 2.6 ||
    Math.hypot(x - LANDING.x, z - LANDING.z) < 21 ||
    Math.hypot(x - level.start.x, z - level.start.z) < 5 ||
    rectDistance(x, z, [64, -102, 71, -70]) < 2 ||
    // A window through the trees, so the base is in view from the start.
    (Math.abs((x + 70) * 0.77 + (z - 106) * 0.64) < 6 &&
      z < 106 &&
      x < -30 &&
      z > 50);
  b.forest({ random, count: 1150, half: 164, clear: keepClear });
  b.rocks({
    random,
    count: 210,
    half: 150,
    clear: (x, z) =>
      rectDistance(x, z, BASE) < 5 ||
      pathDistance(x, z, ROAD) < 6 ||
      pathDistance(x, z, TRACK) < 2.2 ||
      Math.hypot(x - LANDING.x, z - LANDING.z) < 14 ||
      rectDistance(x, z, [64, -102, 71, -70]) < 2,
  });
  return level;
}

export const mission1: MissionDefinition = {
  id: "border-infiltration",
  number: 1,
  name: "Border Infiltration",
  place: "Karsk Valley, northern border",
  brief: [
    "Colonel Drazen Volkh is moving troops to the northern border. Our analysts need his deployment files before the week is out.",
    "The files are in a safe in his office, on the upper floor of the headquarters at Karsk base. The office opens with a key card that the security post keeps.",
    "You go in alone at first light. Get inside, take the files, and reach the clearing north-east of the base. A helicopter will wait there.",
  ],
  approaches: [
    "West fence: one worn panel behind the warehouse can be cut open.",
    "Storm drain: a ditch runs from the river under the north fence.",
    "Main gate: three guards and a camera. Loud, but direct.",
  ],
  env: {
    time: "05:40, first light",
    weather: "mist",
    sun: { azimuth: 1.15, height: 0.19, color: 0xffc48a, power: 3.6 },
    sky: {
      top: 0x4a6f9c,
      horizon: 0xe6c096,
      ground: 0x4c4a42,
      cloud: 0xf0d2b4,
      cover: 0.46,
      stars: 0,
    },
    ambient: 0.95,
    fog: { color: 0xb9b2ab, density: 0.0044 },
    daylight: 0.78,
    exposure: 1.4,
  },
  objectives: [
    {
      id: "enter",
      text: "Get inside Karsk base",
      target: { x: -60, y: 1, z: 14 },
    },
    {
      id: "card",
      text: "Take the office key card from the security post",
      target: "office-card",
    },
    {
      id: "files",
      text: "Take the deployment files from the safe",
      target: "safe",
    },
    {
      id: "leave",
      text: "Reach the helicopter in the north-east clearing",
      hidden: true,
      target: { x: LANDING.x, y: 3, z: LANDING.z },
    },
    {
      id: "cameras",
      text: "Shut down the cameras",
      optional: true,
      target: "camera-terminal",
    },
    {
      id: "codes",
      text: "Copy the radio codes from the mast hut",
      optional: true,
      target: "radio-intel",
    },
    {
      id: "fuel",
      text: "Destroy the fuel depot",
      optional: true,
      target: { x: 50, y: 2, z: 30 },
    },
    { id: "quiet", text: "Finish without an alarm", optional: true },
  ],
  loadout: [
    { weapon: "mr4", rounds: 90 },
    { weapon: "p9s", rounds: 45 },
    { weapon: "grenade", rounds: 1 },
  ],
  armor: 40,
  xp: 1000,
  unlock: "kestrel",
  parMinutes: 14,
  shots: [
    { from: [-70, 8.5, 62], to: [-58, 7.5, 60], look: [0, 3, 0] },
    { from: [2, 1.5, 40], to: [8, 1.7, 36], look: [14, 4, -20] },
    { from: [-52, 9, -46], to: [-44, 9.5, -52], look: [-8, 2, -12] },
    { from: [40, 2.4, -58], to: [47, 2.8, -60], look: [66, 0.5, -92] },
  ],
  build,
  start: (sim) => {
    sim.later(2.5, () =>
      sim.radio(
        "Ghost, this is Anchor. You are on the hill south-west of the base. Follow the track down and stay out of sight.",
      ),
    );
    sim.later(11, () =>
      sim.radio(
        "The fence on the west side is old. Your cutters will open it. The storm drain on the north side also leads in.",
      ),
    );
  },
  used: (sim, entry) => {
    if (entry.id === "office-card") {
      sim.complete("card");
      sim.radio(
        "Good. The colonel's office is upstairs in the headquarters, at the east end.",
      );
      sim.checkpoint("Key card");
    }
    if (entry.id === "camera-terminal") {
      sim.disableCameras();
      sim.complete("cameras");
      sim.message("Cameras are off", "good");
    }
    if (entry.id === "radio-intel") sim.complete("codes");
    if (entry.id === "safe") {
      sim.complete("files");
      sim.reveal("leave");
      sim.radio(
        "You have the files. Leave by any way you like. The helicopter is coming to the clearing in the north-east, across the river.",
      );
      sim.checkpoint("Files taken");
    }
  },
  destroyed: (sim, owner) => {
    if (owner.startsWith("prop-fuelTank")) {
      sim.complete("fuel");
      sim.raiseAlarm(sim.player);
    }
  },
  tick: (sim) => {
    if (!sim.isDone("enter") && sim.inZone("base")) {
      sim.complete("enter");
      sim.radio(
        "You are in. The security post is the brick building in the middle of the yard.",
      );
      sim.checkpoint("Inside the base");
    }
    if (sim.alarm.count > 0) sim.failObjective("quiet");
    if (!sim.isDone("files")) return;
    const { player } = sim;
    const distance = Math.hypot(player.x - LANDING.x, player.z - LANDING.z);
    if (!sim.helicopter && distance < 95) {
      sim.callHelicopter(LANDING.x, LANDING.z);
      sim.radio("Helicopter inbound. Hold the clearing.", "Raven 2");
    }
    const heli = sim.helicopter;
    if (
      heli?.state === "landed" &&
      Math.hypot(player.x - heli.x, player.z - heli.z) < 4.2
    ) {
      heli.state = "leaving";
      heli.time = 0;
      if (sim.alarm.count === 0) sim.complete("quiet");
      sim.complete("leave");
      sim.finish(true, "The deployment files are in safe hands.");
    }
  },
};

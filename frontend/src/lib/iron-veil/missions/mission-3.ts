import { LevelBuilder, seeded } from "../builder";
import type { MissionDefinition } from "../state";
import { patrol, post, reach, watchQuiet, win } from "./scripts";
import {
  furnishOffice,
  hills,
  pathDistance,
  rectDistance,
  terrainFrom,
} from "./shared";
import { barracks, clutter, hut, item, mainGate } from "./templates";

const CAMP: [number, number, number, number] = [-48, -42, 48, 42];
const RIVER: Array<[number, number]> = [
  [70, -160],
  [88, -90],
  [80, -30],
  [86, 20],
  [78, 80],
  [92, 160],
];
const ROAD: Array<[number, number]> = [
  [0, -42],
  [0, -66],
  [-24, -92],
  [-20, -150],
];
const DITCH: Array<[number, number]> = [
  [-82, 26],
  [-60, 24],
  [-41, 24],
];
const PATH: Array<[number, number]> = [
  [-110, 60],
  [-92, 40],
  [-82, 26],
  [-70, 60],
  [0, 62],
  [60, 34],
  [70, 8],
];
const BOAT = { x: 82.4, z: 8 };

function build() {
  const terrain = terrainFrom({
    half: 140,
    base: (x, z) =>
      2.4 +
      hills(x, z, 44, 2.6) +
      Math.max(0, -x - 66) * 0.12 +
      Math.max(0, x - 100) * 0.2,
    rim: { from: 108, height: 20 },
    roads: [{ points: ROAD, width: 7, blend: 8, y: () => 1.2 }],
    pads: [
      { rect: CAMP, y: 1, blend: 13 },
      { rect: [62, 3, 72, 13], y: 1, blend: 6 },
      { rect: [-116, 54, -104, 66], y: 7, blend: 10 },
    ],
    cuts: [
      { points: RIVER, width: 15, bank: 9, bottom: -3.4 },
      { points: DITCH, width: 2.4, bank: 1.7, bottom: -1.5 },
    ],
    water: { level: -1.2, points: RIVER, width: 34 },
  });
  const b = new LevelBuilder(terrain);
  const random = seeded(311);
  const { level } = b;
  const y = 1;
  const in1 = y + 0.1;
  const in2 = y + 3.3;

  level.start = { x: -110, z: 60, yaw: 2.2 };
  level.labels = [
    { x: 10, z: 8, text: "Cell block" },
    { x: -26, z: -18, text: "Administration" },
    { x: 26, z: -25, text: "Barracks" },
    { x: -30, z: 32, text: "Laundry" },
    { x: 36, z: 31, text: "Generator" },
    { x: -10, z: 30, text: "Exercise yard" },
    { x: 78, z: 8, text: "Boat" },
  ];
  level.paint.push(
    { layer: "soil", kind: "path", points: PATH, width: 2, soft: 1.6 },
    { layer: "soil", kind: "path", points: RIVER, width: 34, soft: 6 },
    { layer: "gravel", kind: "path", points: ROAD, width: 8, soft: 1.6 },
    { layer: "soil", kind: "rect", x0: -47, z0: -41, x1: 47, z1: 41, soft: 4 },
    {
      layer: "asphalt",
      kind: "rect",
      x0: -14,
      z0: -40,
      x1: 12,
      z1: -4,
      soft: 0.5,
    },
    {
      layer: "gravel",
      kind: "rect",
      x0: -46,
      z0: -8,
      x1: 46,
      z1: -2,
      soft: 1,
    },
    {
      layer: "gravel",
      kind: "rect",
      x0: 30,
      z0: -40,
      x1: 46,
      z1: 40,
      soft: 1.4,
    },
  );

  // Outer wall with the main gate in the north and a small gate to the river.
  const wall = 0xaeb0a6;
  b.perimeterWall(-48, -42, -5.6, -42, 4.6, wall);
  b.perimeterWall(5.6, -42, 48, -42, 4.6, wall);
  b.perimeterWall(48, -42, 48, 5.4, 4.6, wall);
  b.perimeterWall(48, 7, 48, 42, 4.6, wall);
  b.perimeterWall(-48, 42, 48, 42, 4.6, wall);
  b.perimeterWall(-48, -42, -48, 21.4, 4.6, wall);
  b.perimeterWall(-48, 26.6, -48, 42, 4.6, wall);
  b.solid("concrete", -48.11, 0.75, 21.4, -47.89, 4.6, 26.6, { color: wall });
  mainGate(b, 0, -42, y, -1);
  b.door({
    id: "river-gate",
    x: 48,
    y,
    z: 5.55,
    width: 1.35,
    height: 2.4,
    axis: "z",
    sign: 1,
    kind: "steel",
  });
  b.solid("concrete", 47.89, y + 2.42, 5.4, 48.11, 4.6, 7, { color: wall });
  hut(b, 9.6, -46.6, {
    y,
    door: "w",
    id: "gate-hut",
    w: 5,
    d: 4.4,
    desk: true,
  });
  b.prop("sandbags", -7.6, -46, { y });
  b.prop("hedgehog", -4.6, -55);
  b.prop("barrierBlock", 3.4, -58);
  b.prop("signBoard", -7.6, -43, { y, turn: 2, text: "DETENTION CAMP 9" });
  // The drain under the west wall comes up beside the laundry.
  for (const z of [21.4, 26.2])
    b.solid("concrete", -48.6, -1.6, z, -47.4, 1.2, z + 0.4, {
      color: 0x9fa198,
    });

  // Cell block: a corridor between two rows of cells, isolation at the east end
  b.building({
    x: 10,
    z: 8,
    y,
    w: 36,
    d: 14,
    storey: 3.4,
    wall: "concrete",
    color: 0xa9aca4,
    inside: 0xb9bfb6,
    dado: 0x6f8272,
    floorMat: "slab",
    doors: [
      { side: "w", at: 0, width: 1.6, id: "block-front" },
      { side: "s", at: 14, id: "block-back" },
      { side: "n", at: -15.6, id: "block-side" },
    ],
    windows: [
      ...[-12, -9, -6, -3, 0, 3, 6].flatMap((at) => [
        {
          side: "n" as const,
          at,
          sill: 2.2,
          height: 0.6,
          width: 0.9,
          bars: true,
        },
        {
          side: "s" as const,
          at,
          sill: 2.2,
          height: 0.6,
          width: 0.9,
          bars: true,
        },
      ]),
      { side: "e", at: -4, sill: 2.2, height: 0.6, width: 0.9, bars: true },
    ],
    rooms: [
      ...[-13.5, -10.5, -7.5, -4.5, -1.5, 1.5, 4.5].flatMap((at) => [
        { axis: "z" as const, at, from: 1.5, to: 6.7 },
        { axis: "z" as const, at, from: -6.7, to: -1.5 },
      ]),
      {
        axis: "z",
        at: 7.5,
        from: -6.7,
        to: 6.7,
        doors: [
          {
            at: 0,
            id: "isolation",
            key: "cell key",
            kind: "steel",
            width: 1.2,
          },
        ],
      },
      {
        axis: "x",
        at: -1.3,
        from: 7.5,
        to: 17.7,
        doors: [{ at: 11.5, kind: "steel" }],
      },
      { axis: "x", at: 1.3, from: 7.5, to: 17.7, doors: [{ at: 11.5 }] },
    ],
  });
  for (let k = 0; k < 7; k += 1) {
    const x = -2 + k * 3;
    for (const [z, back, turn] of [
      [9.5, 14, 2],
      [6.5, 2, 0],
    ] as const) {
      b.prop("cellBars", x, z, { y: in1 });
      b.prop("bed", x + 0.85, back - (turn ? 0.55 : -0.55), { y: in1, turn });
      if (k % 2 === 0)
        b.prop("sink", x - 0.7, turn ? 14.35 : 1.65, { y: in1, turn });
    }
  }
  b.prop("monitorDesk", -5, 13.6, { y: in1, turn: 2 });
  b.prop("officeChair", -5, 12.6, { y: in1 });
  b.prop("locker", -7.2, 4, { y: in1, turn: 1 });
  b.prop("locker", -7.2, 3, { y: in1, turn: 1 });
  b.prop("bench", -5, 2.2, { y: in1 });
  // Isolation cell and the interrogation room
  b.prop("bed", 26.8, 2.7, { y: in1 });
  b.prop("table", 22.5, 12, { y: in1 });
  b.prop("officeChair", 22.5, 11, { y: in1 });
  b.prop("officeChair", 22.5, 13, { y: in1, turn: 2 });
  b.prop("cabinet", 19, 14.5, { y: in1, turn: 2 });
  for (const [x, z] of [
    [-5.6, 8],
    [0, 8],
    [6, 8],
    [12, 8],
    [21, 8],
    [22.5, 3.6],
    [22.5, 11.6],
  ])
    b.ceilingLamp(x, y + 3.35, z, 7, 0xe8f2e0);

  // Administration: the commandant's office is upstairs at the west end
  b.building({
    x: -26,
    z: -20,
    y,
    w: 22,
    d: 12,
    floors: 2,
    wall: "plaster",
    color: 0xb9b49a,
    inside: 0xd2d0bf,
    trim: 0x4a4436,
    doors: [
      { side: "e", at: 0, width: 1.6, id: "adm-front" },
      { side: "s", at: -6, id: "adm-side" },
    ],
    windows: [
      ...[-8, -2, 3, 7.4].map((at) => ({ side: "n" as const, at })),
      ...[-1, 3.6, 7.4].map((at) => ({ side: "s" as const, at })),
      ...[-8, -3.4, 1, 6].map((at) => ({ side: "n" as const, at, floor: 1 })),
      ...[-8, -3.4, 1, 6].map((at) => ({ side: "s" as const, at, floor: 1 })),
      { side: "w", at: 0, floor: 1 },
    ],
    rooms: [
      {
        axis: "x",
        at: 1.1,
        from: -3.6,
        to: 10.7,
        doors: [{ at: 0 }, { at: 7 }],
      },
      { axis: "z", at: 3.4, from: 1.1, to: 5.7 },
      {
        axis: "x",
        at: -1.1,
        from: -3.6,
        to: 10.7,
        doors: [{ at: 1 }, { at: 7.4 }],
      },
      { axis: "z", at: 4.6, from: -5.7, to: -1.1 },
      { axis: "z", at: -3.6, from: -5.7, to: -1.1 },
      { axis: "z", at: -3.6, from: 1.1, to: 5.7 },
      {
        axis: "z",
        at: -4.2,
        from: 0.4,
        to: 5.7,
        floor: 1,
        doors: [{ at: 1.4, open: true }],
      },
      {
        axis: "x",
        at: 1.1,
        from: -4.2,
        to: 10.7,
        floor: 1,
        doors: [{ at: 2 }],
      },
      {
        axis: "x",
        at: -1.1,
        from: -4.2,
        to: 10.7,
        floor: 1,
        doors: [{ at: 0 }, { at: 7 }],
      },
      { axis: "z", at: 4, from: -5.7, to: -1.1, floor: 1 },
      { axis: "z", at: 10.7, from: -1.1, to: 1.1, floor: 1 },
    ],
    stairs: [{ x: -9.9, z: 1.4, dir: "n", width: 1.3 }],
  });
  furnishOffice(b, -25, -16.4, 0, in1);
  b.prop("cabinet", -28.4, -14.6, { y: in1, turn: 2 });
  furnishOffice(b, -18.4, -16.6, 3, in1);
  b.prop("table", -25, -23.6, { y: in1 });
  b.prop("bench", -25, -24.6, { y: in1 });
  b.prop("shelf", -18.6, -25.4, { y: in1 });
  b.prop("ammoCrate", -16.6, -25.3, { y: in1 });
  b.prop("sofa", -33, -25.2, { y: in1 });
  b.prop("bench", -31.2, -14.6, { y: in1, turn: 2 });
  // Upper floor
  b.prop("desk", -25.6, -16.4, { y: in2, turn: 2 });
  b.prop("officeChair", -25.6, -15.4, { y: in2, turn: 2 });
  b.prop("safe", -16, -14.7, { y: in2, turn: 2 });
  b.prop("mapBoard", -15.35, -16.6, { y: in2, turn: 3 });
  b.prop("cabinet", -29.4, -14.7, { y: in2, turn: 2 });
  b.prop("sofa", -20.6, -14.8, { y: in2, turn: 2 });
  furnishOffice(b, -26, -23.4, 0, in2);
  for (const x of [-29.2, -28, -23])
    b.prop("shelf", x + (x === -28 ? 1.6 : 0), -25.5, { y: in2 });
  b.prop("bed", -17, -24.6, { y: in2 });
  b.prop("locker", -20, -25.4, { y: in2 });
  for (const [x, z] of [
    [-25, -17],
    [-18.6, -17],
    [-25, -23.4],
    [-18, -23.4],
    [-32.6, -22],
    [-22, -20],
  ]) {
    b.ceilingLamp(x, in1 + 2.86, z, 7);
    b.ceilingLamp(x, in2 + 3.1, z, 7);
  }
  item(b, "cell-key", "keycard", -25.6, in2 + 0.82, -16.5, "n", {
    label: "Take cell key",
    hold: 0,
    item: "cell key",
  });
  item(b, "records", "evidence", -26, in2 + 0.82, -23.4, "s", {
    label: "Take prisoner records",
    hold: 2,
    item: "Prisoner records",
  });
  item(b, "adm-ammo", "ammo", -16.6, y + 0.65, -25.2, "s");
  item(b, "adm-alarm", "alarm", -20.4, y + 1.4, -18.74, "n");
  item(b, "adm-armor", "armor", -20, in2 + 0.9, -25.2, "s");

  barracks(b, 26, -26, {
    y,
    id: "bar",
    wall: "brick",
    color: 0x9d9a92,
    roofColor: 0x4f5650,
  });
  // Laundry with the drain behind it
  hut(b, -30, 33, { y, w: 14, d: 7, door: "n", id: "laundry", wall: "brick" });
  for (const x of [-35, -33.4, -31.8, -28, -26.4])
    b.prop("sink", x, 36, { y: in1, turn: 2 });
  b.prop("table", -31, 32, { y: in1 });
  item(b, "laundry-med", "medkit", -28, y + 1.05, 35.9, "n");
  // Generator
  hut(b, 38, 34, { y, w: 8, d: 6, door: "n", id: "gen", wall: "corrugated" });
  b.prop("generator", 39.6, 34.4, { y: in1 });
  b.prop("transformer", 31.4, 35, { y });
  b.box("metal", 34.4, y + 0.9, 34.2, 0.18, 0.9, 0.6, {
    color: 0x8c2a1e,
    block: false,
  });
  item(b, "power", "valve", 34.5, y + 1.35, 34.2, "e", {
    label: "Switch off the generator",
    hold: 2.5,
  });

  // Exercise yard
  b.fence(-22, 20, 6, 20, { height: 3 });
  b.fence(-22, 20, -22, 27, { height: 3 });
  b.fence(-22, 30, -22, 39, { height: 3 });
  b.fence(6, 20, 6, 39, { height: 3 });
  b.fence(-22, 39, 6, 39, { height: 3 });
  for (const [x, z] of [
    [-14, 24],
    [-6, 24],
    [-10, 34],
  ])
    b.prop("bench", x, z, { y });
  b.prop("waterTower", 40, 17, { y });
  b.prop("loudspeaker", -4, -9, { y });
  b.prop("loudspeaker", 16, 22, { y });
  b.prop("flagpole", -11, -24, { y });
  b.prop("truck", 8.6, -14, { y, turn: 0 });
  b.prop("truck", 4.6, -20, { y, turn: 0 });
  b.prop("jeep", -11, -12, { y, turn: 1 });
  b.tower(-43.6, -37.6, "e", { searchlight: 0.7, height: 6.5 });
  b.tower(43.6, -37.6, "w", { searchlight: -0.7, height: 6.5 });
  b.tower(-43.6, 37.6, "e", { searchlight: 2.3, height: 6.5 });
  b.tower(43.6, 24, "w", {
    searchlight: -2,
    height: 6.5,
    soldier: { role: "sniper" },
  });
  for (const [x, z, turn] of [
    [-13, -36, 0],
    [12, -8, 3],
    [-12, 4, 1],
    [-40, -4, 0],
    [32, 0, 1],
    [30, 26, 3],
    [-24.6, 24, 3],
    [66, 12, 2],
  ] as const)
    b.lampPost(x, z, turn, 30, 0xffd9a0);

  // Jetty and boat
  b.solid("wood", 66, 0.72, 6.6, 81, 0.92, 9.4, { color: 0x8f7f68 });
  b.solid("wood", 63.6, 0.4, 6.6, 66, 0.98, 9.4, { color: 0x8f7f68 });
  for (const x of [69, 73, 77, 80.8])
    for (const z of [6.7, 9.3])
      b.box("wood", x, -4.5, z, 0.2, 6.2, 0.2, { color: 0x6f6350 });
  b.prop("boat", BOAT.x, BOAT.z, { y: -1.35 });
  hut(b, 66, 17, { y, door: "n", id: "boat-hut", w: 5, d: 4, wall: "wood" });
  b.prop("ammoCrate", 66, 18, { y: in1 });
  item(b, "boat-ammo", "ammo", 66, y + 0.65, 17.9, "n");
  item(b, "boat", "vehicle", 81.1, 1.3, 8, "w", {
    label: "Leave by boat",
    hold: 1,
    locked: true,
  });
  item(b, "free", "hostage", 23.6, y + 1.2, 3.2, "s", {
    label: "Free the operative",
    hold: 3,
  });

  level.cameras.push(
    {
      id: "cam-gate",
      x: 6,
      y: y + 3.4,
      z: -41.4,
      yaw: 0.3,
      sweep: 0.9,
      range: 20,
    },
    {
      id: "cam-block",
      x: -8.3,
      y: y + 3.2,
      z: 10,
      yaw: -1.5,
      sweep: 0.9,
      range: 18,
    },
    {
      id: "cam-cells",
      x: -7.4,
      y: y + 3,
      z: 8,
      yaw: 1.57,
      sweep: 0.12,
      range: 16,
    },
    {
      id: "cam-river",
      x: 47.6,
      y: y + 3.4,
      z: 9,
      yaw: -1.6,
      sweep: 0.8,
      range: 17,
    },
  );

  post(b, "guard", -3.4, -46, Math.PI);
  post(b, "guard", 4, -37, Math.PI);
  post(b, "guard", -5, 11.4, 0, { y: in1 });
  post(b, "guard", 21, 8.2, -1.5, { y: in1, minDifficulty: 1 });
  post(b, "leader", -26.4, -14.8, Math.PI, { y: in2 });
  post(b, "guard", -25, -15.2, Math.PI, { y: in1 });
  post(b, "soldier", 25, -26, 1.2, { y: in1 });
  post(b, "guard", 66, 13.4, 1.5);
  patrol(
    b,
    "guard",
    [
      [-5.6, 8, 4],
      [16, 8, 4],
    ],
    { y: in1 },
  );
  patrol(
    b,
    "soldier",
    [
      [-30, -20, 4],
      [-16.8, -20, 3],
    ],
    { y: in2, minDifficulty: 1 },
  );
  patrol(b, "soldier", [
    [-40, -5, 3],
    [-10, -5, 2],
    [32, -5, 4],
    [-10, -5],
  ]);
  patrol(b, "leader", [
    [-2, -32, 3],
    [-2, -8, 3],
    [-12, 14, 3],
    [-2, -8],
  ]);
  patrol(b, "soldier", [
    [32, -14, 2],
    [35, 10, 3],
    [31, 22, 3],
    [35, 10],
  ]);
  patrol(b, "soldier", [
    [10, 24, 3],
    [28, 30, 3],
    [28, 20, 2],
    [10, 18.4, 2],
  ]);
  patrol(b, "guard", [
    [-40, 14, 4],
    [-26, 14, 3],
    [-26, 26, 4],
    [-40, 28, 3],
  ]);
  patrol(b, "guard", [
    [-16, 28, 5],
    [0, 28, 5],
    [0, 35, 3],
  ]);
  patrol(b, "soldier", [
    [56, 6, 4],
    [54, 32, 3],
    [54, -30, 3],
  ]);
  patrol(
    b,
    "soldier",
    [
      [-60, -30, 4],
      [-58, 10, 3],
      [-62, 36, 4],
    ],
    { minDifficulty: 1 },
  );
  patrol(
    b,
    "commando",
    [
      [14, -10, 3],
      [28, -12, 2],
      [14, -34, 3],
    ],
    { minDifficulty: 2 },
  );

  clutter(b, random, [-44, -38, 44, 38], 26, {
    y,
    keep: (x, z) =>
      (x > -7 && x < 7 && z < -10) ||
      (x > -24 && x < 8 && z > 18) ||
      Math.hypot(x + 42, z - 24) < 7,
  });

  level.reinforcements = [
    { x: 0, z: -60 },
    { x: 34, z: -20 },
    { x: -34, z: -8 },
  ];
  level.zones = [{ id: "camp", x0: -47, z0: -41.4, x1: 47.4, z1: 41.4 }];

  const clear = (x: number, z: number) =>
    rectDistance(x, z, CAMP) < 7 ||
    pathDistance(x, z, ROAD) < 7 ||
    pathDistance(x, z, RIVER) < 14 ||
    pathDistance(x, z, PATH) < 2.6 ||
    pathDistance(x, z, DITCH) < 4 ||
    rectDistance(x, z, [60, 0, 82, 22]) < 2;
  b.forest({ random, count: 980, half: 134, clear });
  b.rocks({
    random,
    count: 150,
    half: 130,
    clear: (x, z) =>
      rectDistance(x, z, CAMP) < 4 ||
      pathDistance(x, z, ROAD) < 6 ||
      pathDistance(x, z, PATH) < 2.4 ||
      pathDistance(x, z, DITCH) < 3 ||
      rectDistance(x, z, [60, 0, 82, 22]) < 2,
  });
  return level;
}

export const mission3: MissionDefinition = {
  id: "hostage-rescue",
  number: 3,
  name: "Hostage Rescue",
  place: "Camp 9, Tarn river",
  brief: [
    "Two days ago we lost contact with Wren, the operative who found the Karsk files. She is alive, and Volkh's people hold her in Detention Camp 9.",
    "She is in the isolation cell at the east end of the cell block. The commandant keeps the key on his desk, on the upper floor of the administration building.",
    "Free her and bring her to the jetty east of the camp. A boat is tied up there. She is unarmed, so clear the way before you move.",
  ],
  approaches: [
    "Drain: a ditch runs under the west wall and comes up by the laundry.",
    "River gate: a small steel door in the east wall, close to the jetty.",
    "Generator: without power, the four searchlights are blind.",
  ],
  env: {
    time: "19:10, steady rain",
    weather: "rain",
    sun: { azimuth: 5.0, height: 0.2, color: 0xa9b6c4, power: 0.9 },
    sky: {
      top: 0x3b4650,
      horizon: 0x7b868c,
      ground: 0x3a3d3a,
      cloud: 0x76818a,
      cover: 0.95,
      stars: 0,
    },
    ambient: 0.8,
    fog: { color: 0x6d787c, density: 0.0086 },
    daylight: 0.46,
    exposure: 1.42,
    ground: { tint: 0xb9c0a8, snow: 0 },
  },
  objectives: [
    {
      id: "enter",
      text: "Get inside Camp 9",
      target: { x: -44, y: 1, z: 24 },
    },
    {
      id: "key",
      text: "Take the cell key from the commandant's desk",
      target: "cell-key",
    },
    { id: "free", text: "Free Wren from the isolation cell", target: "free" },
    {
      id: "leave",
      text: "Bring Wren to the boat",
      hidden: true,
      target: "boat",
    },
    {
      id: "records",
      text: "Take the prisoner records",
      optional: true,
      target: "records",
    },
    {
      id: "dark",
      text: "Switch off the generator",
      optional: true,
      target: "power",
    },
    { id: "quiet", text: "Finish without an alarm", optional: true },
  ],
  loadout: [
    { weapon: "mr4", rounds: 90 },
    { weapon: "p9s", rounds: 60 },
    { weapon: "grenade", rounds: 1 },
  ],
  armor: 50,
  xp: 1400,
  unlock: "vk74",
  parMinutes: 15,
  shots: [
    { from: [-62, 9, -58], to: [-54, 9, -64], look: [0, 2, 0] },
    { from: [-3, 2.7, 8.3], to: [1, 2.7, 7.8], look: [18, 2.5, 8] },
    { from: [96, 3.6, -8], to: [98, 4, 2], look: [60, 2, 8] },
    { from: [41, 9, 41], to: [36, 9, 44], look: [-6, 1, 0] },
  ],
  build,
  start: (sim) => {
    sim.companion = {
      x: 25.4,
      y: 1.1,
      z: 3.4,
      yaw: -1.4,
      speed: 0,
      health: 100,
      crouch: 0.7,
      following: false,
      path: [],
      pathAt: 0,
      repath: 0,
    };
    sim.later(2.5, () =>
      sim.radio(
        "Ghost, the rain covers your steps. Follow the path down to the drain on the west side.",
      ),
    );
    sim.later(10, () =>
      sim.radio(
        "The commandant works upstairs in the administration building, north-west in the camp. He has the cell key.",
      ),
    );
  },
  used: (sim, entry) => {
    if (entry.id === "cell-key") {
      sim.complete("key");
      sim.radio("Now the cell block. Isolation is at the east end.");
      sim.checkpoint("Cell key");
    }
    if (entry.id === "records") sim.complete("records");
    if (entry.id === "power") {
      sim.flags.powerOff = 1;
      sim.complete("dark");
      sim.message("The camp is dark", "good");
    }
    if (entry.id === "free" && sim.companion) {
      sim.companion.following = true;
      sim.complete("free");
      sim.reveal("leave");
      sim.enable("boat");
      sim.radio("About time. I can walk. Lead the way.", "Wren");
      sim.later(5, () =>
        sim.radio(
          "The river gate is in the east wall, right behind the cell block. The boat is at the end of the jetty.",
        ),
      );
      sim.checkpoint("Wren is free");
    }
    if (entry.id === "boat") {
      const friend = sim.companion;
      if (friend && Math.hypot(friend.x - 81, friend.z - 8) < 11)
        win(sim, "leave", "Wren is safe and on her way home.");
      else {
        entry.used = false;
        sim.message("Wait for Wren", "bad");
      }
    }
  },
  tick: (sim) => {
    reach(
      sim,
      "enter",
      "camp",
      "You are inside. Keep out of the searchlights.",
      "Inside the camp",
    );
    watchQuiet(sim);
  },
};

import { LevelBuilder, seeded } from "../builder";
import type { MissionDefinition } from "../state";
import { patrol, post, reach, runCountdown, watchQuiet, win } from "./scripts";
import {
  furnishOffice,
  hills,
  pathDistance,
  rectDistance,
  terrainFrom,
} from "./shared";
import { barracks, clutter, hut, item, mainGate, warehouse } from "./templates";

const BASE: [number, number, number, number] = [-92, -50, 92, 64];
const RUNWAY: [number, number, number, number] = [-150, 36, 150, 56];
const ROAD: Array<[number, number]> = [
  [34, -50],
  [34, -76],
  [10, -104],
  [18, -180],
];
const DITCH: Array<[number, number]> = [
  [-40, 96],
  [-40, 64],
  [-40, 26],
];
const TRAIL: Array<[number, number]> = [
  [-118, 116],
  [-80, 106],
  [-40, 96],
];
const PAD = { x: 38, z: 8 };

function build() {
  const terrain = terrainFrom({
    half: 170,
    base: (x, z) => 2.6 + hills(x, z, 70, 2.6),
    rim: { from: 136, height: 26 },
    roads: [{ points: ROAD, width: 7, blend: 10, y: () => 1.4 }],
    pads: [
      { rect: BASE, y: 1, blend: 22 },
      { rect: [RUNWAY[0], 30, RUNWAY[2], 62], y: 1, blend: 20 },
      { rect: [-124, 110, -112, 122], y: 7, blend: 12 },
    ],
    cuts: [{ points: DITCH, width: 2.2, bank: 2.6, bottom: -1.5 }],
  });
  const b = new LevelBuilder(terrain);
  const random = seeded(623);
  const { level } = b;
  const y = 1;
  const in1 = y + 0.1;
  const in2 = in1 + 3.2;
  const in3 = in2 + 3.2;

  level.start = { x: -118, z: 116, yaw: 1.9 };
  level.labels = [
    { x: -58, z: -30, text: "Hangar 1" },
    { x: -26, z: -30, text: "Hangar 2" },
    { x: 6, z: -30, text: "Hangar 3" },
    { x: 60, z: -26, text: "Control tower" },
    { x: 78, z: 10, text: "Radar" },
    { x: -72, z: 6, text: "Barracks" },
    { x: 80, z: -34, text: "Fuel" },
    { x: PAD.x, z: PAD.z, text: "Helicopter" },
    { x: 0, z: 46, text: "Runway" },
  ];
  level.paint.push(
    { layer: "soil", kind: "path", points: TRAIL, width: 1.8, soft: 1.4 },
    { layer: "gravel", kind: "path", points: ROAD, width: 9, soft: 1.6 },
    { layer: "asphalt", kind: "path", points: ROAD, width: 6, soft: 0.5 },
    {
      layer: "gravel",
      kind: "rect",
      x0: RUNWAY[0] - 3,
      z0: RUNWAY[1] - 3,
      x1: RUNWAY[2] + 3,
      z1: RUNWAY[3] + 3,
      soft: 2,
    },
    {
      layer: "asphalt",
      kind: "rect",
      x0: RUNWAY[0],
      z0: RUNWAY[1],
      x1: RUNWAY[2],
      z1: RUNWAY[3],
      soft: 0.5,
    },
    {
      layer: "asphalt",
      kind: "rect",
      x0: -76,
      z0: -18,
      x1: 54,
      z1: 22,
      soft: 0.5,
    },
    {
      layer: "asphalt",
      kind: "rect",
      x0: -14,
      z0: 20,
      x1: 6,
      z1: 40,
      soft: 0.5,
    },
    {
      layer: "asphalt",
      kind: "rect",
      x0: 26,
      z0: -50,
      x1: 74,
      z1: -10,
      soft: 0.5,
    },
    {
      layer: "gravel",
      kind: "rect",
      x0: 66,
      z0: -46,
      x1: 90,
      z1: 20,
      soft: 1.2,
    },
  );
  // The runway crosses the ditch on a wide concrete deck
  b.solid("asphalt", -47, y - 0.5, 34.6, -33, y - 0.02, 57.4, {
    color: 0xb9b6b0,
  });
  // Markings on the runway and the apron
  const line = 0xd9d6c4;
  for (let x = -140; x <= 140; x += 14)
    b.trim("metal", x, y - 0.012, 46, 7, 0.03, 0.5, line);
  for (const z of [37.2, 54.8])
    b.trim("metal", 0, y - 0.012, z, 296, 0.03, 0.3, line);
  for (const x of [-144, 144])
    for (let k = 0; k < 6; k += 1)
      b.trim("metal", x, y - 0.012, 39.6 + k * 2.6, 8, 0.03, 1, line);
  b.trim("metal", -10, y - 0.012, 4, 126, 0.03, 0.22, 0xc99b1f);
  for (let k = 0; k < 20; k += 1) {
    const angle = (k / 20) * Math.PI * 2;
    b.trim(
      "metal",
      PAD.x + Math.sin(angle) * 8,
      y - 0.012,
      PAD.z + Math.cos(angle) * 8,
      1.2,
      0.03,
      1.2,
      k % 2 ? line : 0xb43a2a,
    );
  }
  for (let x = -140; x <= 140; x += 20)
    for (const z of [34.4, 57.6]) {
      b.trim("metal", x, y, z, 0.18, 0.3, 0.18, 0x5b5f58);
      b.trim("glow", x, y + 0.3, z, 0.16, 0.12, 0.16, 0xffd890);
    }

  // Fence. The runway runs through wide gaps at both ends.
  b.fence(-92, -50, 28.2, -50);
  b.fence(39.8, -50, 92, -50);
  b.fence(-92, -50, -92, -8);
  b.fence(-92, -8, -92, -5.4, { id: "cut" });
  b.fence(-92, -5.4, -92, 33);
  b.fence(92, -50, 92, 33);
  b.fence(-92, 59, -92, 64);
  b.fence(92, 59, 92, 64);
  b.fence(-92, 64, -42.2, 64);
  b.fence(-37.8, 64, 92, 64);
  b.fence(-42.2, 64, -37.8, 64, { height: 1.4, floor: 1.3 });
  mainGate(b, 34, -50, y, -1);
  hut(b, 43.4, -54.6, {
    y,
    door: "w",
    id: "gate-hut",
    w: 5,
    d: 4.4,
    desk: true,
  });
  b.prop("sandbags", 25.6, -54, { y });
  b.prop("hedgehog", 29.6, -63);
  b.prop("signBoard", 26.6, -51, { y, turn: 2, text: "AIR FORCE" });
  item(b, "fence-west", "fenceCut", -92, y + 0.95, -6.7, "w", {
    label: "Cut fence",
    hold: 4,
    item: "fence-cut",
  });

  // Hangars
  for (const [k, x] of [-58, -26, 6].entries())
    warehouse(b, x, -32, {
      y,
      w: 25,
      d: 24,
      height: 8.6,
      gate: "s",
      gateWidth: 14,
      back: "n",
      id: `hangar-${k + 1}`,
      random,
      empty: true,
      color: 0x8b9388,
      roofColor: 0x59635c,
    });
  b.prop("jetFighter", -58, -31, { y: in1, id: "jet-hangar" });
  b.prop("jetFighter", -26, -31, { y: in1, color: 0x23282c, id: "prototype" });
  for (const x of [-69, -47.4, -37, -15.4, -4.4]) {
    b.prop("toolCart", x, -41.6, { y: in1 });
    b.prop("cabinet", x + 1.6, -43.3, { y: in1 });
  }
  b.prop("tableLab", -33, -42.6, { y: in1 });
  b.prop("monitorDesk", -20, -42.8, { y: in1 });
  b.prop("crate", 13, -40, { y: in1 });
  b.prop("crate", 14.3, -40.2, { y: in1 });
  b.prop("crate", 13.6, -40, { y: in1 + 1.2 });
  b.prop("missile", 0.6, -34, { y: in1, scale: 0.62 });
  b.prop("missile", 3.6, -34, { y: in1, scale: 0.62 });
  b.prop("ammoCrate", 15.6, -30, { y: in1, turn: 3 });
  b.prop("ammoCrate", 15.6, -28.6, { y: in1, turn: 3 });
  b.prop("forklift", 10, -26, { y: in1, turn: 1 });
  item(b, "hangar-charges", "charges", 15.5, y + 0.65, -30, "w");
  item(b, "hangar-ammo", "ammo", 15.5, y + 0.65, -28.6, "w");
  item(b, "photo", "evidence", -26, y + 1.6, -23.6, "s", {
    label: "Photograph the prototype",
    hold: 3,
    item: "Prototype photographs",
  });
  item(b, "h2-med", "medkit", -20, y + 1.05, -42.5, "s");

  // Control tower: three floors, with stairs on opposite sides
  b.building({
    x: 60,
    z: -26,
    y,
    w: 13,
    d: 13,
    floors: 3,
    wall: "plaster",
    color: 0xcfcdbf,
    inside: 0xd6d8cc,
    trim: 0x3e5560,
    dado: 0x6f8fa0,
    doors: [
      { side: "w", at: 0, width: 1.6, id: "tower-front" },
      { side: "n", at: -3, id: "tower-back" },
    ],
    windows: [
      { side: "s", at: -3 },
      { side: "s", at: 2 },
      { side: "e", at: -2 },
      ...[-3, 2].flatMap((at) => [
        { side: "s" as const, at, floor: 1 },
        { side: "n" as const, at, floor: 1 },
      ]),
      ...(["n", "s", "e", "w"] as const).flatMap((side) =>
        [-3.4, 0, 3.4].map((at) => ({
          side,
          at,
          floor: 2,
          width: 2.7,
          sill: 0.9,
          height: 1.7,
        })),
      ),
    ],
    rooms: [
      { axis: "x", at: -1.6, from: -6.2, to: 3.6, doors: [{ at: -2 }] },
      {
        axis: "x",
        at: 2.8,
        from: -3.6,
        to: 6.2,
        floor: 1,
        doors: [{ at: 0 }],
      },
    ],
    stairs: [
      { x: 5.35, z: 2.4, dir: "n", width: 1.6 },
      { x: -5.35, z: -2.4, dir: "s", width: 1.6, floor: 1 },
    ],
  });
  b.prop("bench", 58, -20.2, { y: in1, turn: 2 });
  b.prop("sofa", 61.4, -20.4, { y: in1, turn: 2 });
  furnishOffice(b, 57, -30.4, 2, in1);
  b.prop("serverRack", 61.6, -31.6, { y: in1 });
  b.prop("serverRack", 62.6, -31.6, { y: in1 });
  furnishOffice(b, 60, -22, 2, in2);
  b.prop("table", 60.4, -30.4, { y: in2 });
  b.prop("bench", 60.4, -31.4, { y: in2 });
  b.prop("cabinet", 64, -20.4, { y: in2, turn: 2 });
  b.prop("consoleBank", 60, -30.9, { y: in3 });
  b.prop("consoleBank", 64.7, -26, { y: in3, turn: 3 });
  b.prop("consoleBank", 61, -21, { y: in3, turn: 2 });
  b.prop("officeChair", 60, -29.6, { y: in3, turn: 2 });
  for (const [x, z] of [
    [59, -23],
    [59, -30],
  ]) {
    b.ceilingLamp(x, in1 + 2.86, z, 8);
    b.ceilingLamp(x, in2 + 2.86, z, 8);
  }
  b.ceilingLamp(60, in3 + 3.1, -26, 7);
  b.prop("satDish", 58, -28, { y: y + 10 });
  b.prop("satDish", 63, -23, { y: y + 10, turn: 1 });
  item(b, "flight-orders", "documents", 60, in3 + 1.15, -30.6, "s", {
    label: "Take the flight orders",
    hold: 1.5,
    item: "Flight orders",
  });
  item(b, "tower-alarm", "alarm", 58, in1 + 1.4, -27.5, "s");
  item(b, "tower-armor", "armor", 64, in2 + 1.5, -20.6, "n");

  // Air defence radar
  hut(b, 78, 12, { y, w: 8, d: 6, door: "w", id: "radar", wall: "concrete" });
  b.prop("consoleBank", 79, 9.85, { y: in1 });
  b.prop("serverRack", 81.2, 13.6, { y: in1, turn: 3 });
  b.prop("radarDish", 78, 23, { y, scale: 1.1, turn: 3 });
  item(b, "radar-terminal", "terminal", 79, y + 1.25, 10.05, "s", {
    label: "Blind the air defence radar",
    hold: 5,
  });

  // Fuel
  for (const z of [-40, -33]) {
    b.prop("fuelTank", 80, z, { y, turn: 1 });
    b.box("concrete", 80, y, z - 2.4, 9, 0.5, 0.25, { color: 0xb8b6aa });
  }
  for (const [x, z] of [
    [74, -37],
    [74.7, -36.6],
    [74.2, -36],
  ])
    b.prop("fuelBarrel", x, z, { y });
  item(b, "fuel-charge", "plantCharge", 80, y + 1.2, -36.4, "n", {
    label: "Plant charge on the fuel",
    hold: 3,
  });

  barracks(b, -72, 5, { y, id: "bar", wall: "plaster", color: 0xc4bfa8 });
  hut(b, -74, 22, { y, w: 9, d: 6, door: "e", id: "mess", wall: "plaster" });
  b.prop("table", -75, 21, { y: in1 });
  b.prop("bench", -75, 22, { y: in1 });
  b.prop("shelf", -76, 24.4, { y: in1, turn: 2 });
  item(b, "mess-grenades", "grenades", -76, y + 1.1, 24.3, "n");

  // Aircraft and vehicles on the apron
  b.prop("jetFighter", -46, 2, { y, turn: 0, id: "jet-1" });
  b.prop("jetFighter", -30, 2, { y, turn: 0, id: "jet-2" });
  b.prop("jetFighter", 0, 0, { y, turn: 1, id: "jet-3" });
  b.prop("helicopter", PAD.x, PAD.z, { y, turn: 0 });
  b.prop("truck", 20, -14, { y, turn: 1 });
  b.prop("truck", 52, -42, { y, turn: 1 });
  b.prop("jeep", 48, -14, { y, turn: 0 });
  b.prop("apc", 70, -8, { y, turn: 0 });
  b.prop("missileLauncher", 66, 26, { y, turn: 1 });
  b.prop("flagpole", 50.6, -20, { y });
  b.prop("loudspeaker", -9.6, -16.4, { y });
  item(b, "ride", "vehicle", PAD.x - 1.5, y + 1.6, PAD.z + 1.4, "w", {
    label: "Take the helicopter",
    hold: 2,
    locked: true,
  });
  b.tower(-86, 27, "e", { searchlight: 1.9 });
  b.tower(86, -46, "w", { searchlight: -0.6, soldier: { role: "sniper" } });
  b.tower(86, 28, "w", { searchlight: -1.8, soldier: { minDifficulty: 1 } });
  for (const [x, z, turn] of [
    [-42, -18.6, 0],
    [-10, -18.6, 0],
    [24, -20, 0],
    [48, 20, 3],
    [-60, 24, 2],
    [68, -14, 3],
    [40, -44, 0],
  ] as const)
    b.lampPost(x, z, turn, 30, 0xffe0b0);
  level.cameras.push(
    {
      id: "cam-gate",
      x: 39.8,
      y: y + 3.4,
      z: -49.4,
      yaw: 0.4,
      sweep: 0.9,
      range: 21,
    },
    {
      id: "cam-tower",
      x: 53.2,
      y: y + 3.3,
      z: -28.6,
      yaw: -1.5,
      sweep: 0.9,
      range: 19,
    },
    {
      id: "cam-hangar",
      x: -26,
      y: y + 7,
      z: -19.6,
      yaw: 0,
      sweep: 1,
      range: 24,
    },
    {
      id: "cam-radar",
      x: 73.8,
      y: y + 2.9,
      z: 13.6,
      yaw: -1.3,
      sweep: 0.7,
      range: 17,
    },
  );

  // Soldiers
  post(b, "guard", 30.6, -54, Math.PI);
  post(b, "guard", 38, -46, Math.PI);
  post(b, "guard", 56, -24, -1.5, { y: in1 });
  post(b, "soldier", 61, -27.4, 0, { y: in2 });
  post(b, "guard", 61, -27.6, Math.PI, { y: in3 });
  post(b, "leader", 62.4, -23.4, 0, { y: in3, minDifficulty: 1 });
  post(b, "guard", 78, 12.4, 3, { y: in1 });
  post(b, "soldier", -30.6, -21.4, 0.2, { y: in1 });
  post(b, "soldier", -21.4, -21.4, -0.2, { y: in1 });
  post(b, "guard", 34, 5, -1.2);
  post(b, "soldier", -72, 5, 1, { y: in1 });
  patrol(
    b,
    "guard",
    [
      [-20, -38, 4],
      [-33.4, -38, 4],
    ],
    { y: in1 },
  );
  patrol(
    b,
    "guard",
    [
      [-64, -24, 4],
      [-64, -40, 4],
      [-52, -40, 3],
    ],
    { y: in1 },
  );
  patrol(b, "soldier", [
    [-66, -14, 3],
    [-38, -14, 3],
    [14, -11, 3],
    [-38, -14],
  ]);
  patrol(b, "leader", [
    [-54, 14, 3],
    [-18, 14, 3],
    [22, 14, 4],
    [-18, 14],
  ]);
  patrol(b, "soldier", [
    [28, -8, 3],
    [46, -4, 3],
    [50, 16, 3],
    [28, 18, 3],
  ]);
  patrol(b, "soldier", [
    [70, 2, 3],
    [70, 18, 3],
    [86, 18, 3],
    [86, 2, 2],
  ]);
  patrol(b, "guard", [
    [74, -28, 4],
    [86, -28, 3],
    [86, -43, 3],
    [74, -43, 3],
  ]);
  patrol(b, "soldier", [
    [46, -36, 3],
    [66, -36, 3],
    [69, -20, 3],
  ]);
  patrol(b, "soldier", [
    [-70, 32, 4],
    [-20, 32, 3],
    [30, 32, 4],
  ]);
  patrol(b, "guard", [
    [-84, -10, 4],
    [-84, -42, 4],
    [-74, -46, 3],
  ]);
  patrol(
    b,
    "soldier",
    [
      [60, 60, 4],
      [-10, 60, 4],
    ],
    { minDifficulty: 1 },
  );
  patrol(
    b,
    "commando",
    [
      [8, -16, 3],
      [24, -30, 3],
      [24, -44, 3],
    ],
    { minDifficulty: 1 },
  );
  patrol(
    b,
    "commando",
    [
      [2, 10, 3],
      [28, 10, 3],
    ],
    { minDifficulty: 2 },
  );
  clutter(b, random, [-88, -46, 88, 30], 34, {
    y,
    keep: (x, z) =>
      rectDistance(x, z, [-52, -8, 8, 12]) < 1 ||
      Math.hypot(x - PAD.x, z - PAD.z) < 13 ||
      (x > 27 && x < 41 && z < -20) ||
      (z < -12 && z > -22 && x < 20) ||
      (Math.abs(x + 40) < 4 && z > 14),
  });

  level.reinforcements = [
    { x: 34, z: -66 },
    { x: -80, z: -2 },
    { x: 86, z: 6 },
  ];
  level.zones = [{ id: "airbase", x0: -91.4, z0: -49.4, x1: 91.4, z1: 33 }];

  const clear = (x: number, z: number) =>
    rectDistance(x, z, BASE) < 12 ||
    rectDistance(x, z, [RUNWAY[0], 28, RUNWAY[2], 64]) < 8 ||
    pathDistance(x, z, ROAD) < 8 ||
    pathDistance(x, z, TRAIL) < 2.6 ||
    pathDistance(x, z, DITCH) < 5 ||
    Math.hypot(x - level.start.x, z - level.start.z) < 6;
  b.forest({
    random,
    count: 820,
    half: 164,
    clear,
    density: (x, z) =>
      Math.sin(x * 0.045) * Math.cos(z * 0.05 + 1) > -0.15 ? 1 : 0.08,
  });
  b.rocks({
    random,
    count: 150,
    half: 150,
    clear: (x, z) =>
      rectDistance(x, z, BASE) < 6 ||
      rectDistance(x, z, [RUNWAY[0], 28, RUNWAY[2], 64]) < 6 ||
      pathDistance(x, z, ROAD) < 6 ||
      pathDistance(x, z, TRAIL) < 2.6 ||
      pathDistance(x, z, DITCH) < 4,
  });
  return level;
}

export const mission6: MissionDefinition = {
  id: "military-airbase",
  number: 6,
  name: "Military Airbase",
  place: "Sarkov airfield",
  brief: [
    "The trackers stopped at Sarkov airfield. From here the warheads go to a launch site by air, and we do not know which one.",
    "Take the flight orders from the top of the control tower. Photograph the black aircraft in hangar 2. Then blind the air defence radar on the east side.",
    "With the radar down, you can leave the way they never expect: in their own helicopter, from the pad on the apron.",
  ],
  approaches: [
    "Ditch: it runs under the south fence and the runway edge, up to the apron.",
    "West fence: cut a panel near the barracks and stay behind the hangars.",
    "Runway ends: no fence, but open ground and a tower on each side.",
  ],
  env: {
    time: "18:20, sunset",
    weather: "clear",
    sun: { azimuth: 4.4, height: 0.2, color: 0xffa45e, power: 4.2 },
    sky: {
      top: 0x3f5c8c,
      horizon: 0xf0a878,
      ground: 0x54483a,
      cloud: 0xf2b490,
      cover: 0.42,
      stars: 0,
    },
    ambient: 0.9,
    fog: { color: 0xc9a48c, density: 0.0026 },
    daylight: 0.8,
    exposure: 1.3,
    ground: { tint: 0xf0d8a0, snow: 0 },
  },
  objectives: [
    {
      id: "enter",
      text: "Get onto the airfield",
      target: { x: -40, y: 1, z: 30 },
    },
    {
      id: "orders",
      text: "Take the flight orders from the control tower",
      target: "flight-orders",
    },
    {
      id: "photo",
      text: "Photograph the prototype in hangar 2",
      target: "photo",
    },
    {
      id: "radar",
      text: "Blind the air defence radar",
      target: "radar-terminal",
    },
    {
      id: "leave",
      text: "Take the helicopter on the apron",
      hidden: true,
      target: "ride",
    },
    {
      id: "fuel",
      text: "Blow up the fuel store",
      optional: true,
      target: "fuel-charge",
    },
    {
      id: "jets",
      text: "Destroy the three fighters on the apron",
      optional: true,
      target: { x: -30, y: 3, z: 2 },
    },
    { id: "quiet", text: "Finish without an alarm", optional: true },
  ],
  loadout: [
    { weapon: "mr4", rounds: 120 },
    { weapon: "p9s", rounds: 45 },
    { weapon: "grenade", rounds: 2 },
    { weapon: "charge", rounds: 3 },
  ],
  armor: 60,
  xp: 1900,
  parMinutes: 17,
  shots: [
    { from: [-64, 5, 18], to: [-56, 5, 20], look: [-20, 2, -8] },
    { from: [24, 2.4, 20], to: [21, 2.6, 17], look: [44, 3, 0] },
    { from: [-32, 3, -17], to: [-28, 2.8, -16], look: [-25, 3, -32] },
    { from: [-110, 9, 60], to: [-104, 9, 62], look: [40, 2, 30] },
  ],
  build,
  start: (sim) => {
    sim.later(2.5, () =>
      sim.radio(
        "Ghost, a ditch starts at the end of this trail. It takes you under the south fence.",
      ),
    );
    sim.later(10, () =>
      sim.radio(
        "You carry three charges. The fighters on the apron are worth one each, if you can spare the noise.",
      ),
    );
  },
  used: (sim, entry) => {
    if (entry.id === "flight-orders") {
      sim.complete("orders");
      sim.radio(
        "Launch orders for a site called Skarn. And they are signed by Volkh himself.",
      );
      sim.checkpoint("Flight orders");
    }
    if (entry.id === "photo") {
      sim.complete("photo");
      sim.checkpoint("Prototype photographed");
    }
    if (entry.id === "radar-terminal") {
      sim.complete("radar");
      sim.message("The radar is blind", "good");
      sim.checkpoint("Radar down");
    }
    if (entry.id === "fuel-charge") {
      sim.flags.countdown = 40;
      sim.message("40 seconds. Get away from the fuel");
    }
    if (entry.id === "ride")
      win(sim, "leave", "You flew out in their own helicopter.");
  },
  destroyed: (sim, owner) => {
    if (owner.startsWith("jet-") && owner !== "jet-hangar") {
      sim.flags.jets = (sim.flags.jets ?? 0) + 1;
      sim.raiseAlarm(sim.player);
      if (sim.flags.jets >= 3) sim.complete("jets");
    }
    if (owner.startsWith("prop-fuelTank")) {
      sim.complete("fuel");
      sim.raiseAlarm(sim.player);
    }
  },
  tick: (sim, dt) => {
    reach(
      sim,
      "enter",
      "airbase",
      "You are on the airfield. The control tower is in the north-east.",
      "On the airfield",
    );
    watchQuiet(sim);
    runCountdown(sim, dt, () => {
      sim.charges = sim.charges.filter((one) => one.tag !== "fuel-charge");
      sim.explode({ x: 80, y: 2, z: -36.4 }, 600, 16, -1);
    });
    if (
      !sim.objective("leave").shown &&
      sim.isDone("orders") &&
      sim.isDone("photo") &&
      sim.isDone("radar")
    ) {
      sim.reveal("leave");
      sim.enable("ride");
      sim.radio("Nothing can see you in the air now. Go to the helicopter.");
    }
  },
};

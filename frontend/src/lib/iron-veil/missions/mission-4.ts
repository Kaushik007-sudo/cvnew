import { LevelBuilder, seeded } from "../builder";
import type { MissionDefinition } from "../state";
import {
  allUsed,
  blast,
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
import { clutter, dressHall, hut, item } from "./templates";

const COURT: [number, number, number, number] = [-28, 13, 28, 48];
const ROOF = 6.6;
const ROAD: Array<[number, number]> = [
  [0, 44],
  [2, 66],
  [-16, 92],
  [-6, 150],
];
const TRAIL: Array<[number, number]> = [
  [-104, 92],
  [-92, 50],
  [-74, 10],
  [-56, -20],
  [-44, -34],
];
const TRAIL2: Array<[number, number]> = [
  [-44, -34],
  [-40, -58],
  [10, -64],
  [60, -66],
  [92, -76],
];
const LANDING = { x: 98, z: -78 };
const CHARGES = ["core-charge", "missile-charge", "server-charge"];

function build() {
  const terrain = terrainFrom({
    half: 145,
    base: (x, z) => 11 + hills(x, z, 46, 5) + Math.max(0, -z - 70) * 0.1,
    rim: { from: 112, height: 28 },
    roads: [
      {
        points: ROAD,
        width: 9,
        blend: 13,
        y: (_x, z) => Math.max(0, z - 60) * 0.05,
      },
    ],
    pads: [
      { rect: [-44, -58, 44, 4], y: ROOF - 0.3, blend: 18 },
      { rect: [-37.5, -51.5, 37.5, 12], y: 0, blend: 2 },
      { rect: COURT, y: 0, blend: 6 },
      {
        rect: [LANDING.x - 12, LANDING.z - 12, LANDING.x + 12, LANDING.z + 12],
        y: 10,
        blend: 16,
      },
      { rect: [-110, 86, -98, 98], y: 13, blend: 12 },
    ],
  });
  const b = new LevelBuilder(terrain);
  const random = seeded(97);
  const { level } = b;
  const f = 0.1;

  level.start = { x: -104, z: 92, yaw: 2.5 };
  level.labels = [
    { x: 0, z: 30, text: "Forecourt" },
    { x: 0, z: -30, text: "Reactor" },
    { x: 24, z: -30, text: "Missile hall" },
    { x: -24, z: -20, text: "Laboratory" },
    { x: -24, z: -41, text: "Control" },
    { x: -22, z: 3, text: "Quarters" },
    { x: 22, z: 3, text: "Stores" },
    { x: LANDING.x, z: LANDING.z, text: "Extraction" },
  ];
  level.paint.push(
    { layer: "soil", kind: "path", points: TRAIL, width: 1.8, soft: 1.4 },
    { layer: "soil", kind: "path", points: TRAIL2, width: 1.8, soft: 1.4 },
    { layer: "gravel", kind: "path", points: ROAD, width: 11, soft: 2 },
    { layer: "gravel", kind: "rect", x0: -32, z0: 10, x1: 32, z1: 52, soft: 2 },
    {
      layer: "asphalt",
      kind: "rect",
      x0: -18,
      z0: 12,
      x1: 18,
      z1: 46,
      soft: 0.6,
    },
    { layer: "asphalt", kind: "path", points: ROAD, width: 6, soft: 0.6 },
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

  // --- the plant ---
  b.building({
    x: 0,
    z: -19,
    w: 72,
    d: 62,
    storey: 6.2,
    wall: "concrete",
    color: 0x9fa29c,
    inside: 0xc3c9c6,
    dado: 0x6d8088,
    floorMat: "slab",
    parapet: false,
    roofHole: [-31, -27.4, -29.4, -25.8],
    doors: [
      {
        side: "s",
        at: 0,
        width: 7.2,
        height: 4.8,
        open: true,
        lamp: false,
      },
      { side: "s", at: 21, id: "stores-out" },
    ],
    rooms: [
      // Entry hall
      {
        axis: "z",
        at: -8,
        from: 12,
        to: 30.7,
        doors: [{ at: 16, kind: "steel" }],
      },
      {
        axis: "z",
        at: 8,
        from: 12,
        to: 30.7,
        doors: [{ at: 24, kind: "steel" }],
      },
      // Cross corridor
      { axis: "x", at: 12, from: -35.7, to: -8, doors: [{ at: -20 }] },
      {
        axis: "x",
        at: 12,
        from: 8,
        to: 35.7,
        doors: [{ at: 26, width: 2, open: true }],
      },
      {
        axis: "x",
        at: 8,
        from: -35.7,
        to: 35.7,
        doors: [
          { at: -24, id: "lab", kind: "steel", width: 1.3 },
          {
            at: 0,
            id: "reactor",
            kind: "blast",
            width: 2.6,
            key: "level 3 key card",
          },
          {
            at: 24,
            id: "missiles",
            kind: "blast",
            width: 2.6,
            key: "level 3 key card",
          },
        ],
      },
      // Halls
      {
        axis: "z",
        at: -12,
        from: -30.7,
        to: 8,
        doors: [
          {
            at: -4,
            kind: "steel",
            id: "reactor-side",
            key: "level 3 key card",
          },
        ],
      },
      {
        axis: "z",
        at: 12,
        from: -30.7,
        to: 8,
        doors: [{ at: -20, kind: "steel", width: 1.6 }],
      },
      {
        axis: "x",
        at: -12,
        from: -35.7,
        to: -12,
        doors: [{ at: -18, kind: "steel" }],
      },
      // Office of the head of research, inside the laboratory
      { axis: "z", at: -27, from: -12, to: -4, doors: [{ at: -6 }] },
      { axis: "x", at: -4, from: -35.7, to: -27 },
      // Quarters
      { axis: "z", at: -22, from: 18, to: 30.7 },
      { axis: "x", at: 18, from: -35.7, to: -22, doors: [{ at: -28 }] },
      { axis: "x", at: 18, from: -22, to: -8, doors: [{ at: -15 }] },
    ],
  });
  // Concrete apron over the gap between the hill and the walls
  const apron = { color: 0x8f938b };
  b.solid("concrete", -43, ROOF - 0.55, -57, 43, ROOF - 0.15, -50.1, apron);
  b.solid("concrete", -43, ROOF - 0.55, -50.1, -36.1, ROOF - 0.15, 12, apron);
  b.solid("concrete", 36.1, ROOF - 0.55, -50.1, 43, ROOF - 0.15, 12, apron);
  // Front: buttresses, a heavy lintel, and retaining walls
  for (const x of [-35, -26, -17, -8.6, 8.6, 17, 26, 35])
    b.solid("concrete", x - 0.7, 0, 12, x + 0.7, ROOF + 0.5, 13.3, {
      color: 0x8f938b,
    });
  b.solid("concrete", -37, ROOF - 0.1, 11.6, 37, ROOF + 0.9, 13.6, {
    color: 0x858981,
  });
  b.solid("concrete", -42, -1, 12.2, -36, ROOF + 0.4, 13.2, apron);
  b.solid("concrete", 36, -1, 12.2, 42, ROOF + 0.4, 13.2, apron);
  for (const sign of [1, -1] as const)
    b.door({
      id: sign > 0 ? "blast-w" : "blast-e",
      x: -sign * 3.54,
      y: 0.1,
      z: 11.9,
      width: 3.52,
      height: 4.7,
      axis: "x",
      sign,
      kind: "blast",
      sealed: true,
    });
  b.wallLamp(-5, 5, 12.05, "s", 16);
  b.wallLamp(5, 5, 12.05, "s", 16);
  b.wallLamp(-22, 4.6, 12.05, "s", 14);
  // Roof: hatch, vents, and air units
  for (const [x0, z0, x1, z1] of [
    [-31.3, -44.8, -29.1, -44.5],
    [-31.3, -46.4, -31, -44.8],
    [-29.4, -46.4, -29.1, -44.8],
  ])
    b.solid("metal", x0, ROOF, z0, x1, ROOF + 0.5, z1, { color: 0x6d7268 });
  b.ladder(-30.2, -46.1, f, ROOF + 0.05, "n");
  for (const [x, z] of [
    [-10, -30],
    [12, -20],
    [20, -40],
    [-20, -8],
    [6, 0],
  ]) {
    b.box("metal", x, ROOF, z, 1.6, 1.1, 1.6, { color: 0x7b8078 });
    b.box("metal", x, ROOF + 1.1, z, 2, 0.16, 2, { color: 0x676c64 });
    b.prop("airUnit", x + 2.4, z, { y: ROOF });
  }
  b.prop("satDish", -4, -44, { y: ROOF });

  // Entry hall
  b.prop("jeep", -5.6, 4.6, { y: f, turn: 0 });
  b.prop("barrierBlock", 3.6, 6, { y: f });
  b.prop("sandbags", 4.6, -3.4, { y: f });
  b.prop("consoleBank", 5.6, 10.8, { y: f, turn: 2 });
  item(b, "door-inside", "terminal", 5.6, 1.25, 10.6, "n", {
    label: "Open the blast door",
    hold: 2,
  });
  // Quarters: beds, a mess, and the armoury
  for (const x of [-34.6, -32, -29.4, -26.8])
    b.prop("bunk", x, 10, { y: f, turn: 2 });
  for (const x of [-33.3, -28.1]) b.prop("locker", x, 11.1, { y: f, turn: 2 });
  b.prop("table", -17, 5, { y: f });
  b.prop("bench", -17, 4, { y: f });
  b.prop("bench", -17, 6, { y: f });
  b.prop("sink", -20.6, 11.1, { y: f, turn: 2 });
  b.prop("shelf", -12, 11, { y: f, turn: 2 });
  b.prop("ammoCrate", -14.6, 11, { y: f });
  item(b, "q-med", "medkit", -20.6, 1.05, 11, "n");
  item(b, "q-ammo", "ammo", -14.6, 0.65, 10.9, "n");
  item(b, "q-armor", "armor", -12, 1.1, 10.9, "n");
  // Stores
  for (const [x, z] of [
    [12, 9.6],
    [13.4, 9.4],
    [12.1, 8.2],
    [32, 9],
    [33.4, 9.2],
    [33.2, 7.6],
    [18, -3],
    [19.4, -3.1],
    [30, -1],
  ])
    b.prop("crate", x, z, { y: f, tilt: (random() - 0.5) * 0.2 });
  b.prop("crate", 12.6, 9.4, { y: f + 1.2, tilt: 0.2 });
  b.prop("container", 25.6, 5.2, { y: f, turn: 1, color: 0x51606b });
  b.prop("forklift", 16, 3.4, { y: f, turn: 1 });
  b.prop("fuelBarrel", 34.6, 2, { y: f });
  b.prop("fuelBarrel", 34.6, 1.2, { y: f });
  b.prop("ammoCrate", 34.4, -4, { y: f, turn: 3 });
  item(b, "s-charges", "charges", 34.3, 0.65, -4, "w");
  // Laboratory
  for (const z of [-15.4, -20, -24.6])
    for (const x of [-23, -17]) b.prop("tableLab", x, z, { y: f });
  b.prop("cabinet", -13, -28, { y: f, turn: 3 });
  b.prop("cabinet", -13, -26.8, { y: f, turn: 3 });
  b.prop("serverRack", -34.8, -13, { y: f, turn: 1 });
  b.prop("serverRack", -34.8, -14, { y: f, turn: 1 });
  b.prop("shelf", -34.9, -18, { y: f, turn: 1 });
  furnishOffice(b, -31.6, -27, 0, f);
  b.prop("mapBoard", -31.6, -30.8, { y: f });
  b.prop("sofa", -34.8, -25.6, { y: f, turn: 1 });
  item(b, "level-card", "keycard", -31.6, 0.92, -26.9, "s", {
    label: "Take level 3 key card",
    hold: 0,
    item: "level 3 key card",
  });
  item(b, "research", "evidence", -17, 1.15, -20, "s", {
    label: "Copy the research data",
    hold: 5,
    item: "Research data",
  });
  // Control room
  b.prop("screenWall", -22, -49.45, { y: f });
  for (const x of [-26, -22, -18]) {
    b.prop("consoleBank", x, -45.6, { y: f });
    b.prop("officeChair", x, -44.5, { y: f, turn: 2 });
  }
  for (const z of [-46, -45, -44, -36, -35])
    b.prop("serverRack", -13, z, { y: f, turn: 3 });
  item(b, "server-charge", "plantCharge", -13.6, 1.2, -44.6, "w", {
    label: "Plant charge on the control servers",
    hold: 3,
  });
  item(b, "ctl-alarm", "alarm", -28, 1.4, -31.2, "n");
  item(b, "camera-terminal", "terminal", -22, 1.25, -45.4, "s", {
    label: "Shut down cameras",
    hold: 3,
  });
  // Reactor hall
  b.prop("reactorCore", 0, -31, { y: f, scale: 1.12 });
  for (const s of [-1, 1]) {
    b.prop("pipeRun", s * 8, -40, { y: f });
    b.prop("pipeRun", s * 8, -22, { y: f });
    b.prop("consoleBank", s * 5.4, -14.6, { y: f, turn: 2 });
    b.prop("pipeRun", s * 4.8, -47, { y: f, turn: 1 });
  }
  item(b, "core-charge", "plantCharge", 0, 1.3, -28.85, "s", {
    label: "Plant charge on the reactor",
    hold: 3,
  });
  // Missile hall
  for (const x of [17.6, 24, 30.4])
    b.prop("missile", x, -36, { y: f, scale: 1.05 });
  b.prop("missileLauncher", 28.6, -19.6, { y: f, turn: 1 });
  b.prop("toolCart", 21, -30, { y: f });
  b.prop("toolCart", 34.6, -29, { y: f, turn: 3 });
  b.prop("crate", 34, -47.6, { y: f });
  item(b, "missile-charge", "plantCharge", 24, 1.1, -31.4, "s", {
    label: "Plant charge on the missiles",
    hold: 3,
  });
  for (const [x, z, power] of [
    [0, 8, 20],
    [0, -2, 20],
    [-28, -9, 14],
    [-14, -9, 14],
    [14, -9, 14],
    [28, -9, 14],
    [-29, 6, 14],
    [-15, 6, 14],
    [16, 5, 18],
    [28, 5, 18],
    [22, -3, 16],
    [-20, -16, 20],
    [-20, -25, 20],
    [-31.6, -27, 12],
    [-31, -15, 14],
    [-28, -40, 14],
    [-19, -40, 16],
    [0, -16, 18],
    [-7, -31, 20],
    [7, -31, 20],
    [0, -45, 18],
    [18, -20, 20],
    [29, -26, 20],
    [21, -34, 20],
    [29, -44, 20],
  ])
    b.ceilingLamp(x, 6.02, z, power * 2.4, 0xeaf2ff);

  dressHall(b, [-11.8, -49.7, 11.8, -11.1], f, 5.9, {
    pillars: [
      [-8.4, -36],
      [8.4, -36],
      [-8.4, -26],
      [8.4, -26],
    ],
    stripe: 0xa8301f,
  });
  dressHall(b, [12.1, -49.7, 35.7, -11.1], f, 5.9, {
    pillars: [
      [14, -27],
      [33.8, -24.6],
    ],
  });
  dressHall(b, [-35.7, -30.9, -12.1, -11.1], f, 5.9, { stripe: 0x4d7a8c });
  dressHall(b, [-7.9, -6.9, 7.9, 11.6], f, 5.9);
  dressHall(b, [-35.7, -49.7, -12.1, -31.1], f, 5.9, { stripe: 0x4d7a8c });
  clutter(b, random, [-32, -46, 32, 8], 14, { y: ROOF, gap: 2 });

  // --- forecourt ---
  b.perimeterWall(-28, 48, -5.2, 48, 3.4);
  b.perimeterWall(5.2, 48, 28, 48, 3.4);
  b.fence(-28, 12, -28, 48);
  b.fence(28, 12, 28, 48);
  b.door({
    id: "barrier",
    x: -3.6,
    y: 0,
    z: 50,
    width: 7,
    height: 1.2,
    axis: "x",
    sign: 1,
    kind: "barrier",
  });
  hut(b, -12.4, 40, { door: "e", id: "guard-hut", w: 7, d: 5 });
  b.prop("consoleBank", -13.6, 38.2, { y: f });
  item(b, "door-outside", "terminal", -13.6, 1.25, 38.4, "s", {
    label: "Open the blast door",
    hold: 2.5,
  });
  b.prop("missileLauncher", 16, 33, { turn: 0 });
  b.prop("truck", 22.6, 34, { turn: 2 });
  b.prop("fuelTank", -22, 28, { turn: 0 });
  b.prop("transformer", -22, 18);
  b.tower(24.4, 44, "w", { searchlight: 3.5 });
  b.tower(-24.4, 44, "e", { searchlight: 2.7, soldier: { minDifficulty: 1 } });
  for (const [x, z, turn] of [
    [-19, 32, 1],
    [11, 44, 2],
    [9.6, 18, 3],
  ] as const)
    b.lampPost(x, z, turn, 30, 0xe8f0ff);
  level.cameras.push(
    {
      id: "cam-front",
      x: 7,
      y: 5,
      z: 13.6,
      yaw: 0,
      sweep: 1,
      range: 24,
    },
    {
      id: "cam-hall",
      x: 0,
      y: 5,
      z: -10.6,
      yaw: 0,
      sweep: 0.5,
      range: 20,
    },
    {
      id: "cam-corridor",
      x: -35.4,
      y: 4.4,
      z: -9,
      yaw: 1.57,
      sweep: 0.1,
      range: 20,
    },
    {
      id: "cam-reactor",
      x: 11.6,
      y: 5,
      z: -46,
      yaw: -0.8,
      sweep: 0.6,
      range: 20,
    },
  );

  // Soldiers
  post(b, "guard", -3, 46, 0);
  post(b, "guard", 3.2, 52.6, 0);
  post(b, "guard", -11.4, 40.6, -2, { y: f });
  post(b, "soldier", 6, 17, 0);
  patrol(b, "soldier", [
    [-6, 20, 3],
    [-6, 34, 2],
    [8, 40, 3],
    [8, 22, 2],
  ]);
  patrol(b, "leader", [
    [0, 26, 3],
    [2, 62, 4],
    [-12, 86, 3],
    [2, 62],
  ]);
  patrol(b, "soldier", [
    [-50, -6, 4],
    [-44, -34, 4],
    [-38.6, -54, 3],
    [20, -56, 4],
  ]);
  patrol(
    b,
    "soldier",
    [
      [48, -40, 4],
      [46, 4, 4],
      [58, -60, 3],
    ],
    { minDifficulty: 1 },
  );
  patrol(
    b,
    "guard",
    [
      [-30, -9, 4],
      [30, -9, 4],
    ],
    { y: f },
  );
  patrol(
    b,
    "soldier",
    [
      [2, 8, 3],
      [2, -8, 3],
      [-20, -9, 2],
    ],
    { y: f, minDifficulty: 1 },
  );
  post(b, "guard", -15, 3, 0.5, { y: f });
  post(b, "soldier", -30, 7, 1.5, { y: f });
  patrol(
    b,
    "guard",
    [
      [21, 1.4, 4],
      [30, 1.4, 4],
    ],
    { y: f },
  );
  patrol(
    b,
    "guard",
    [
      [-20, -13.4, 4],
      [-20, -29.4, 4],
      [-14.6, -22, 3],
    ],
    { y: f },
  );
  post(b, "guard", -24, -43.6, Math.PI, { y: f });
  patrol(
    b,
    "soldier",
    [
      [-30, -38, 5],
      [-16, -40, 4],
    ],
    { y: f },
  );
  patrol(
    b,
    "commando",
    [
      [-6, -18, 3],
      [-6, -44, 3],
      [6, -44, 3],
      [6, -18, 3],
    ],
    { y: f },
  );
  patrol(
    b,
    "soldier",
    [
      [15, -16, 3],
      [15, -44, 3],
      [21, -46, 2],
    ],
    { y: f },
  );
  post(b, "heavy", 22, -25.6, 0, { y: f });
  patrol(
    b,
    "commando",
    [
      [32.6, -45, 3],
      [27.2, -28, 3],
    ],
    { y: f, minDifficulty: 2 },
  );

  clutter(b, random, [-26, 15, 26, 46], 12, {
    keep: (x, z) => (Math.abs(x) < 5 && z > 12) || Math.hypot(x, z - 16) < 8,
  });
  level.reinforcements = [
    { x: 0, z: 60 },
    { x: -10, z: 24 },
  ];
  level.zones = [
    { id: "plant", x0: -35.6, z0: -49.6, x1: 35.6, z1: 11.4, y1: 4 },
    { id: "blastArea", x0: -40, z0: -54, x1: 40, z1: 20 },
  ];

  const clear = (x: number, z: number) =>
    rectDistance(x, z, [-44, -58, 44, 50]) < 4 ||
    pathDistance(x, z, ROAD) < 10 ||
    pathDistance(x, z, TRAIL) < 2.6 ||
    pathDistance(x, z, TRAIL2) < 2.6 ||
    Math.hypot(x - LANDING.x, z - LANDING.z) < 19 ||
    Math.hypot(x - level.start.x, z - level.start.z) < 5;
  b.forest({ random, count: 1050, half: 139, clear });
  b.rocks({
    random,
    count: 230,
    half: 132,
    clear: (x, z) =>
      rectDistance(x, z, [-42, -56, 42, 50]) < 2 ||
      pathDistance(x, z, ROAD) < 7 ||
      pathDistance(x, z, TRAIL) < 2.6 ||
      pathDistance(x, z, TRAIL2) < 2.6 ||
      Math.hypot(x - LANDING.x, z - LANDING.z) < 13,
  });
  return level;
}

export const mission4: MissionDefinition = {
  id: "weapons-facility",
  number: 4,
  name: "Secret Weapons Facility",
  place: "Hollow Ridge",
  brief: [
    "Wren saw trucks go into Hollow Ridge and never come out. Volkh has a plant inside the hill, and he is fitting new warheads to his missiles there.",
    "Find a way in. The head of research has a level 3 key card for the reactor and the missile hall. Put a charge on the reactor, the missiles, and the control servers.",
    "The third charge starts a two-minute timer. Be out of the hill when it ends, then walk to the clearing in the north-east.",
  ],
  approaches: [
    "Roof hatch: the forest trail leads over the hill to an open air shaft with a ladder.",
    "Front: the guard hut in the forecourt has the switch for the blast door.",
    "Stores: a steel door on the right side of the front is not locked.",
  ],
  env: {
    time: "06:15, heavy fog",
    weather: "mist",
    sun: { azimuth: 1.0, height: 0.3, color: 0xe6e2d6, power: 1.4 },
    sky: {
      top: 0x8b959b,
      horizon: 0xb9bfbe,
      ground: 0x565a54,
      cloud: 0xbcc2c2,
      cover: 0.9,
      stars: 0,
    },
    ambient: 0.9,
    fog: { color: 0xa6adac, density: 0.0125 },
    daylight: 0.66,
    exposure: 1.28,
  },
  objectives: [
    {
      id: "enter",
      text: "Find a way into the hill",
      target: { x: -30.2, y: 7, z: -44 },
    },
    {
      id: "card",
      text: "Take the level 3 key card from the research office",
      target: "level-card",
    },
    {
      id: "core",
      text: "Plant a charge on the reactor",
      target: "core-charge",
    },
    {
      id: "missiles",
      text: "Plant a charge on the missiles",
      target: "missile-charge",
    },
    {
      id: "servers",
      text: "Plant a charge on the control servers",
      target: "server-charge",
    },
    {
      id: "clear",
      text: "Get out of the hill before the charges blow",
      hidden: true,
      target: { x: 0, y: 1, z: 30 },
    },
    {
      id: "leave",
      text: "Reach the helicopter in the north-east",
      hidden: true,
      target: { x: LANDING.x, y: 12, z: LANDING.z },
    },
    {
      id: "research",
      text: "Copy the research data in the laboratory",
      optional: true,
      target: "research",
    },
    {
      id: "cameras",
      text: "Shut down the cameras",
      optional: true,
      target: "camera-terminal",
    },
    { id: "quiet", text: "Finish without an alarm", optional: true },
  ],
  loadout: [
    { weapon: "mr4", rounds: 120 },
    { weapon: "p9s", rounds: 45 },
    { weapon: "grenade", rounds: 2 },
  ],
  armor: 60,
  xp: 1600,
  unlock: "longbow",
  parMinutes: 16,
  shots: [
    { from: [-15, 6.5, 47], to: [-9, 6, 50], look: [2, 3, 12] },
    { from: [8, 1.8, -20], to: [9.6, 2.2, -24], look: [-1, 3, -32] },
    { from: [34, 3.4, -28], to: [34, 3.6, -32], look: [18, 1, -38] },
    { from: [-52, 12, -46], to: [-48, 12, -52], look: [-14, 6, -26] },
  ],
  build,
  start: (sim) => {
    sim.later(2.5, () =>
      sim.radio(
        "Ghost, the trail goes over the hill. Look for an air shaft on the roof of the plant.",
      ),
    );
    sim.later(11, () =>
      sim.radio(
        "There is also a forecourt on the south side. The blast door there opens from the guard hut.",
      ),
    );
  },
  used: (sim, entry) => {
    if (entry.id === "door-inside" || entry.id === "door-outside") {
      sim.openDoor("blast-w");
      sim.openDoor("blast-e");
      sim.message("The blast door is opening");
    }
    if (entry.id === "level-card") {
      sim.complete("card");
      sim.radio("Level 3. That opens the reactor and the missile hall.");
      sim.checkpoint("Level 3 key card");
    }
    if (entry.id === "research") sim.complete("research");
    if (entry.id === "camera-terminal") {
      sim.disableCameras();
      sim.complete("cameras");
      sim.message("Cameras are off", "good");
    }
    const target = {
      "core-charge": "core",
      "missile-charge": "missiles",
      "server-charge": "servers",
    }[entry.id];
    if (!target) return;
    sim.complete(target);
    if (allUsed(sim, CHARGES)) {
      sim.flags.countdown = 120;
      sim.reveal("clear");
      sim.radio("All three are set. Two minutes. Get out of there!");
      sim.checkpoint("Charges set");
    } else sim.checkpoint("Charge set");
  },
  tick: (sim, dt) => {
    reach(
      sim,
      "enter",
      "plant",
      "So this is where the trucks went. Find the head of research.",
      "Inside the hill",
    );
    watchQuiet(sim);
    runCountdown(sim, dt, () => {
      const inside = sim.inZone("blastArea");
      blast(sim, CHARGES);
      for (let k = 0; k < 5; k += 1)
        sim.later(0.3 + k * 0.5, () =>
          sim.explode(
            { x: -24 + k * 12, y: 7.4, z: -12 - ((k * 17) % 31) },
            520,
            15,
            -1,
          ),
        );
      if (inside) {
        sim.hurtPlayer(999, 0, true);
        return;
      }
      sim.complete("clear");
      sim.reveal("leave");
      sim.radio(
        "The whole ridge just jumped. Good work. The helicopter will pick you up in the north-east clearing.",
      );
      sim.checkpoint("The plant is gone");
    });
    helicopterExit(sim, LANDING, {
      id: "leave",
      ready: sim.isDone("clear"),
      reason: "The plant and its missiles are buried under the ridge.",
    });
  },
};

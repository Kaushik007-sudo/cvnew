import { Matrix4, Quaternion, Vector3 } from "three";
import type { LevelData, PropKind } from "../level";
import { HEAVY_DRAW, HEAVY_TINTS } from "./heavy-props";
import { Kit, type Vec2 } from "./kit";
import {
  DARK,
  type Draw,
  GLASS,
  OLIVE,
  PAINT,
  RUBBER,
  STEEL,
  wheel,
} from "./parts";

const chair: Draw = (kit) => {
  kit.box("plain", 0x23262a, 0, 0.46, 0.02, 0.48, 0.08, 0.46, {
    rough: 0.9,
    bevel: 0.025,
  });
  kit.at(0, 0.76, -0.23, [0.12, 0, 0], () =>
    kit.box("plain", 0x23262a, 0, 0, 0, 0.44, 0.44, 0.06, {
      rough: 0.9,
      bevel: 0.025,
    }),
  );
  kit.box("plain", 0x111213, 0, 0.6, -0.26, 0.06, 0.24, 0.03, STEEL);
  kit.cylinder("plain", 0x303234, 0, 0.27, 0, 0.03, 0.025, 0.34, "y", 8, STEEL);
  for (let k = 0; k < 5; k += 1)
    kit.at(0, 0.09, 0, [0, (k / 5) * Math.PI * 2, 0], () => {
      kit.box("plain", 0x17181a, 0, 0, 0.14, 0.045, 0.035, 0.27, PAINT);
      kit.cylinder(
        "plain",
        0x0e0e0e,
        0,
        -0.045,
        0.26,
        0.032,
        0.032,
        0.05,
        "x",
        8,
        RUBBER,
      );
    });
  for (const s of [-1, 1]) {
    kit.box("plain", 0x111213, s * 0.27, 0.66, 0, 0.05, 0.03, 0.26, RUBBER);
    kit.box("plain", 0x111213, s * 0.27, 0.56, 0.02, 0.025, 0.2, 0.035, STEEL);
  }
};

function monitor(
  kit: Kit,
  x: number,
  y: number,
  z: number,
  turn = 0,
  glow = 0x3c6a72,
) {
  kit.at(x, y, z, [0, turn, 0], () => {
    kit.box("plain", 0x1a1b1c, 0, 0.012, -0.03, 0.22, 0.024, 0.16, {
      rough: 0.5,
      bevel: 0.006,
    });
    kit.box("plain", 0x1a1b1c, 0, 0.1, -0.05, 0.05, 0.18, 0.03, { rough: 0.5 });
    kit.box("plain", 0x1a1b1c, 0, 0.3, 0, 0.5, 0.32, 0.035, {
      rough: 0.45,
      bevel: 0.008,
    });
    kit.box("glow", glow, 0, 0.305, 0.0185, 0.465, 0.275, 0.002);
    for (let k = 0; k < 6; k += 1)
      kit.box(
        "glow",
        0x9ed6cf,
        -0.2 + ((k * 37) % 10) * 0.012,
        0.4 - k * 0.036,
        0.02,
        0.05 + ((k * 53) % 11) * 0.02,
        0.008,
        0.001,
      );
  });
}

function papers(kit: Kit, x: number, y: number, z: number, turn = 0.2) {
  kit.at(x, y, z, [0, turn, 0], () => {
    kit.box("plain", 0xd8d5c8, 0, 0.004, 0, 0.21, 0.008, 0.297, {
      rough: 0.95,
    });
    kit.box("plain", 0xe4e2d8, 0.05, 0.011, 0.04, 0.21, 0.004, 0.297, {
      rough: 0.95,
    });
  });
}

const truck: Draw = (kit, tint) => {
  const frame = 0x23251f;
  // Chassis
  for (const s of [-1, 1])
    kit.box("plain", frame, s * 0.42, 0.82, -0.1, 0.12, 0.2, 7.3, {
      rough: 0.8,
    });
  for (const z of [2.6, -1.25, -2.5]) {
    kit.cylinder("plain", frame, 0, 0.56, z, 0.09, 0.09, 1.7, "x", 10, {
      rough: 0.7,
      metal: 0.4,
    });
    kit.cylinder("plain", frame, 0, 0.56, z, 0.2, 0.2, 0.3, "x", 12, {
      rough: 0.7,
      metal: 0.4,
    });
    for (const s of [-1, 1] as const) wheel(kit, s * 1.0, z, 0.55, 0.36, s);
  }
  kit.cylinder(
    "metal",
    tint,
    0.86,
    0.85,
    0.75,
    0.28,
    0.28,
    0.95,
    "z",
    14,
    PAINT,
  );
  kit.box("metal", tint, -0.86, 0.85, 0.7, 0.5, 0.5, 0.8, PAINT);
  // Cab, drawn as a side outline so that the front leans like a real cabover
  const side: Vec2[] = [
    [1.78, 0.75],
    [2.12, 0.75],
    [2.25, 1.12],
    [2.95, 1.12],
    [3.08, 0.75],
    [3.72, 0.75],
    [3.76, 1.55],
    [3.52, 2.52],
    [3.4, 2.62],
    [1.84, 2.62],
    [1.78, 2.5],
  ];
  kit.extrude("metal", tint, side, -1.17, 1.17, { ...PAINT, bevel: 0.05 });
  kit.at(0, 2.04, 3.655, [-0.245, 0, 0], () => {
    kit.box("plain", 0x0c1012, 0, 0, 0, 2.02, 0.78, 0.03, GLASS);
    kit.box("plain", DARK, 0, 0, 0.012, 0.05, 0.8, 0.03, RUBBER);
    kit.box("plain", DARK, 0, 0.41, 0.01, 2.08, 0.04, 0.03, RUBBER);
    kit.box("plain", DARK, 0, -0.41, 0.01, 2.08, 0.04, 0.03, RUBBER);
    for (const s of [-1, 1])
      kit.rod(
        "plain",
        DARK,
        [
          [s * 0.45, -0.38, 0.04],
          [s * 0.45 + 0.3, 0.1, 0.04],
        ],
        0.008,
        5,
        RUBBER,
      );
  });
  for (const s of [-1, 1]) {
    kit.box("plain", 0x0c1012, s * 1.168, 2.05, 2.75, 0.02, 0.62, 0.95, GLASS);
    kit.box("plain", DARK, s * 1.17, 2.05, 2.24, 0.03, 0.66, 0.04, RUBBER);
    kit.box("plain", DARK, s * 1.176, 1.45, 2.24, 0.012, 1.3, 0.018, RUBBER);
    kit.box("plain", DARK, s * 1.176, 1.3, 3.24, 0.012, 0.95, 0.018, RUBBER);
    kit.box("plain", DARK, s * 1.19, 1.55, 2.38, 0.03, 0.04, 0.16, PAINT);
    kit.rod(
      "plain",
      DARK,
      [
        [s * 1.16, 2.35, 3.5],
        [s * 1.42, 2.3, 3.62],
        [s * 1.42, 1.75, 3.62],
      ],
      0.014,
      6,
      STEEL,
    );
    kit.box("plain", DARK, s * 1.42, 2.02, 3.63, 0.17, 0.36, 0.05, PAINT);
    kit.box("plain", DARK, s * 0.82, 0.98, 3.78, 0.38, 0.24, 0.06, PAINT);
    kit.cylinder(
      "plain",
      0xb9bcae,
      s * 0.86,
      0.98,
      3.81,
      0.095,
      0.085,
      0.04,
      "z",
      14,
      { rough: 0.12, metal: 0.6 },
    );
    kit.box("plain", 0xb06a1c, s * 0.68, 0.98, 3.812, 0.07, 0.14, 0.02, {
      rough: 0.3,
    });
    kit.box("plain", frame, s * 1.02, 0.62, 2.03, 0.3, 0.05, 0.42, PAINT);
  }
  // Grille and bumper
  for (let k = 0; k < 6; k += 1)
    kit.box(
      "plain",
      DARK,
      0,
      1.22 + k * 0.065,
      3.765 - k * 0.002,
      1.3,
      0.032,
      0.03,
      PAINT,
    );
  kit.box("metal", 0x31362a, 0, 0.72, 3.84, 2.36, 0.26, 0.16, PAINT);
  kit.box("plain", 0xd8d8cc, 0, 0.72, 3.925, 0.5, 0.11, 0.006, { rough: 0.6 });
  // Load bed
  kit.box("wood", 0x7d7a68, 0, 1.12, -1.05, 2.36, 0.1, 5.3);
  for (const s of [-1, 1]) {
    kit.box("metal", tint, s * 1.17, 1.4, -1.05, 0.05, 0.52, 5.3, PAINT);
    for (let k = 0; k < 6; k += 1)
      kit.box(
        "metal",
        tint,
        s * 1.205,
        1.4,
        -3.45 + k * 0.96,
        0.04,
        0.54,
        0.07,
        PAINT,
      );
    kit.box("plain", DARK, s * 0.95, 0.72, -3.55, 0.5, 0.42, 0.02, RUBBER);
    kit.box("plain", 0x7c1c14, s * 0.92, 1.0, -3.74, 0.26, 0.1, 0.05, {
      rough: 0.3,
    });
  }
  kit.box("metal", tint, 0, 1.4, 1.6, 2.36, 0.52, 0.05, PAINT);
  kit.box("metal", tint, 0, 1.4, -3.7, 2.36, 0.52, 0.05, PAINT);
  for (const x of [-0.7, 0, 0.7])
    kit.box("metal", tint, x, 1.4, -3.735, 0.07, 0.5, 0.03, PAINT);
  // Canvas cover with sagging bays
  const canvas = 0x5c5e42;
  const bays = 5;
  for (let k = 0; k < bays; k += 1) {
    const z0 = -3.68 + k * 1.06;
    const cut = (z: number, sag: number) => ({
      z,
      w: 1.19 - sag,
      h: 0.66 - sag * 0.6,
      y: 2.26,
      square: 5,
    });
    kit.hull(
      "sandbag",
      canvas,
      [
        cut(z0, 0),
        cut(z0 + 0.3, 0.035),
        cut(z0 + 0.76, 0.035),
        cut(z0 + 1.06, 0),
      ],
      20,
    );
  }
  for (const s of [-1, 1])
    for (let k = 0; k < 11; k += 1)
      kit.rod(
        "plain",
        0x8d8566,
        [
          [s * 1.2, 1.75, -3.6 + k * 0.5],
          [s * 1.22, 1.5, -3.6 + k * 0.5],
        ],
        0.007,
        4,
        RUBBER,
      );
  kit.box("plain", 0x14150f, 0, 2.2, -3.7, 1.7, 0.95, 0.05, { rough: 1 });
};

const jeep: Draw = (kit, tint) => {
  const body: Vec2[] = [
    [-2.02, 0.52],
    [-1.72, 0.45],
    [-1.62, 0.78],
    [-1.0, 0.78],
    [-0.88, 0.45],
    [0.88, 0.45],
    [1.0, 0.78],
    [1.62, 0.78],
    [1.74, 0.48],
    [2.0, 0.5],
    [2.03, 0.98],
    [0.75, 1.1],
    [0.62, 1.12],
    [-2.02, 1.12],
  ];
  kit.extrude("metal", tint, body, -0.86, 0.86, { ...PAINT, bevel: 0.035 });
  const cabin: Vec2[] = [
    [0.66, 1.1],
    [0.34, 1.76],
    [0.26, 1.82],
    [-1.86, 1.82],
    [-1.94, 1.74],
    [-1.98, 1.1],
  ];
  kit.extrude("metal", tint, cabin, -0.8, 0.8, { ...PAINT, bevel: 0.05 });
  kit.at(0, 1.43, 0.515, [-0.45, 0, 0], () => {
    kit.box("plain", 0x0c1012, 0, 0, 0, 1.38, 0.56, 0.02, GLASS);
    kit.box("plain", DARK, 0, 0, 0.008, 0.035, 0.58, 0.02, RUBBER);
  });
  for (const s of [-1, 1]) {
    for (const [z, w] of [
      [-0.12, 0.74],
      [-0.93, 0.7],
      [-1.6, 0.42],
    ])
      kit.box("plain", 0x0c1012, s * 0.8, 1.46, z, 0.02, 0.44, w, GLASS);
    for (const z of [0.32, -0.52, -1.33])
      kit.box("plain", DARK, s * 0.862, 0.95, z, 0.012, 0.75, 0.014, RUBBER);
    for (const z of [-0.36, -1.18])
      kit.box("plain", DARK, s * 0.875, 1.02, z, 0.025, 0.03, 0.13, PAINT);
    for (const z of [1.31, -1.31])
      wheel(kit, s * 0.74, z, 0.39, 0.25, s as 1 | -1);
    kit.cylinder(
      "plain",
      0xb9bcae,
      s * 0.6,
      0.85,
      2.02,
      0.1,
      0.09,
      0.05,
      "z",
      14,
      { rough: 0.12, metal: 0.6 },
    );
    kit.box("plain", 0xb06a1c, s * 0.78, 0.85, 2.03, 0.08, 0.08, 0.03, {
      rough: 0.3,
    });
    kit.box("plain", 0x7c1c14, s * 0.72, 0.9, -2.04, 0.12, 0.2, 0.03, {
      rough: 0.3,
    });
    kit.box("plain", DARK, s * 0.98, 1.24, 0.48, 0.16, 0.14, 0.06, PAINT);
    kit.box("metal", tint, s * 0.88, 0.8, 1.31, 0.07, 0.05, 0.86, PAINT);
    kit.box("metal", tint, s * 0.88, 0.8, -1.31, 0.07, 0.05, 0.86, PAINT);
  }
  for (let k = 0; k < 7; k += 1)
    kit.box(
      "plain",
      DARK,
      -0.36 + k * 0.12,
      0.84,
      2.025,
      0.06,
      0.24,
      0.03,
      PAINT,
    );
  kit.box("plain", 0x24271e, 0, 0.56, 2.1, 1.7, 0.16, 0.12, PAINT);
  kit.box("plain", 0x24271e, 0, 0.56, -2.08, 1.7, 0.14, 0.1, PAINT);
  kit.box("metal", tint, 0, 1.12, 1.3, 1.1, 0.05, 1.1, PAINT);
  kit.at(0, 1.15, -2.14, [0, Math.PI / 2, 0], () =>
    wheel(kit, 0, 0, 0.36, 0.22, 1),
  );
  kit.rod(
    "plain",
    DARK,
    [
      [-0.7, 1.1, -1.95],
      [-0.72, 3.1, -2.05],
    ],
    0.008,
    5,
    RUBBER,
  );
};

const apc: Draw = (kit, tint) => {
  const hull: Vec2[] = [
    [-3.55, 1.0],
    [-3.2, 0.55],
    [2.75, 0.55],
    [3.58, 1.12],
    [2.35, 1.72],
    [1.5, 1.98],
    [-3.35, 1.98],
  ];
  kit.extrude("metal", tint, hull, -0.95, 0.95, { ...PAINT, bevel: 0.02 });
  for (const s of [-1, 1]) {
    // Sloped sides
    kit.at(s * 1.14, 1.5, -0.7, [0, 0, s * 0.42], () =>
      kit.box("metal", tint, 0, 0, 0, 0.12, 0.98, 5.3, PAINT),
    );
    kit.box("metal", tint, s * 1.16, 1.02, -0.35, 0.44, 0.26, 6.2, PAINT);
    for (const z of [2.35, 0.95, -0.95, -2.35])
      wheel(kit, s * 1.16, z, 0.54, 0.34, s as 1 | -1);
    kit.box("plain", DARK, s * 1.2, 1.58, 0.35, 0.05, 0.12, 0.3, GLASS);
    for (const z of [-0.6, -1.6, -2.6])
      kit.cylinder(
        "plain",
        0x2a2e21,
        s * 1.27,
        1.45,
        z,
        0.07,
        0.07,
        0.08,
        "x",
        10,
        PAINT,
      );
    kit.box("metal", tint, s * 0.45, 1.86, 1.95, 0.6, 0.1, 0.5, PAINT);
    kit.box("plain", 0x0c1012, s * 0.45, 1.79, 2.22, 0.42, 0.13, 0.04, GLASS);
    kit.cylinder(
      "plain",
      0xb9bcae,
      s * 0.85,
      1.42,
      2.95,
      0.09,
      0.09,
      0.08,
      "z",
      12,
      { rough: 0.15, metal: 0.6 },
    );
    kit.rod(
      "plain",
      0x3a3f30,
      [
        [s * 0.7, 2.0, -3.1],
        [s * 0.7, 2.18, -3.1],
        [s * 0.7, 2.18, -1.5],
        [s * 0.7, 2.0, -1.5],
      ],
      0.02,
      6,
      STEEL,
    );
  }
  kit.cylinder("metal", tint, 0, 2.24, 0.25, 0.78, 0.52, 0.5, "y", 20, PAINT);
  kit.cylinder(
    "plain",
    0x25281f,
    0,
    2.3,
    1.3,
    0.045,
    0.035,
    1.5,
    "z",
    10,
    STEEL,
  );
  kit.cylinder(
    "plain",
    0x25281f,
    0,
    2.3,
    2.05,
    0.06,
    0.06,
    0.18,
    "z",
    10,
    STEEL,
  );
  kit.cylinder(
    "plain",
    0x25281f,
    0.2,
    2.28,
    0.95,
    0.025,
    0.025,
    0.8,
    "z",
    8,
    STEEL,
  );
  kit.box("metal", tint, 0, 2.3, 0.72, 0.5, 0.26, 0.24, PAINT);
  kit.cylinder("metal", tint, 0, 2.05, -1.4, 0.36, 0.34, 0.1, "y", 16, PAINT);
  kit.rod(
    "plain",
    DARK,
    [
      [-0.8, 2.0, -2.9],
      [-0.86, 4.1, -3.2],
    ],
    0.01,
    5,
    RUBBER,
  );
};

/** Troop helicopter. The rotors are separate, because they turn. */
export function drawHelicopterBody(kit: Kit, tint: number, blades: boolean) {
  const c = (z: number, w: number, h: number, y: number, square = 3) => ({
    z,
    w,
    h,
    y,
    square,
  });
  kit.hull(
    "metal",
    tint,
    [
      c(4.55, 0.18, 0.2, 1.32, 2),
      c(4.3, 0.55, 0.45, 1.36, 2.3),
      c(3.7, 0.92, 0.72, 1.5, 2.6),
      c(2.9, 1.14, 0.95, 1.68),
      c(1.8, 1.22, 1.06, 1.78, 3.6),
      c(-1.7, 1.22, 1.06, 1.78, 3.6),
      c(-2.7, 1.0, 0.9, 1.92, 3),
      c(-3.6, 0.52, 0.5, 2.22, 2.4),
      c(-5.2, 0.34, 0.36, 2.34, 2.2),
      c(-9.3, 0.2, 0.24, 2.5, 2),
    ],
    24,
    { rough: 0.55, metal: 0.12 },
  );
  // Engine deck
  for (const s of [-1, 1]) {
    kit.hull(
      "metal",
      tint,
      [
        c(1.9, 0.2, 0.2, 2.98, 2),
        c(1.7, 0.36, 0.32, 3.0, 2.4),
        c(-1.2, 0.36, 0.34, 3.0, 2.6),
        c(-2.1, 0.22, 0.24, 2.92, 2),
      ].map((ring) => ring),
      14,
      { rough: 0.55, metal: 0.12 },
    );
    kit.cylinder(
      "plain",
      0x101110,
      s * 0.52,
      3.0,
      1.72,
      0.2,
      0.22,
      0.2,
      "z",
      14,
      STEEL,
    );
    kit.at(s * 0.62, 3.02, -1.5, [0, s * 0.9, 0], () =>
      kit.cylinder("plain", 0x26221d, 0, 0, 0, 0.17, 0.2, 0.6, "z", 12, {
        rough: 0.7,
        metal: 0.6,
      }),
    );
    kit.box("metal", tint, s * 0.4, 2.92, 0.2, 0.62, 0.5, 3.3, {
      ...PAINT,
      bevel: 0.14,
    });
    // Glass
    kit.at(s * 0.52, 1.98, 3.42, [-0.72, s * 0.34, 0], () =>
      kit.box("plain", 0x0a0f12, 0, 0, 0, 0.9, 0.74, 0.03, GLASS),
    );
    kit.at(s * 0.45, 1.24, 4.18, [0.35, s * 0.5, 0], () =>
      kit.box("plain", 0x0a0f12, 0, 0, 0, 0.42, 0.34, 0.03, GLASS),
    );
    kit.at(s * 1.15, 1.98, 2.55, [0, s * 0.09, 0], () =>
      kit.box("plain", 0x0a0f12, 0, 0, 0, 0.03, 0.66, 0.78, GLASS),
    );
    for (let k = 0; k < 5; k += 1)
      kit.cylinder(
        "plain",
        0x0a0f12,
        s * 1.215,
        2.05,
        1.2 - k * 0.72,
        0.19,
        0.19,
        0.03,
        "x",
        16,
        GLASS,
      );
    kit.box("plain", DARK, s * 1.225, 1.66, 1.62, 0.02, 1.62, 0.02, RUBBER);
    kit.box("plain", DARK, s * 1.225, 1.66, 0.52, 0.02, 1.62, 0.02, RUBBER);
    kit.box("plain", DARK, s * 1.24, 2.5, 0.2, 0.05, 0.05, 2.9, PAINT);
    // Stub tanks and main wheels
    kit.hull(
      "metal",
      tint,
      [
        c(1.5, 0.08, 0.08, 0.98, 2),
        c(1.2, 0.26, 0.26, 0.98, 2),
        c(-1.4, 0.26, 0.26, 0.98, 2),
        c(-1.8, 0.1, 0.1, 0.98, 2),
      ],
      14,
      { rough: 0.55, metal: 0.12 },
    );
    kit.rod(
      "plain",
      0x33372b,
      [
        [s * 0.9, 1.0, -0.9],
        [s * 1.5, 0.45, -1.0],
      ],
      0.055,
      8,
      STEEL,
    );
    kit.rod(
      "plain",
      0x33372b,
      [
        [s * 1.0, 1.7, -1.1],
        [s * 1.5, 0.5, -1.0],
      ],
      0.045,
      8,
      STEEL,
    );
    wheel(kit, s * 1.56, -1.0, 0.42, 0.26, s as 1 | -1);
    // Tail plane
    kit.box("metal", tint, s * 0.75, 2.5, -8.4, 1.3, 0.07, 0.6, PAINT);
  }
  for (const s of [-1, 1])
    kit.cylinder(
      "plain",
      0x171716,
      s * 0.13,
      0.26,
      3.4,
      0.26,
      0.26,
      0.13,
      "x",
      14,
      RUBBER,
    );
  kit.rod(
    "plain",
    0x33372b,
    [
      [0, 0.95, 3.4],
      [0, 0.26, 3.4],
    ],
    0.05,
    8,
    STEEL,
  );
  const fin: Vec2[] = [
    [-9.2, 2.3],
    [-10.35, 4.5],
    [-9.75, 4.6],
    [-8.3, 2.72],
  ];
  kit.extrude("metal", tint, fin, -0.09, 0.09, { ...PAINT, bevel: 0.04 });
  kit.cylinder(
    "plain",
    0x2b2e27,
    0,
    3.55,
    0.35,
    0.22,
    0.16,
    0.7,
    "y",
    14,
    STEEL,
  );
  kit.box("plain", 0xa31c14, 0, 4.66, -10.05, 0.08, 0.1, 0.12, { rough: 0.3 });
  kit.rod(
    "plain",
    DARK,
    [
      [0, 2.85, -3.4],
      [0, 3.1, -6.2],
      [0, 2.75, -8.6],
    ],
    0.006,
    4,
    RUBBER,
  );
  if (blades) {
    drawMainRotor(kit, 0, 3.92, 0.35, 0.35);
    kit.at(0.24, 4.05, -9.85, [0, 0, 0], () => drawTailRotor(kit));
  }
}

export function drawMainRotor(
  kit: Kit,
  x: number,
  y: number,
  z: number,
  turn: number,
  droop = 0.045,
) {
  kit.at(x, y, z, [0, turn, 0], () => {
    kit.cylinder("plain", 0x2b2e27, 0, 0, 0, 0.26, 0.22, 0.2, "y", 12, STEEL);
    for (let k = 0; k < 5; k += 1)
      kit.at(0, 0, 0, [0, (k / 5) * Math.PI * 2, 0], () => {
        kit.box("plain", 0x34372f, 0, 0, 0.55, 0.13, 0.09, 0.8, STEEL);
        kit.at(0, 0, 0.9, [droop, 0, 0], () =>
          kit.box("plain", 0x24261f, 0, 0, 2.9, 0.44, 0.045, 5.8, {
            rough: 0.7,
            bevel: 0.015,
          }),
        );
      });
  });
}

export function drawTailRotor(kit: Kit) {
  kit.cylinder("plain", 0x2b2e27, 0, 0, 0, 0.09, 0.09, 0.22, "x", 10, STEEL);
  for (let k = 0; k < 3; k += 1)
    kit.at(0.08, 0, 0, [(k / 3) * Math.PI * 2, 0, 0], () =>
      kit.box("plain", 0x24261f, 0, 0.75, 0, 0.03, 1.4, 0.2, { rough: 0.7 }),
    );
}

const container: Draw = (kit, tint) => {
  const [w, h, d] = [2.44, 2.6, 6.06];
  kit.box("corrugated", tint, 0, h / 2, 0, w - 0.09, h - 0.2, d - 0.12);
  for (const x of [-1, 1]) {
    for (const z of [-1, 1])
      kit.box(
        "metal",
        tint,
        x * (w / 2 - 0.08),
        h / 2,
        z * (d / 2 - 0.08),
        0.16,
        h,
        0.16,
        PAINT,
      );
    for (const y of [0.09, h - 0.07])
      kit.box(
        "metal",
        tint,
        x * (w / 2 - 0.06),
        y,
        0,
        0.12,
        0.17,
        d - 0.2,
        PAINT,
      );
  }
  for (const z of [-1, 1])
    for (const y of [0.09, h - 0.07])
      kit.box(
        "metal",
        tint,
        0,
        y,
        z * (d / 2 - 0.06),
        w - 0.2,
        0.17,
        0.12,
        PAINT,
      );
  for (const x of [-1, 1])
    for (const y of [0.07, h - 0.07])
      for (const z of [-1, 1])
        kit.box(
          "plain",
          0x2a2b27,
          x * (w / 2 - 0.085),
          y,
          z * (d / 2 - 0.085),
          0.178,
          0.12,
          0.178,
          STEEL,
        );
  kit.box(
    "metal",
    tint,
    0,
    h / 2,
    d / 2 - 0.05,
    w - 0.3,
    h - 0.32,
    0.05,
    PAINT,
  );
  kit.box("plain", DARK, 0, h / 2, d / 2 - 0.02, 0.02, h - 0.32, 0.015, RUBBER);
  for (const x of [-0.75, -0.3, 0.3, 0.75]) {
    kit.cylinder(
      "plain",
      0x8b8d86,
      x,
      h / 2,
      d / 2 + 0.005,
      0.017,
      0.017,
      h - 0.2,
      "y",
      8,
      STEEL,
    );
    for (const y of [0.35, 1.3, 2.2])
      kit.box("plain", 0x5a5c55, x, y, d / 2, 0.08, 0.07, 0.03, STEEL);
    kit.box(
      "plain",
      0x8b8d86,
      x + (x < 0 ? 0.1 : -0.1),
      1.05,
      d / 2 + 0.02,
      0.24,
      0.035,
      0.02,
      STEEL,
    );
  }
};

const crate: Draw = (kit) => {
  const s = 1.18;
  kit.box("wood", 0xc2ae90, 0, 0.6, 0, s - 0.06, s - 0.04, s - 0.06);
  const edge = 0xa8977c;
  const t = 0.1;
  for (const y of [0.06, 1.14])
    for (const k of [-1, 1]) {
      kit.box("wood", edge, 0, y, k * (s / 2 - 0.015), s, t, 0.04, {
        bevel: 0.006,
      });
      kit.box("wood", edge, k * (s / 2 - 0.015), y, 0, 0.04, t, s, {
        bevel: 0.006,
      });
    }
  for (const x of [-1, 1])
    for (const k of [-1, 1]) {
      kit.box(
        "wood",
        edge,
        x * (s / 2 - 0.05),
        0.6,
        k * (s / 2 - 0.013),
        t,
        s - 0.2,
        0.045,
        { bevel: 0.006 },
      );
      kit.box(
        "wood",
        edge,
        k * (s / 2 - 0.013),
        0.6,
        x * (s / 2 - 0.05),
        0.045,
        s - 0.2,
        t,
        { bevel: 0.006 },
      );
    }
  const long = Math.hypot(s - 0.2, s - 0.2);
  for (const k of [-1, 1]) {
    kit.at(0, 0.6, k * (s / 2 - 0.018), [0, 0, 0.785], () =>
      kit.box("wood", edge, 0, 0, 0, long, t, 0.03),
    );
    kit.at(k * (s / 2 - 0.018), 0.6, 0, [0.785, 0, 0], () =>
      kit.box("wood", edge, 0, 0, 0, 0.03, t, long),
    );
  }
};

const ammoCrate: Draw = (kit) => {
  const green = 0x5a6340;
  kit.box("wood", green, 0, 0.19, 0, 0.98, 0.32, 0.46, { bevel: 0.01 });
  kit.box("wood", green, 0, 0.385, 0, 1.0, 0.07, 0.48, { bevel: 0.01 });
  for (const x of [-0.36, 0.36]) {
    kit.box("wood", 0x4c5436, x, 0.21, 0, 0.07, 0.38, 0.5, { bevel: 0.008 });
    kit.box("plain", 0x3a3c36, x * 0.6, 0.35, 0.245, 0.05, 0.09, 0.02, STEEL);
  }
  for (const s of [-1, 1])
    kit.rod(
      "plain",
      0x8e825f,
      [
        [s * 0.5, 0.26, -0.1],
        [s * 0.54, 0.19, 0],
        [s * 0.5, 0.26, 0.1],
      ],
      0.012,
      6,
      RUBBER,
    );
  kit.box("plain", 0xc9c39c, 0, 0.23, 0.2335, 0.34, 0.05, 0.002, {
    rough: 0.9,
  });
  kit.box("plain", 0xc9c39c, -0.05, 0.15, 0.2335, 0.24, 0.03, 0.002, {
    rough: 0.9,
  });
};

const drum =
  (color: number): Draw =>
  (kit, tint) => {
    const c = color < 0 ? tint : color;
    kit.cylinder("metal", c, 0, 0.45, 0, 0.285, 0.285, 0.88, "y", 20, {
      rough: 0.5,
      metal: 0.2,
      open: true,
    });
    for (const y of [0.02, 0.3, 0.6, 0.88])
      kit.cylinder("metal", c, 0, y, 0, 0.297, 0.297, 0.03, "y", 20, {
        rough: 0.5,
        metal: 0.2,
      });
    kit.cylinder("metal", c, 0, 0.86, 0, 0.28, 0.28, 0.02, "y", 20, {
      rough: 0.5,
      metal: 0.2,
    });
    kit.cylinder(
      "plain",
      0x6f716a,
      0.15,
      0.885,
      0.06,
      0.035,
      0.035,
      0.03,
      "y",
      10,
      STEEL,
    );
    kit.cylinder(
      "plain",
      0x6f716a,
      -0.17,
      0.88,
      -0.04,
      0.02,
      0.02,
      0.02,
      "y",
      10,
      STEEL,
    );
  };

const fuelTank: Draw = (kit) => {
  const white = 0xb4b5a6;
  const c = (z: number, r: number) => ({ z, w: r, h: r, y: 1.72, square: 2 });
  kit.hull(
    "metal",
    white,
    [
      c(-3.15, 0.35),
      c(-3.08, 0.8),
      c(-2.85, 1.12),
      c(-2.6, 1.18),
      c(2.6, 1.18),
      c(2.85, 1.12),
      c(3.08, 0.8),
      c(3.15, 0.35),
    ],
    28,
    { rough: 0.5, metal: 0.2 },
  );
  for (const z of [-2.6, -0.9, 0.9, 2.6])
    kit.cylinder("metal", white, 0, 1.72, z, 1.195, 1.195, 0.07, "z", 28, {
      rough: 0.5,
      metal: 0.2,
    });
  for (const z of [-1.9, 1.9]) {
    kit.box("concrete", 0xbdbbae, 0, 0.3, z, 2.1, 0.7, 0.5, { bevel: 0.03 });
    kit.box("concrete", 0xbdbbae, 0, 0.8, z, 1.5, 0.4, 0.42);
  }
  for (const s of [-1, 1]) {
    kit.box("plain", 0xa02a1c, s * 1.186, 1.75, 0, 0.012, 0.22, 3.6, {
      rough: 0.6,
    });
    kit.rod(
      "plain",
      0x6d6f64,
      [
        [s * 0.3, 2.86, -1.7],
        [s * 0.3, 3.55, -1.7],
        [s * 0.3, 3.55, 1.7],
        [s * 0.3, 2.86, 1.7],
      ],
      0.02,
      6,
      STEEL,
    );
    kit.rod(
      "plain",
      0x6d6f64,
      [
        [s * 0.22, 0.3, 3.28],
        [s * 0.22, 3.3, 3.28],
      ],
      0.02,
      6,
      STEEL,
    );
  }
  for (let y = 0.5; y < 3.2; y += 0.3)
    kit.rod(
      "plain",
      0x6d6f64,
      [
        [-0.22, y, 3.28],
        [0.22, y, 3.28],
      ],
      0.012,
      5,
      STEEL,
    );
  kit.cylinder("metal", white, 0, 2.95, 0, 0.3, 0.3, 0.22, "y", 16, PAINT);
  kit.box("metal", 0x6d6f64, 0, 2.93, 0, 0.7, 0.03, 3.4, PAINT);
  kit.rod(
    "plain",
    0x7e2418,
    [
      [0, 0.6, -3.1],
      [0, 0.35, -3.35],
      [0, 0.35, -3.9],
    ],
    0.06,
    10,
    PAINT,
  );
  kit.cylinder(
    "plain",
    0x7e2418,
    0,
    0.62,
    -3.35,
    0.14,
    0.14,
    0.03,
    "y",
    14,
    PAINT,
  );
};

const generator: Draw = (kit) => {
  const c = 0x596046;
  kit.box("plain", DARK, 0, 0.1, 0, 1.5, 0.18, 3.05, {
    rough: 0.8,
    bevel: 0.02,
  });
  kit.box("metal", c, 0, 0.92, 0, 1.44, 1.42, 2.95, { ...PAINT, bevel: 0.05 });
  for (const s of [-1, 1]) {
    for (const z of [-0.85, 0.4]) {
      kit.box("metal", c, s * 0.728, 0.92, z, 0.03, 1.12, 1.1, PAINT);
      for (let k = 0; k < 9; k += 1)
        kit.at(s * 0.75, 0.62 + k * 0.07, z, [0, 0, s * 0.6], () =>
          kit.box("plain", DARK, 0, 0, 0, 0.05, 0.01, 0.8, PAINT),
        );
      kit.box(
        "plain",
        0x1c1d1a,
        s * 0.755,
        1.33,
        z + 0.4,
        0.03,
        0.1,
        0.05,
        STEEL,
      );
    }
  }
  for (let k = 0; k < 12; k += 1)
    kit.box("plain", DARK, 0, 0.45 + k * 0.08, 1.482, 1.1, 0.035, 0.03, PAINT);
  kit.box("plain", 0x2a2c27, 0.2, 1.15, -1.49, 0.7, 0.5, 0.05, PAINT);
  for (const x of [0, 0.16, 0.32])
    kit.cylinder("plain", 0xc9cabd, x, 1.28, -1.52, 0.05, 0.05, 0.02, "z", 12, {
      rough: 0.2,
    });
  kit.box("glow", 0x39d06a, 0.46, 1.05, -1.52, 0.03, 0.03, 0.01);
  kit.box("glow", 0xd04a2a, 0.38, 1.05, -1.52, 0.03, 0.03, 0.01);
  kit.rod(
    "plain",
    0x4d3d30,
    [
      [-0.4, 1.6, 0.8],
      [-0.4, 2.2, 0.8],
      [-0.4, 2.35, 0.55],
    ],
    0.06,
    10,
    { rough: 0.8, metal: 0.5 },
  );
};

const mattress = (kit: Kit, y: number) => {
  kit.box("sandbag", 0x7d7c66, 0, y + 0.06, 0, 0.88, 0.14, 1.9, {
    bevel: 0.04,
  });
  kit.box("sandbag", 0x4f5a42, 0, y + 0.085, 0.2, 0.91, 0.14, 1.42, {
    bevel: 0.045,
  });
  kit.box("sandbag", 0xc2c0b2, 0, y + 0.17, -0.74, 0.56, 0.11, 0.34, {
    bevel: 0.05,
  });
  kit.box("sandbag", 0xc2c0b2, 0, y + 0.155, -0.46, 0.91, 0.03, 0.14, {
    bevel: 0.012,
  });
};
const bedFrame = (kit: Kit, y: number) => {
  const steel = 0x4e5547;
  for (const s of [-1, 1])
    kit.box("plain", steel, s * 0.45, y, 0, 0.04, 0.06, 1.94, STEEL);
  for (const z of [-0.97, 0.97])
    kit.box("plain", steel, 0, y, z, 0.9, 0.06, 0.04, STEEL);
};
const bunk: Draw = (kit) => {
  const steel = 0x4e5547;
  for (const x of [-0.45, 0.45])
    for (const z of [-0.97, 0.97])
      kit.cylinder("plain", steel, x, 0.9, z, 0.022, 0.022, 1.8, "y", 8, STEEL);
  for (const y of [0.36, 1.36]) {
    bedFrame(kit, y);
    mattress(kit, y);
  }
  for (const z of [-0.97, 0.97])
    for (const y of [0.7, 1.72])
      kit.rod(
        "plain",
        steel,
        [
          [-0.45, y, z],
          [0.45, y, z],
        ],
        0.014,
        6,
        STEEL,
      );
  for (let y = 0.6; y < 1.4; y += 0.25)
    kit.rod(
      "plain",
      steel,
      [
        [0.47, y, 0.55],
        [0.47, y, 0.93],
      ],
      0.012,
      6,
      STEEL,
    );
  kit.rod(
    "plain",
    steel,
    [
      [0.47, 0.3, 0.55],
      [0.47, 1.5, 0.55],
    ],
    0.014,
    6,
    STEEL,
  );
};
const bed: Draw = (kit) => {
  const steel = 0x8b9085;
  for (const x of [-0.45, 0.45]) {
    kit.cylinder(
      "plain",
      steel,
      x,
      0.48,
      -0.97,
      0.02,
      0.02,
      0.96,
      "y",
      8,
      STEEL,
    );
    kit.cylinder(
      "plain",
      steel,
      x,
      0.34,
      0.97,
      0.02,
      0.02,
      0.68,
      "y",
      8,
      STEEL,
    );
  }
  bedFrame(kit, 0.36);
  mattress(kit, 0.36);
  for (const x of [-0.25, 0, 0.25])
    kit.rod(
      "plain",
      steel,
      [
        [x, 0.4, -0.97],
        [x, 0.92, -0.97],
      ],
      0.01,
      6,
      STEEL,
    );
  kit.rod(
    "plain",
    steel,
    [
      [-0.45, 0.94, -0.97],
      [0.45, 0.94, -0.97],
    ],
    0.02,
    6,
    STEEL,
  );
};

const locker: Draw = (kit) => {
  const c = 0x6d7a70;
  kit.box("metal", c, 0, 0.95, -0.01, 0.94, 1.88, 0.46, {
    ...PAINT,
    bevel: 0.01,
  });
  for (const x of [-0.235, 0.235]) {
    kit.box("metal", c, x, 0.97, 0.228, 0.45, 1.76, 0.02, {
      ...PAINT,
      bevel: 0.006,
    });
    for (let k = 0; k < 5; k += 1) {
      kit.box(
        "plain",
        0x20241f,
        x,
        1.62 + k * 0.035,
        0.239,
        0.22,
        0.012,
        0.004,
        PAINT,
      );
      kit.box(
        "plain",
        0x20241f,
        x,
        0.25 + k * 0.035,
        0.239,
        0.22,
        0.012,
        0.004,
        PAINT,
      );
    }
    kit.box("plain", 0x9a9c92, x + 0.16, 1.02, 0.25, 0.03, 0.12, 0.025, STEEL);
    kit.box("plain", 0xc5c2ae, x, 1.5, 0.24, 0.1, 0.05, 0.004, { rough: 0.8 });
  }
};

const desk: Draw = (kit) => {
  const top = 0xa58d6c;
  kit.box("wood", top, 0, 0.74, 0, 1.6, 0.045, 0.76, {
    bevel: 0.008,
    rough: 0.6,
  });
  for (const s of [-1, 1]) {
    kit.box("metal", 0x565e52, s * 0.56, 0.38, 0.0, 0.42, 0.66, 0.66, PAINT);
    for (let k = 0; k < 3; k += 1) {
      kit.box(
        "metal",
        0x606859,
        s * 0.56,
        0.18 + k * 0.21,
        -0.335,
        0.38,
        0.19,
        0.02,
        PAINT,
      );
      kit.box(
        "plain",
        0xa3a59b,
        s * 0.56,
        0.21 + k * 0.21,
        -0.352,
        0.12,
        0.018,
        0.02,
        STEEL,
      );
    }
  }
  kit.box("metal", 0x565e52, 0, 0.5, 0.31, 0.75, 0.42, 0.02, PAINT);
  monitor(kit, 0.28, 0.763, 0.12, Math.PI - 0.2);
  kit.at(0.2, 0.775, -0.18, [0, 0.05, 0], () => {
    kit.box("plain", 0x1b1c1d, 0, 0, 0, 0.42, 0.022, 0.15, {
      rough: 0.6,
      bevel: 0.005,
    });
    for (let k = 0; k < 4; k += 1)
      kit.box(
        "plain",
        0x303234,
        0,
        0.013,
        -0.05 + k * 0.032,
        0.39,
        0.006,
        0.022,
        { rough: 0.6 },
      );
  });
  papers(kit, -0.42, 0.763, -0.08, 0.3);
  papers(kit, -0.12, 0.763, 0.05, -0.2);
  // Phone, mug, and lamp
  kit.box("plain", 0x5b1712, -0.62, 0.79, 0.2, 0.2, 0.06, 0.18, {
    rough: 0.35,
    bevel: 0.015,
  });
  kit.rod(
    "plain",
    0x4b130f,
    [
      [-0.71, 0.85, 0.2],
      [-0.53, 0.85, 0.2],
    ],
    0.022,
    8,
    { rough: 0.35 },
  );
  kit.cylinder(
    "plain",
    0xb9b5a4,
    -0.25,
    0.81,
    -0.24,
    0.036,
    0.04,
    0.09,
    "y",
    12,
    { rough: 0.3 },
  );
  kit.rod(
    "plain",
    0x2d3a2f,
    [
      [-0.3, 0.77, 0.27],
      [-0.34, 1.05, 0.27],
      [-0.22, 1.2, 0.14],
    ],
    0.01,
    6,
    STEEL,
  );
  kit.at(-0.2, 1.18, 0.11, [0.4, 0, 0], () =>
    kit.cylinder("plain", 0x2d3a2f, 0, 0, 0, 0.09, 0.04, 0.12, "y", 14, PAINT),
  );
};

const monitorDesk: Draw = (kit) => {
  kit.box("metal", 0x5c6258, 0, 0.75, 0, 2.4, 0.05, 0.8, PAINT);
  for (const x of [-1.15, 0, 1.15])
    kit.box("metal", 0x4b5148, x, 0.37, 0, 0.05, 0.72, 0.72, PAINT);
  for (const x of [-0.75, 0, 0.75]) {
    monitor(kit, x, 0.775, -0.12, x * -0.2, 0x2f6a58);
    kit.box("plain", 0x1b1c1d, x, 0.785, 0.18, 0.42, 0.022, 0.15, {
      rough: 0.6,
    });
  }
  monitor(kit, -0.4, 1.2, -0.2, 0.05, 0x6a5a2c);
  monitor(kit, 0.4, 1.2, -0.2, -0.05, 0x2c506a);
  kit.box("metal", 0x3e443c, 0, 1.19, -0.24, 1.9, 0.03, 0.2, PAINT);
  papers(kit, 1.05, 0.777, 0.14, 0.4);
};

const consoleBank: Draw = (kit) => {
  const c = 0x59625c;
  const outline: Vec2[] = [
    [-0.42, 0],
    [0.32, 0],
    [0.32, 0.68],
    [0.44, 0.76],
    [0.05, 0.92],
    [-0.1, 1.5],
    [-0.42, 1.5],
  ];
  kit.extrude("metal", c, outline, -1.48, 1.48, { ...PAINT, bevel: 0.015 });
  for (let k = 0; k < 4; k += 1)
    kit.at(-1.1 + k * 0.73, 1.21, 0.0, [-0.25, 0, 0], () => {
      kit.box("plain", 0x101213, 0, 0, 0, 0.62, 0.46, 0.03, { rough: 0.4 });
      kit.box(
        "glow",
        [0x2f5a50, 0x35586c, 0x2f5a50, 0x5e5430][k],
        0,
        0,
        0.017,
        0.56,
        0.4,
        0.002,
      );
      // Camera pictures: floor, wall, and a figure of light
      kit.box("glow", 0x86b0a4, 0, -0.1, 0.019, 0.54, 0.09, 0.001);
      kit.box(
        "glow",
        0x9cc8bc,
        -0.12 + k * 0.09,
        0.03,
        0.019,
        0.13,
        0.12,
        0.001,
      );
      kit.box("glow", 0xd8efe6, -0.24, 0.17, 0.019, 0.07, 0.012, 0.001);
    });
  for (let k = 0; k < 40; k += 1) {
    const x = -1.35 + (k % 20) * 0.142;
    const row = Math.floor(k / 20);
    const lit = (k * 7) % 5 === 0;
    kit.at(x, 0.83 - row * 0.032, 0.25 + row * 0.085, [0.39, 0, 0], () =>
      kit.box(
        lit ? "glow" : "plain",
        lit ? [0x3fbf62, 0xc9a13a, 0xc74a34][k % 3] : 0x22262a,
        0,
        0.01,
        0,
        0.05,
        0.02,
        0.04,
        { rough: 0.5 },
      ),
    );
  }
};

const shelf: Draw = (kit) => {
  const steel = 0x5b6470;
  for (const x of [-1.18, 1.18])
    for (const z of [-0.27, 0.27])
      kit.box("plain", steel, x, 1.05, z, 0.045, 2.1, 0.045, STEEL);
  for (const y of [0.18, 0.8, 1.42, 2.04])
    kit.box("metal", 0x7c8590, 0, y, 0, 2.38, 0.035, 0.58, PAINT);
  const boxes: Array<[number, number, number, number, number, number]> = [
    [-0.8, 0.2, 0.55, 0.36, 0.42, 0xa88c64],
    [-0.1, 0.2, 0.6, 0.4, 0.45, 0x5a6340],
    [0.75, 0.2, 0.7, 0.3, 0.4, 0xa88c64],
    [-0.85, 0.82, 0.45, 0.3, 0.4, 0x6b6f68],
    [-0.3, 0.82, 0.4, 0.42, 0.42, 0xa88c64],
    [0.35, 0.82, 0.6, 0.26, 0.42, 0x5a6340],
    [0.9, 0.82, 0.3, 0.34, 0.36, 0x8d3b2a],
    [-0.7, 1.44, 0.7, 0.28, 0.42, 0x5a6340],
    [0.1, 1.44, 0.45, 0.36, 0.4, 0xa88c64],
    [0.75, 1.44, 0.5, 0.3, 0.44, 0x49505a],
  ];
  for (const [x, y, w, h, d, c] of boxes)
    kit.box(c === 0xa88c64 ? "sandbag" : "metal", c, x, y + h / 2, 0, w, h, d, {
      bevel: 0.01,
      rough: 0.8,
    });
};

const sofa: Draw = (kit) => {
  const c = 0x3d2e22;
  const s = { rough: 0.5, bevel: 0.05 };
  kit.box("plain", c, 0, 0.25, 0.02, 1.95, 0.24, 0.8, s);
  for (const x of [-0.42, 0.42])
    kit.box("plain", c, x, 0.42, 0.08, 0.82, 0.16, 0.66, s);
  kit.box("plain", c, 0, 0.55, -0.31, 1.95, 0.5, 0.2, s);
  for (const x of [-0.9, 0.9])
    kit.box("plain", c, x, 0.42, 0.02, 0.18, 0.42, 0.8, s);
  for (const x of [-0.85, 0.85])
    for (const z of [-0.3, 0.32])
      kit.cylinder("plain", 0x1a1410, x, 0.06, z, 0.02, 0.03, 0.13, "y", 8);
};

const table: Draw = (kit) => {
  kit.box("wood", 0xb09a7c, 0, 0.735, 0, 2, 0.05, 0.9, {
    bevel: 0.01,
    rough: 0.65,
  });
  for (const x of [-0.92, 0.92])
    for (const z of [-0.38, 0.38])
      kit.box("plain", 0x3d423a, x, 0.36, z, 0.045, 0.71, 0.045, STEEL);
  papers(kit, -0.5, 0.762, 0.1, 0.5);
  papers(kit, 0.3, 0.762, -0.15, -0.3);
  kit.cylinder("plain", 0xb9b5a4, 0.62, 0.8, 0.2, 0.036, 0.04, 0.09, "y", 12, {
    rough: 0.3,
  });
  kit.cylinder(
    "plain",
    0x52604c,
    -0.1,
    0.83,
    0.25,
    0.045,
    0.045,
    0.14,
    "y",
    12,
    { rough: 0.4, metal: 0.4 },
  );
};
const bench: Draw = (kit) => {
  kit.box("wood", 0xa8957a, 0, 0.44, 0, 1.8, 0.045, 0.34, { bevel: 0.008 });
  for (const x of [-0.75, 0.75]) {
    kit.box("plain", 0x3d423a, x, 0.21, -0.12, 0.04, 0.42, 0.04, STEEL);
    kit.box("plain", 0x3d423a, x, 0.21, 0.12, 0.04, 0.42, 0.04, STEEL);
    kit.box("plain", 0x3d423a, x, 0.4, 0, 0.04, 0.04, 0.3, STEEL);
  }
};

const cabinet: Draw = (kit) => {
  const c = 0x727b6b;
  kit.box("metal", c, 0, 0.67, -0.01, 0.9, 1.34, 0.46, {
    ...PAINT,
    bevel: 0.008,
  });
  for (let k = 0; k < 4; k += 1)
    for (const x of [-0.225, 0.225]) {
      kit.box("metal", c, x, 0.19 + k * 0.325, 0.226, 0.43, 0.3, 0.02, {
        ...PAINT,
        bevel: 0.006,
      });
      kit.box(
        "plain",
        0xa3a59b,
        x,
        0.24 + k * 0.325,
        0.245,
        0.12,
        0.022,
        0.025,
        STEEL,
      );
      kit.box("plain", 0xc5c2ae, x, 0.3 + k * 0.325, 0.238, 0.09, 0.03, 0.004, {
        rough: 0.8,
      });
    }
  kit.box("sandbag", 0x8d805d, -0.2, 1.42, 0, 0.32, 0.14, 0.3, { bevel: 0.01 });
};

const serverRack: Draw = (kit) => {
  kit.box("metal", 0x24282a, 0, 1.02, -0.01, 0.74, 2.04, 0.86, {
    ...PAINT,
    bevel: 0.008,
  });
  for (let k = 0; k < 14; k += 1) {
    const y = 0.2 + k * 0.128;
    kit.box(
      "plain",
      k % 4 === 3 ? 0x34393b : 0x17191a,
      0,
      y,
      0.425,
      0.62,
      0.11,
      0.02,
      { rough: 0.5, metal: 0.3 },
    );
    for (let n = 0; n < 5; n += 1)
      if ((k * 5 + n * 3) % 4 !== 0)
        kit.box(
          "glow",
          (k + n) % 5 === 0 ? 0xc99a34 : 0x35b05c,
          -0.26 + n * 0.035,
          y + 0.025,
          0.437,
          0.012,
          0.012,
          0.003,
        );
    for (let n = 0; n < 6; n += 1)
      kit.box(
        "plain",
        0x0b0c0c,
        0.06 + n * 0.035,
        y,
        0.437,
        0.018,
        0.06,
        0.004,
        { rough: 0.9 },
      );
  }
};

const safe: Draw = (kit) => {
  const c = 0x3f4a42;
  kit.box("metal", c, 0, 0.55, -0.02, 0.8, 1.08, 0.64, {
    ...PAINT,
    bevel: 0.02,
  });
  kit.box("metal", c, 0, 0.55, 0.31, 0.68, 0.94, 0.05, {
    ...PAINT,
    bevel: 0.018,
  });
  kit.cylinder(
    "plain",
    0xb3b1a2,
    -0.05,
    0.72,
    0.35,
    0.07,
    0.06,
    0.05,
    "z",
    20,
    STEEL,
  );
  kit.cylinder(
    "plain",
    0x8c8a7c,
    0.1,
    0.5,
    0.36,
    0.025,
    0.025,
    0.06,
    "z",
    12,
    STEEL,
  );
  for (let k = 0; k < 3; k += 1)
    kit.at(0.1, 0.5, 0.385, [0, 0, (k / 3) * Math.PI], () =>
      kit.box("plain", 0xb3b1a2, 0, 0, 0, 0.24, 0.018, 0.018, STEEL),
    );
  for (const y of [0.22, 0.88])
    kit.cylinder(
      "plain",
      0x6d7068,
      0.345,
      y,
      0.33,
      0.022,
      0.022,
      0.14,
      "y",
      10,
      STEEL,
    );
};

const sink: Draw = (kit) => {
  kit.box("plain", 0xaeb0a8, 0, 0.78, 0, 1.2, 0.14, 0.5, {
    rough: 0.25,
    metal: 0.7,
    bevel: 0.02,
  });
  kit.box("plain", 0x3b3e3b, 0, 0.852, 0.02, 1.02, 0.004, 0.34, {
    rough: 0.4,
    metal: 0.5,
  });
  for (const x of [-0.3, 0.3])
    kit.rod(
      "plain",
      0xc2c4bc,
      [
        [x, 0.85, -0.18],
        [x, 1.05, -0.18],
        [x, 1.05, -0.04],
        [x, 1.0, -0.03],
      ],
      0.012,
      8,
      STEEL,
    );
  for (const x of [-0.55, 0.55])
    kit.box("plain", 0x6b6e66, x, 0.36, 0, 0.04, 0.72, 0.4, STEEL);
  kit.box("plain", 0x7b8c90, 0, 1.55, -0.23, 0.9, 0.6, 0.02, {
    rough: 0.05,
    metal: 0.95,
  });
};

const lampPost: Draw = (kit) => {
  const c = 0x6b6f66;
  kit.box("concrete", 0xb9b7aa, 0, 0.1, 0, 0.5, 0.3, 0.5, { bevel: 0.03 });
  kit.cylinder("plain", c, 0, 3.4, 0, 0.09, 0.055, 6.6, "y", 10, STEEL);
  kit.rod(
    "plain",
    c,
    [
      [0, 6.6, 0],
      [0, 6.85, 0.35],
      [0, 6.75, 1.3],
    ],
    0.035,
    8,
    STEEL,
  );
  kit.box("plain", 0x4a4e46, 0, 6.68, 1.52, 0.26, 0.12, 0.6, {
    ...PAINT,
    bevel: 0.03,
  });
  kit.box("glow", 0xffd9a0, 0, 6.615, 1.52, 0.2, 0.012, 0.48);
  kit.box("plain", 0x3a3d37, 0.1, 1.1, 0, 0.06, 0.3, 0.14, PAINT);
};
const wallLamp: Draw = (kit) => {
  kit.box("plain", 0x3a3d37, 0, 0, 0.04, 0.14, 0.2, 0.08, PAINT);
  kit.at(0, 0.04, 0.16, [0.5, 0, 0], () => {
    kit.cylinder("plain", 0x3f453b, 0, 0, 0, 0.13, 0.05, 0.12, "y", 14, PAINT);
    kit.cylinder("glow", 0xffc98a, 0, -0.055, 0, 0.09, 0.09, 0.01, "y", 14);
  });
};
const ceilingLamp: Draw = (kit) => {
  kit.box("plain", 0xb7b8ad, 0, -0.05, 0, 1.24, 0.06, 0.2, {
    rough: 0.5,
    bevel: 0.012,
  });
  for (const z of [-0.045, 0.045])
    kit.cylinder("glow", 0xffecc9, 0, -0.1, z, 0.016, 0.016, 1.12, "x", 8);
  for (const x of [-0.58, 0.58])
    kit.box("plain", 0x8e9087, x, -0.095, 0, 0.04, 0.05, 0.14);
  for (const x of [-0.45, 0.45])
    kit.rod(
      "plain",
      0x55574f,
      [
        [x, 0, 0],
        [x, 0.14, 0],
      ],
      0.006,
      4,
      STEEL,
    );
};

const mapBoard: Draw = (kit) => {
  kit.box("wood", 0x7e6c55, 0, 1.55, 0.02, 1.9, 1.2, 0.03, { bevel: 0.006 });
  kit.box("plain", 0xb7b08e, 0, 1.55, 0.038, 1.78, 1.08, 0.005, {
    rough: 0.95,
  });
  const land = [0x8f9a6d, 0x9fa77a, 0x7f8d64];
  for (let k = 0; k < 16; k += 1)
    kit.at(
      -0.72 + ((k * 37) % 145) / 100,
      1.18 + ((k * 61) % 76) / 100,
      0.0415 + k * 0.0001,
      [0, 0, k],
      () =>
        kit.box(
          "plain",
          land[k % 3],
          0,
          0,
          0,
          0.2 + (k % 5) * 0.06,
          0.12 + (k % 3) * 0.05,
          0.0002,
          { rough: 0.95 },
        ),
    );
  kit.rod(
    "plain",
    0x4e7088,
    [
      [-0.85, 1.7, 0.044],
      [-0.4, 1.62, 0.044],
      [0, 1.72, 0.044],
      [0.45, 1.55, 0.044],
      [0.86, 1.64, 0.044],
    ],
    0.006,
    4,
  );
  kit.rod(
    "plain",
    0x9c2a1c,
    [
      [-0.5, 1.2, 0.045],
      [-0.1, 1.45, 0.045],
      [0.3, 1.4, 0.045],
      [0.6, 1.8, 0.045],
    ],
    0.004,
    4,
  );
  for (const [x, y] of [
    [-0.5, 1.2],
    [0.3, 1.4],
    [0.6, 1.8],
    [-0.2, 1.85],
  ])
    kit.cylinder("plain", 0xb3271a, x, y, 0.05, 0.014, 0.014, 0.02, "z", 8, {
      rough: 0.4,
    });
  papers(kit, 0, 0, 0);
};

const radioMast: Draw = (kit) => {
  const height = 28;
  const steps = 14;
  for (let k = 0; k < steps; k += 1) {
    const tint = k % 2 ? 0xb9b8ae : 0x9c3524;
    const y0 = (k * height) / steps;
    const y1 = y0 + height / steps;
    const r0 = 0.6 - (k / steps) * 0.36;
    const r1 = 0.6 - ((k + 1) / steps) * 0.36;
    const corner = (r: number, n: number): [number, number] =>
      [
        [r, r],
        [r, -r],
        [-r, -r],
        [-r, r],
      ][n % 4] as [number, number];
    for (let n = 0; n < 4; n += 1) {
      const [ax, az] = corner(r0, n);
      const [bx, bz] = corner(r1, n);
      const [cx, cz] = corner(r1, n + 1);
      kit.rod(
        "plain",
        tint,
        [
          [ax, y0, az],
          [bx, y1, bz],
        ],
        0.035,
        5,
        { rough: 0.6, metal: 0.3 },
      );
      kit.rod(
        "plain",
        tint,
        [
          [bx, y1, bz],
          [cx, y1, cz],
        ],
        0.018,
        4,
        { rough: 0.6, metal: 0.3 },
      );
      kit.rod(
        "plain",
        tint,
        [
          [ax, y0, az],
          [cx, y1, cz],
        ],
        0.016,
        4,
        { rough: 0.6, metal: 0.3 },
      );
    }
  }
  for (const [y, turn] of [
    [16, 0.4],
    [18.5, 2.2],
    [21, 4.1],
  ])
    kit.at(0, y, 0, [0, turn, 0], () =>
      kit.cylinder("plain", 0xc3c4bb, 0, 0, 0.6, 0.2, 0.55, 0.25, "z", 20, {
        rough: 0.5,
      }),
    );
  for (let k = 0; k < 4; k += 1)
    kit.at(0, 24 + k * 0.8, 0, [0, k * 1.57, 0], () =>
      kit.rod(
        "plain",
        0x8c8e86,
        [
          [0, 0, 0.2],
          [0, 0, 1.1],
        ],
        0.015,
        5,
        STEEL,
      ),
    );
  kit.rod(
    "plain",
    0x8c8e86,
    [
      [0, 28, 0],
      [0, 31, 0],
    ],
    0.025,
    6,
    STEEL,
  );
  kit.box("glow", 0xff3a24, 0, 28.15, 0.12, 0.16, 0.2, 0.16);
  kit.box("glow", 0xff3a24, 0, 14.1, 0.42, 0.14, 0.18, 0.14);
};

const satDish: Draw = (kit) => {
  kit.cylinder("plain", 0x60655c, 0, 0.5, 0, 0.09, 0.07, 1, "y", 10, STEEL);
  kit.box("concrete", 0xb5b3a6, 0, 0.08, 0, 0.9, 0.16, 0.9);
  kit.at(0, 1.15, 0.1, [-0.6, 0.6, 0], () => {
    const rings = [0, 0.3, 0.55, 0.75].map((r) => ({
      z: r * r * 0.45,
      w: Math.max(0.01, r),
      h: Math.max(0.01, r),
      y: 0,
    }));
    kit.hull("plain", 0xb9bbb1, rings, 24, { rough: 0.5 });
    kit.rod(
      "plain",
      0x55594f,
      [
        [0, -0.7, 0.24],
        [0, 0, 0.75],
        [0, 0.7, 0.24],
      ],
      0.015,
      5,
      STEEL,
    );
    kit.box("plain", 0x2a2c29, 0, 0, 0.75, 0.1, 0.1, 0.12);
  });
};

const sandbags: Draw = (kit) => {
  const rows = 5;
  for (let row = 0; row < rows; row += 1) {
    const count = row % 2 ? 4 : 5;
    const deep = row < 3 ? 2 : 1;
    for (let line = 0; line < deep; line += 1)
      for (let k = 0; k < count; k += 1) {
        const x = (k - (count - 1) / 2) * 0.53;
        const wobble = Math.sin(k * 12.9 + row * 78.2 + line * 37.7);
        const z = (deep === 2 ? (line - 0.5) * 0.35 : 0) + wobble * 0.015;
        const shade = [0x8b7f60, 0x7f7557, 0x958966, 0x77704f][
          Math.abs(Math.floor(wobble * 7)) % 4
        ];
        kit.at(
          x,
          0.1 + row * 0.2,
          z,
          [0, Math.PI / 2 + wobble * 0.09, wobble * 0.03],
          () => {
            kit.hull(
              "sandbag",
              shade,
              [
                { z: -0.27, w: 0.12, h: 0.045, y: 0.005, square: 2.2 },
                { z: -0.21, w: 0.165, h: 0.095, y: 0, square: 2.8 },
                { z: 0, w: 0.18, h: 0.112, y: 0, square: 2.9 },
                { z: 0.21, w: 0.165, h: 0.095, y: 0, square: 2.8 },
                { z: 0.27, w: 0.12, h: 0.045, y: 0.005, square: 2.2 },
              ].map((ring) => ring),
              10,
            );
          },
        );
      }
  }
};

const barrierBlock: Draw = (kit) => {
  const outline: Vec2[] = [
    [-0.29, 0],
    [0.29, 0],
    [0.29, 0.1],
    [0.12, 0.35],
    [0.08, 0.9],
    [-0.08, 0.9],
    [-0.12, 0.35],
    [-0.29, 0.1],
  ];
  kit.extrude("concrete", 0xd2d0c4, outline, -1.2, 1.2, { bevel: 0.015 });
  for (const x of [-0.6, 0.6])
    kit.rod(
      "plain",
      0x50524b,
      [
        [x - 0.09, 0.88, 0],
        [x - 0.07, 0.96, 0],
        [x + 0.07, 0.96, 0],
        [x + 0.09, 0.88, 0],
      ],
      0.012,
      6,
      STEEL,
    );
};

const hedgehog: Draw = (kit) => {
  const c = 0x5a4334;
  const beam = (turn: [number, number, number]) =>
    kit.at(0, 0.62, 0, turn, () => {
      kit.box("metal", c, 0, 0, 0, 0.02, 1.75, 0.16, PAINT);
      for (const s of [-1, 1])
        kit.box("metal", c, 0, 0, s * 0.08, 0.13, 1.75, 0.02, PAINT);
    });
  beam([0.95, 0, 0]);
  beam([-0.48, 1.05, 0.83]);
  beam([-0.48, -1.05, -0.83]);
};

const flagpole: Draw = (kit) => {
  kit.box("concrete", 0xc4c2b6, 0, 0.12, 0, 1.6, 0.24, 1.6, { bevel: 0.03 });
  kit.cylinder("plain", 0xb8bab2, 0, 4.6, 0, 0.065, 0.04, 9, "y", 10, STEEL);
  kit.cylinder("plain", 0xb9a04a, 0, 9.15, 0, 0.09, 0.02, 0.16, "y", 10, STEEL);
  // A flag that hangs in soft folds
  const columns = 14;
  for (const [low, high, tint] of [
    [7.1, 7.75, 0x2b3a33],
    [7.75, 8.4, 0x9f9d8f],
    [8.4, 9.0, 0x6d1f18],
  ])
    for (let k = 0; k < columns; k += 1) {
      const at = (i: number, y: number): [number, number, number] => {
        const u = i / columns;
        const sag = u * u * 0.55;
        return [
          Math.sin(u * 9 + y * 0.8) * 0.11 * (0.3 + u),
          y - sag,
          0.05 + u * 1.55,
        ];
      };
      const quad = [at(k, low), at(k + 1, low), at(k + 1, high), at(k, high)];
      kit.face("sandbag", tint, quad);
      kit.face("sandbag", tint, [...quad].reverse());
    }
};

const airUnit: Draw = (kit) => {
  kit.box("metal", 0xb3b4a8, 0, 0.4, 0, 0.98, 0.68, 0.42, {
    ...PAINT,
    bevel: 0.015,
  });
  kit.cylinder(
    "plain",
    0x191a19,
    0.12,
    0.4,
    0.212,
    0.27,
    0.27,
    0.01,
    "z",
    20,
    RUBBER,
  );
  for (let k = 0; k < 6; k += 1)
    kit.box(
      "plain",
      0x8d8f85,
      0.12,
      0.19 + k * 0.085,
      0.222,
      0.56,
      0.008,
      0.006,
      STEEL,
    );
  for (const x of [-0.4, 0.4])
    kit.box("plain", 0x3b3d37, x, 0.03, 0, 0.06, 0.06, 0.44);
};

const pipeRun: Draw = (kit) => {
  for (const [x, y, r, tint] of [
    [-0.12, 0.3, 0.09, 0x7a7f72],
    [0.12, 0.26, 0.06, 0x8c4a2e],
  ]) {
    kit.cylinder("metal", tint, x, y, 0, r, r, 6, "z", 12, PAINT);
    for (const z of [-2, 0, 2])
      kit.cylinder(
        "metal",
        tint,
        x,
        y,
        z,
        r * 1.35,
        r * 1.35,
        0.06,
        "z",
        12,
        PAINT,
      );
  }
  for (const z of [-2.4, 0.6, 2.4])
    kit.box("plain", 0x44483f, 0, 0.09, z, 0.45, 0.2, 0.08, STEEL);
};

const tireStack: Draw = (kit) => {
  for (let k = 0; k < 4; k += 1) {
    const x = Math.sin(k * 2.7) * 0.04;
    const z = Math.cos(k * 3.9) * 0.04;
    const y = 0.12 + k * 0.235;
    kit.cylinder("plain", 0x181817, x, y, z, 0.48, 0.48, 0.14, "y", 20, RUBBER);
    kit.cylinder(
      "plain",
      0x181817,
      x,
      y + 0.09,
      z,
      0.48,
      0.4,
      0.05,
      "y",
      20,
      RUBBER,
    );
    kit.cylinder(
      "plain",
      0x181817,
      x,
      y - 0.09,
      z,
      0.4,
      0.48,
      0.05,
      "y",
      20,
      RUBBER,
    );
  }
  kit.cylinder(
    "plain",
    0x050505,
    0,
    0.945,
    0,
    0.27,
    0.27,
    0.01,
    "y",
    18,
    RUBBER,
  );
};

const pallet: Draw = (kit) => {
  for (let k = 0; k < 6; k += 1)
    kit.box("wood", 0xb3a286, -0.5 + k * 0.2, 0.135, 0, 0.14, 0.022, 1);
  for (const z of [-0.44, 0, 0.44]) {
    kit.box("wood", 0x9d8d73, 0, 0.115, z, 1.2, 0.02, 0.1);
    kit.box("wood", 0x9d8d73, 0, 0.011, z, 1.2, 0.02, 0.1);
    for (const x of [-0.53, 0, 0.53])
      kit.box("wood", 0x9d8d73, x, 0.063, z, 0.13, 0.085, 0.1);
  }
};

const forklift: Draw = (kit) => {
  const y = 0xb5842a;
  const body: Vec2[] = [
    [-1.2, 0.3],
    [0.62, 0.24],
    [0.62, 0.72],
    [0.3, 0.78],
    [0.2, 1.02],
    [-1.05, 1.06],
    [-1.2, 0.9],
  ];
  kit.extrude("metal", y, body, -0.52, 0.52, { ...PAINT, bevel: 0.05 });
  kit.box("plain", 0x2a2b28, 0, 0.55, -1.12, 1.0, 0.6, 0.2, {
    ...PAINT,
    bevel: 0.06,
  });
  for (const s of [-1, 1] as const) {
    wheel(kit, s * 0.46, 0.38, 0.3, 0.2, s);
    wheel(kit, s * 0.44, -0.82, 0.24, 0.18, s);
    kit.rod(
      "plain",
      DARK,
      [
        [s * 0.45, 0.75, 0.42],
        [s * 0.42, 2.03, 0.18],
        [s * 0.42, 2.05, -0.85],
        [s * 0.46, 1.02, -0.98],
      ],
      0.03,
      8,
      PAINT,
    );
    kit.box("plain", 0x2f312d, s * 0.28, 1.1, 0.78, 0.09, 2.1, 0.12, STEEL);
    kit.box("plain", 0x4a4c47, s * 0.24, 0.08, 1.35, 0.12, 0.045, 1.1, STEEL);
  }
  for (let k = 0; k < 6; k += 1)
    kit.box("plain", DARK, 0, 2.06, -0.8 + k * 0.2, 0.84, 0.03, 0.03, PAINT);
  for (const h of [0.35, 0.75, 2.1])
    kit.box("plain", 0x2f312d, 0, h, 0.82, 0.62, 0.08, 0.05, STEEL);
  kit.box("plain", 0x181918, 0, 1.1, -0.42, 0.44, 0.1, 0.42, {
    rough: 0.8,
    bevel: 0.03,
  });
  kit.box("plain", 0x181918, 0, 1.36, -0.62, 0.44, 0.48, 0.08, {
    rough: 0.8,
    bevel: 0.03,
  });
  kit.rod(
    "plain",
    DARK,
    [
      [0, 0.9, 0.3],
      [0, 1.25, 0.1],
    ],
    0.02,
    6,
  );
  kit.at(0, 1.26, 0.09, [0.5, 0, 0], () =>
    kit.cylinder("plain", DARK, 0, 0, 0, 0.16, 0.16, 0.025, "y", 14, RUBBER),
  );
};

const signBoard: Draw = (kit) => {
  for (const x of [-0.6, 0.6])
    kit.cylinder(
      "plain",
      0x70736a,
      x,
      0.95,
      -0.03,
      0.03,
      0.03,
      1.9,
      "y",
      8,
      STEEL,
    );
  kit.box("metal", 0xbdbaa8, 0, 1.45, 0, 1.6, 0.8, 0.025, PAINT);
  kit.box("plain", 0x8e2116, 0, 1.45, 0.0135, 1.54, 0.74, 0.001, {
    rough: 0.6,
  });
  kit.box("plain", 0xd3d0be, 0, 1.45, 0.0145, 1.48, 0.68, 0.001, {
    rough: 0.6,
  });
};

const transformer: Draw = (kit) => {
  const c = 0x7d8373;
  kit.box("concrete", 0xb9b7aa, 0, 0.08, 0, 2, 0.16, 1.6);
  kit.box("metal", c, 0, 0.95, 0, 1.2, 1.5, 0.9, { ...PAINT, bevel: 0.03 });
  for (const s of [-1, 1])
    for (let k = 0; k < 9; k += 1)
      kit.box(
        "metal",
        c,
        s * 0.74,
        0.9,
        -0.4 + k * 0.1,
        0.24,
        1.2,
        0.03,
        PAINT,
      );
  for (const x of [-0.36, 0, 0.36]) {
    for (let k = 0; k < 4; k += 1)
      kit.cylinder(
        "plain",
        0x7a3a24,
        x,
        1.76 + k * 0.06,
        0,
        0.085,
        0.06,
        0.05,
        "y",
        12,
        { rough: 0.25 },
      );
    kit.cylinder("plain", 0xb0aea2, x, 2.03, 0, 0.02, 0.02, 0.1, "y", 8, STEEL);
  }
  kit.box("plain", 0xc99b1f, 0, 1.1, 0.462, 0.34, 0.34, 0.004, { rough: 0.6 });
  kit.at(0, 1.1, 0.466, [0, 0, 0.3], () =>
    kit.box("plain", DARK, 0, 0, 0, 0.05, 0.2, 0.003),
  );
};

const campfire: Draw = (kit) => {
  for (let k = 0; k < 9; k += 1) {
    const angle = (k / 9) * Math.PI * 2;
    kit.at(
      Math.sin(angle) * 0.42,
      0.06,
      Math.cos(angle) * 0.42,
      [k, k * 2, k],
      () =>
        kit.box("concrete", 0x8d8b83, 0, 0, 0, 0.18, 0.14, 0.15, {
          bevel: 0.045,
        }),
    );
  }
  for (let k = 0; k < 5; k += 1)
    kit.at(0, 0.1, 0, [1.35, (k / 5) * 6.28, 0], () =>
      kit.cylinder(
        "plain",
        0x17120d,
        0,
        0.1,
        0,
        0.04,
        0.03,
        0.55,
        "y",
        7,
        RUBBER,
      ),
    );
};

const toolCart: Draw = (kit) => {
  const c = 0x8c2a1e;
  kit.box("metal", c, 0, 0.56, 0, 0.84, 0.72, 0.46, { ...PAINT, bevel: 0.012 });
  for (let k = 0; k < 5; k += 1) {
    kit.box("metal", c, 0, 0.29 + k * 0.135, 0.232, 0.78, 0.12, 0.015, {
      ...PAINT,
      bevel: 0.004,
    });
    kit.box(
      "plain",
      0xb0b2aa,
      0,
      0.32 + k * 0.135,
      0.246,
      0.6,
      0.014,
      0.014,
      STEEL,
    );
  }
  kit.box("plain", 0x202120, 0, 0.93, 0, 0.86, 0.02, 0.48, RUBBER);
  for (const x of [-0.34, 0.34])
    for (const z of [-0.17, 0.17])
      kit.cylinder(
        "plain",
        0x141414,
        x,
        0.09,
        z,
        0.075,
        0.075,
        0.04,
        "x",
        12,
        RUBBER,
      );
  kit.rod(
    "plain",
    0xa9aba3,
    [
      [-0.25, 0.955, 0.1],
      [0.12, 0.955, 0.05],
    ],
    0.012,
    6,
    STEEL,
  );
  kit.rod(
    "plain",
    0xa9aba3,
    [
      [0, 0.955, -0.12],
      [0.3, 0.955, -0.05],
    ],
    0.009,
    6,
    STEEL,
  );
  kit.box("plain", 0x2b2d2a, 0.28, 1.0, 0.1, 0.14, 0.09, 0.1, {
    rough: 0.6,
    bevel: 0.01,
  });
};

const DRAW: Partial<Record<PropKind, Draw>> = {
  ...HEAVY_DRAW,
  truck,
  jeep,
  apc,
  container,
  crate,
  ammoCrate,
  fuelTank,
  generator,
  bunk,
  bed,
  locker,
  desk,
  monitorDesk,
  consoleBank,
  shelf,
  sofa,
  table,
  bench,
  cabinet,
  serverRack,
  safe,
  sink,
  lampPost,
  wallLamp,
  ceilingLamp,
  mapBoard,
  radioMast,
  satDish,
  sandbags,
  barrierBlock,
  hedgehog,
  flagpole,
  airUnit,
  pipeRun,
  tireStack,
  pallet,
  forklift,
  signBoard,
  transformer,
  campfire,
  toolCart,
  officeChair: chair,
  barrel: drum(-1),
  fuelBarrel: drum(0x8c2519),
  helicopter: (kit, tint) => drawHelicopterBody(kit, tint, true),
};

const TINTS: Partial<Record<PropKind, number>> = {
  ...HEAVY_TINTS,
  truck: OLIVE,
  jeep: 0x555b3f,
  apc: 0x495037,
  helicopter: 0x4a5140,
  container: 0x5a6158,
  barrel: 0x4f5c50,
};

/** Draws every fixed prop of a level. Kinds are drawn once and then copied. */
export function drawProps(
  level: LevelData,
  kit: Kit,
  owned: (owner: string, draw: () => void) => void,
) {
  const models = new Map<string, Kit>();
  const up = new Vector3(0, 1, 0);
  for (const prop of level.props) {
    const draw = DRAW[prop.kind];
    if (!draw) {
      console.error(`Iron Veil: no model for ${prop.kind}`);
      continue;
    }
    const tint = prop.color ?? TINTS[prop.kind] ?? 0xffffff;
    const key = `${prop.kind}-${tint}`;
    let model = models.get(key);
    if (!model) {
      model = new Kit();
      draw(model, tint, prop);
      models.set(key, model);
    }
    const ready = model;
    const place = new Matrix4().compose(
      new Vector3(prop.x, prop.y, prop.z),
      new Quaternion().setFromAxisAngle(up, prop.yaw),
      new Vector3(prop.scale, prop.scale, prop.scale),
    );
    if (prop.id) owned(prop.id, () => kit.add(ready, place));
    else kit.add(ready, place);
  }
  drawFences(level, kit, owned);
  drawLadders(level, kit);
}

function drawFences(
  level: LevelData,
  kit: Kit,
  owned: (owner: string, draw: () => void) => void,
) {
  const post = { rough: 0.6, metal: 0.4 };
  for (const fence of level.fences) {
    const draw = () => {
      const dx = fence.x1 - fence.x0;
      const dz = fence.z1 - fence.z0;
      const length = Math.hypot(dx, dz);
      const count = Math.max(1, Math.round(length / 2.6));
      const along: [number, number] = [dx / length, dz / length];
      const at = (d: number, y: number, out = 0): [number, number, number] => {
        const x = fence.x0 + along[0] * d;
        const z = fence.z0 + along[1] * d;
        return [
          x - along[1] * out,
          (fence.floor ?? level.terrain.height(x, z)) + y,
          z + along[0] * out,
        ];
      };
      for (let k = 0; k <= count; k += 1) {
        const d = (length * k) / count;
        kit.rod(
          "plain",
          0x767a72,
          [at(d, -0.4), at(d, fence.height + 0.02)],
          0.035,
          7,
          post,
        );
        if (fence.wire)
          kit.rod(
            "plain",
            0x767a72,
            [at(d, fence.height), at(d, fence.height + 0.42, 0.3)],
            0.022,
            5,
            post,
          );
        if (k === count) continue;
        const d2 = (length * (k + 1)) / count;
        kit.rod(
          "plain",
          0x6c7068,
          [at(d, fence.height - 0.02), at(d2, fence.height - 0.02)],
          0.02,
          5,
          post,
        );
        kit.rod("plain", 0x6c7068, [at(d, 0.12), at(d2, 0.12)], 0.014, 5, post);
        const panel = [
          at(d, 0.02),
          at(d2, 0.02),
          at(d2, fence.height),
          at(d, fence.height),
        ];
        meshPanel(kit, panel, d2 - d, fence.height, d);
        if (fence.wire)
          for (const n of [0.33, 0.66, 1]) {
            const steps = 5;
            const wire = Array.from(
              { length: steps + 1 },
              (_, i): [number, number, number] =>
                at(
                  d + ((d2 - d) * i) / steps,
                  fence.height +
                    0.42 * n -
                    Math.sin((i / steps) * Math.PI) * 0.035,
                  0.3 * n,
                ),
            );
            kit.rod("plain", 0x5a5e57, wire, 0.0055, 3, post);
            for (let i = 0; i < 9; i += 1) {
              const [x, y, z] = at(
                d + ((d2 - d) * (i + 0.5)) / 9,
                fence.height + 0.42 * n - 0.015,
                0.3 * n,
              );
              kit.rod(
                "plain",
                0x5a5e57,
                [
                  [x - 0.02, y - 0.02, z - 0.015],
                  [x + 0.02, y + 0.02, z + 0.015],
                ],
                0.004,
                3,
                post,
              );
              kit.rod(
                "plain",
                0x5a5e57,
                [
                  [x + 0.02, y - 0.02, z],
                  [x - 0.02, y + 0.02, z],
                ],
                0.004,
                3,
                post,
              );
            }
          }
      }
    };
    if (fence.id) owned(fence.id, draw);
    else draw();
  }
}

/** Chain link is a picture with holes. Texture coordinates count the wires. */
function meshPanel(
  kit: Kit,
  points: Array<[number, number, number]>,
  width: number,
  height: number,
  offset: number,
) {
  for (const list of [points, [...points].reverse()]) {
    kit.face("mesh", 0xffffff, list);
    const uv = kit.buckets.get("mesh")?.uv as number[];
    const order = list === points ? [0, 1, 2, 3] : [3, 2, 1, 0];
    const corner = [
      [0, 0],
      [width, 0],
      [width, height],
      [0, height],
    ];
    order.forEach((k, i) => {
      uv[uv.length - 8 + i * 2] = (corner[k][0] + offset) / 0.5;
      uv[uv.length - 7 + i * 2] = corner[k][1] / 0.5;
    });
  }
}

function drawLadders(level: LevelData, kit: Kit) {
  const steel = { rough: 0.5, metal: 0.5 };
  for (const ladder of level.ladders)
    kit.at(ladder.x, 0, ladder.z, [0, ladder.yaw, 0], () => {
      const top = ladder.y1 + 1;
      for (const s of [-1, 1]) {
        kit.rod(
          "plain",
          0x83867c,
          [
            [s * 0.24, ladder.y0, 0.12],
            [s * 0.24, top, 0.12],
            [s * 0.24, top, 0.45],
          ],
          0.022,
          7,
          steel,
        );
        for (let y = ladder.y0 + 0.8; y < ladder.y1; y += 2)
          kit.rod(
            "plain",
            0x83867c,
            [
              [s * 0.24, y, 0.12],
              [s * 0.24, y, 0.3],
            ],
            0.015,
            5,
            steel,
          );
      }
      for (let y = ladder.y0 + 0.3; y < ladder.y1 + 0.1; y += 0.3)
        kit.rod(
          "plain",
          0x83867c,
          [
            [-0.24, y, 0.12],
            [0.24, y, 0.12],
          ],
          0.013,
          6,
          steel,
        );
    });
}

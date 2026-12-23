import type { PropKind } from "../level";
import type { Kit } from "./kit";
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

const ring = (z: number, w: number, h: number, y: number, square = 2) => ({
  z,
  w,
  h,
  y,
  square,
});

/** Parabolic search radar on a turning head. */
const radarDish: Draw = (kit) => {
  const steel = 0x8b9086;
  kit.cylinder("concrete", 0xb9b7aa, 0, 0.2, 0, 1.9, 1.8, 0.4, "y", 24, {});
  kit.cylinder("metal", steel, 0, 1.3, 0, 1.15, 0.9, 1.9, "y", 24, PAINT);
  kit.cylinder("plain", 0x5b5f58, 0, 2.32, 0, 1.05, 1.05, 0.16, "y", 24, STEEL);
  kit.box("metal", steel, 0, 2.75, 0, 1.6, 0.8, 1.5, { ...PAINT, bevel: 0.06 });
  for (const s of [-1, 1])
    kit.at(s * 1.0, 3.6, 0, [0, 0, 0], () =>
      kit.box("metal", steel, 0, 0, 0, 0.22, 2.2, 0.8, {
        ...PAINT,
        bevel: 0.04,
      }),
    );
  // The bowl is made of rings of flat panels, with ribs behind it.
  kit.at(0, 4.3, 0.35, [-0.32, 0, 0], () => {
    const rings = 5;
    const sides = 28;
    const radius = 3.6;
    const point = (
      r: number,
      k: number,
      back: number,
    ): [number, number, number] => {
      const angle = (k / sides) * Math.PI * 2;
      const at = (r / rings) * radius;
      return [
        Math.sin(angle) * at,
        Math.cos(angle) * at,
        (at * at) / 9.5 - back,
      ];
    };
    for (let r = 0; r < rings; r += 1)
      for (let k = 0; k < sides; k += 1) {
        const front: Array<[number, number, number]> = [
          point(r, k + 1, 0),
          point(r, k, 0),
          point(r + 1, k, 0),
          point(r + 1, k + 1, 0),
        ];
        const behind: Array<[number, number, number]> = [
          point(r, k, 0.06),
          point(r, k + 1, 0.06),
          point(r + 1, k + 1, 0.06),
          point(r + 1, k, 0.06),
        ];
        const shade = (k + r) % 2 ? 0xd6d8d2 : 0xcbcec6;
        kit.face("metal", shade, r ? front : front.slice(1), PAINT);
        kit.face(
          "metal",
          0x9a9e94,
          r ? behind : [behind[0], behind[2], behind[3]],
          PAINT,
        );
      }
    for (let k = 0; k < 14; k += 1) {
      const from = point(1, k * 2, 0.12);
      const mid = point(3, k * 2, 0.32);
      const to = point(5, k * 2, 0.1);
      kit.rod("plain", 0x7e8279, [from, mid, to], 0.045, 5, STEEL);
    }
    for (let k = 0; k < sides; k += 1)
      kit.rod(
        "plain",
        0x7e8279,
        [point(5, k, 0.03), point(5, k + 1, 0.03)],
        0.05,
        5,
        STEEL,
      );
    for (let k = 0; k < 3; k += 1)
      kit.rod(
        "plain",
        0x5b5f58,
        [point(4, k * 9.33 + 2, 0), [0, 0, 2.9]],
        0.045,
        6,
        STEEL,
      );
    kit.cylinder(
      "plain",
      0xb43a2a,
      0,
      0,
      2.95,
      0.16,
      0.26,
      0.5,
      "z",
      14,
      PAINT,
    );
    kit.box("metal", steel, 0, 0, -0.5, 1.7, 1.5, 0.8, {
      ...PAINT,
      bevel: 0.08,
    });
  });
};

/** Ridge tent of heavy cloth, open at the front. Walk-in size 4 x 5.2. */
const tent: Draw = (kit) => {
  const cloth = 0x7a7a5a;
  const dark = 0x4b4c38;
  const w = 2.1;
  const d = 2.6;
  const eave = 1.75;
  const ridge = 2.75;
  for (const s of [-1, 1]) {
    // Roof and wall, seen from outside and inside.
    const roof: Array<[number, number, number]> = [
      [0, ridge, -d - 0.1],
      [0, ridge, d + 0.1],
      [s * (w + 0.15), eave - 0.08, d + 0.1],
      [s * (w + 0.15), eave - 0.08, -d - 0.1],
    ];
    const wall: Array<[number, number, number]> = [
      [s * w, eave, -d],
      [s * w, eave, d],
      [s * w, 0, d],
      [s * w, 0, -d],
    ];
    for (const [points, tint] of [
      [roof, cloth],
      [wall, 0x6e6e50],
    ] as const) {
      kit.face("sandbag", tint, s > 0 ? [...points] : [...points].reverse());
      kit.face("sandbag", dark, s > 0 ? [...points].reverse() : [...points]);
    }
    for (const z of [-d, 0, d]) {
      kit.rod(
        "plain",
        0x6b5a3e,
        [
          [s * w, 0, z],
          [s * w, eave, z],
          [0, ridge - 0.03, z],
        ],
        0.03,
        6,
        { rough: 0.8 },
      );
      kit.rod(
        "plain",
        0xb8b190,
        [
          [s * (w + 0.12), eave - 0.05, z],
          [s * (w + 1), 0.02, z],
        ],
        0.008,
        4,
        { rough: 0.9 },
      );
    }
    // Front flaps, tied back
    kit.face(
      "sandbag",
      cloth,
      (s > 0
        ? [
            [s * w, 0, d],
            [s * w, eave, d],
            [s * 0.25, ridge - 0.12, d],
            [s * 1.35, 0.9, d + 0.05],
            [s * 1.3, 0, d + 0.05],
          ]
        : [
            [s * 1.3, 0, d + 0.05],
            [s * 1.35, 0.9, d + 0.05],
            [s * 0.25, ridge - 0.12, d],
            [s * w, eave, d],
            [s * w, 0, d],
          ]) as Array<[number, number, number]>,
    );
  }
  const back: Array<[number, number, number]> = [
    [-w, 0, -d],
    [-w, eave, -d],
    [0, ridge, -d],
    [w, eave, -d],
    [w, 0, -d],
  ];
  kit.face("sandbag", 0x6e6e50, back);
  kit.face("sandbag", dark, [...back].reverse());
  kit.box("sandbag", 0x5b573f, 0, 0.015, 0, w * 2, 0.03, d * 2);
};

function rocket(kit: Kit, length: number, radius: number, tint: number) {
  const half = length / 2;
  kit.hull(
    "metal",
    tint,
    [
      ring(half, 0.03, 0.03, 0),
      ring(half - 0.35, radius * 0.45, radius * 0.45, 0),
      ring(half - 0.9, radius * 0.8, radius * 0.8, 0),
      ring(half - 1.5, radius, radius, 0),
      ring(-half + 0.5, radius, radius, 0),
      ring(-half, radius * 0.86, radius * 0.86, 0),
    ],
    22,
    { rough: 0.45, metal: 0.15 },
  );
  for (const z of [half - 1.6, half - 2.3, 0, -half + 1.6])
    kit.cylinder(
      "plain",
      z === half - 1.6 ? 0xa8301f : 0x3a3d38,
      0,
      0,
      z,
      radius * 1.006,
      radius * 1.006,
      z === half - 1.6 ? 0.16 : 0.05,
      "z",
      24,
      PAINT,
    );
  kit.cylinder(
    "plain",
    0x1b1a18,
    0,
    0,
    -half - 0.12,
    radius * 0.72,
    radius * 0.5,
    0.3,
    "z",
    18,
    { rough: 0.6, metal: 0.6 },
  );
  for (let k = 0; k < 4; k += 1)
    kit.at(0, 0, -half + 0.6, [0, 0, (k / 4) * Math.PI * 2 + 0.785], () =>
      kit.extrude(
        "metal",
        tint,
        [
          [-0.6, radius * 0.9],
          [-0.6, radius * 2.1],
          [-0.15, radius * 2.1],
          [0.65, radius * 0.9],
        ],
        -0.02,
        0.02,
        PAINT,
      ),
    );
}

/** A missile on its workshop cradle. */
const missile: Draw = (kit) => {
  kit.at(0, 1.05, 0, [0, 0, 0], () => rocket(kit, 8.2, 0.42, 0xb9bcb0));
  for (const z of [-2.4, 0, 2.2]) {
    kit.box("metal", 0xb88a1c, 0, 0.5, z, 1.1, 0.12, 0.3, PAINT);
    for (const s of [-1, 1]) {
      kit.at(s * 0.4, 0.58, z, [0, 0, s * -0.6], () =>
        kit.box("plain", 0x26231f, 0, 0.06, 0, 0.12, 0.3, 0.28, RUBBER),
      );
      kit.box("metal", 0xb88a1c, s * 0.45, 0.27, z, 0.1, 0.5, 0.12, PAINT);
      kit.cylinder(
        "plain",
        0x161615,
        s * 0.45,
        0.1,
        z,
        0.1,
        0.1,
        0.08,
        "x",
        12,
        RUBBER,
      );
    }
  }
  for (const s of [-1, 1])
    kit.box("metal", 0xb88a1c, s * 0.45, 0.42, 0, 0.09, 0.1, 5.4, PAINT);
};

/** Missile standing on its launch table, with a service arm behind it. */
const missileUp: Draw = (kit) => {
  kit.box("metal", 0x59614f, 0, 0.35, 0, 2.2, 0.5, 2.2, {
    ...PAINT,
    bevel: 0.05,
  });
  kit.cylinder("plain", 0x2b2d2a, 0, 0.75, 0, 0.62, 0.8, 0.4, "y", 20, STEEL);
  for (const s of [-1, 1])
    for (const t of [-1, 1])
      kit.box(
        "metal",
        0x3c4238,
        s * 0.95,
        0.12,
        t * 0.95,
        0.5,
        0.24,
        0.5,
        PAINT,
      );
  kit.at(0, 5.15, 0, [-Math.PI / 2, 0, 0], () =>
    rocket(kit, 8.4, 0.44, 0xc9cbbf),
  );
  // Service arm: a lattice mast with two clamps
  for (const s of [-1, 1]) {
    kit.box("metal", 0x8c3a26, s * 0.3, 3.9, -1, 0.09, 6.9, 0.09, PAINT);
    kit.box("metal", 0x8c3a26, s * 0.3, 3.9, -1.5, 0.09, 6.9, 0.09, PAINT);
  }
  for (let k = 0; k < 9; k += 1) {
    const y = 0.8 + k * 0.78;
    kit.box("metal", 0x8c3a26, 0, y, -1.25, 0.66, 0.05, 0.56, PAINT);
    kit.at(0, y + 0.39, -1, [0, 0, k % 2 ? 0.92 : -0.92], () =>
      kit.box("metal", 0x8c3a26, 0, 0, 0, 0.05, 0.96, 0.05, PAINT),
    );
  }
  for (const y of [3, 6.2]) {
    kit.box("metal", 0x4a4f45, 0, y, -0.76, 0.3, 0.16, 0.6, PAINT);
    kit.cylinder("metal", 0x4a4f45, 0, y, 0, 0.5, 0.5, 0.14, "y", 20, PAINT);
  }
  for (const s of [-1, 1])
    kit.cylinder(
      "plain",
      0x161615,
      s * 0.42,
      3,
      -1.25,
      0.035,
      0.035,
      5,
      "y",
      6,
      RUBBER,
    );
};

/** Eight-wheeled launcher with the missile laid along its back. */
const missileLauncher: Draw = (kit, tint) => {
  kit.box("metal", tint, 0, 0.95, -0.3, 2.3, 0.36, 9.6, {
    ...PAINT,
    bevel: 0.05,
  });
  for (const s of [-1, 1])
    for (const z of [3.4, 1.9, -2.3, -3.8])
      wheel(kit, s * 1.12, z, 0.62, 0.46, s as 1 | -1);
  // Split cab with a gap for the nose
  kit.hull(
    "metal",
    tint,
    [
      ring(5.15, 1.24, 0.42, 1.3, 7),
      ring(4.95, 1.34, 0.68, 1.5, 8),
      ring(4.35, 1.36, 0.92, 1.78, 8),
      ring(3.2, 1.36, 0.92, 1.78, 8),
    ],
    24,
    { rough: 0.6, metal: 0.1 },
  );
  for (const s of [-1, 1]) {
    kit.at(s * 0.68, 2.12, 4.64, [-0.66, 0, 0], () =>
      kit.box("plain", 0x0a0f12, 0, 0, 0, 0.98, 0.6, 0.05, GLASS),
    );
    kit.box("plain", 0x0a0f12, s * 1.36, 2.2, 3.85, 0.02, 0.46, 0.7, GLASS);
    kit.cylinder(
      "plain",
      0xd8d4c0,
      s * 0.98,
      1.25,
      5.16,
      0.13,
      0.13,
      0.05,
      "z",
      16,
      GLASS,
    );
    kit.box("metal", tint, s * 1.05, 1.32, -1.4, 0.36, 0.44, 5.6, {
      ...PAINT,
      bevel: 0.03,
    });
    for (let k = 0; k < 5; k += 1)
      kit.box(
        "plain",
        0x33372b,
        s * 1.24,
        1.32,
        0.9 - k * 1.1,
        0.02,
        0.34,
        0.9,
        {
          ...PAINT,
          bevel: 0.005,
        },
      );
    // Stabilisers
    for (const z of [0.6, -5])
      kit.cylinder(
        "plain",
        0x6d7167,
        s * 1.05,
        0.6,
        z,
        0.09,
        0.09,
        1.1,
        "y",
        10,
        STEEL,
      );
  }
  kit.at(0, 2.26, -0.6, [-0.035, 0, 0], () => {
    kit.box("metal", 0x4b5038, 0, -0.52, -0.4, 0.8, 0.22, 7.6, PAINT);
    for (const z of [-3.6, -1.2, 1.2])
      kit.box("metal", 0x4b5038, 0, -0.3, z, 1.15, 0.36, 0.24, PAINT);
    rocket(kit, 8.9, 0.5, 0x8f957f);
  });
};

/** Twin-tailed fighter with its canopy closed. */
const jetFighter: Draw = (kit, tint) => {
  const under = 0x9ba6ad;
  kit.hull(
    "metal",
    tint,
    [
      ring(7.6, 0.02, 0.02, 1.75),
      ring(7.0, 0.2, 0.18, 1.78),
      ring(6.0, 0.44, 0.42, 1.86),
      ring(4.6, 0.62, 0.62, 1.98),
      ring(3.0, 0.8, 0.72, 2.0, 2.4),
      ring(1.4, 1.3, 0.66, 1.92, 3.4),
      ring(-1.5, 1.5, 0.6, 1.9, 3.8),
      ring(-4.6, 1.35, 0.55, 1.92, 3.4),
      ring(-6.2, 1.1, 0.42, 1.95, 3),
    ],
    26,
    { rough: 0.5, metal: 0.15 },
  );
  // Canopy
  kit.hull(
    "plain",
    0x0b1216,
    [
      ring(4.9, 0.05, 0.05, 2.42),
      ring(4.3, 0.34, 0.36, 2.52),
      ring(3.4, 0.42, 0.5, 2.62),
      ring(2.3, 0.36, 0.38, 2.66),
      ring(1.5, 0.12, 0.1, 2.6),
    ],
    18,
    GLASS,
  );
  for (const z of [4.2, 2.6])
    kit.cylinder("metal", tint, 0, 2.58, z, 0.44, 0.44, 0.07, "z", 20, PAINT);
  for (const s of [-1, 1]) {
    // Wing, tail plane, and fin as thin slabs
    const slab = (
      points: Array<[number, number]>,
      y: number,
      drop: number,
      thick: number,
    ) => {
      const top = points.map(([x, z]): [number, number, number] => [
        s * x,
        y - x * drop + thick,
        z,
      ]);
      const low = points.map(([x, z]): [number, number, number] => [
        s * x,
        y - x * drop - thick,
        z,
      ]);
      kit.face("metal", tint, s > 0 ? top : [...top].reverse(), PAINT);
      kit.face("metal", under, s > 0 ? [...low].reverse() : low, PAINT);
      points.forEach((_, k) => {
        const n = (k + 1) % points.length;
        const side: Array<[number, number, number]> = [
          low[k],
          low[n],
          top[n],
          top[k],
        ];
        kit.face("metal", tint, s > 0 ? side.reverse() : side, PAINT);
      });
    };
    slab(
      [
        [1.1, 2.6],
        [4.9, -1.9],
        [4.9, -3.0],
        [1.1, -3.6],
      ],
      1.95,
      0.01,
      0.06,
    );
    slab(
      [
        [1.0, -4.7],
        [2.9, -6.4],
        [2.9, -7.2],
        [1.0, -6.7],
      ],
      1.9,
      0.02,
      0.04,
    );
    kit.at(s * 0.95, 2.35, 0, [0, 0, s * -0.16], () =>
      kit.extrude(
        "metal",
        tint,
        [
          [-3.6, 0],
          [-5.4, 2.15],
          [-6.3, 2.15],
          [-6.1, 0],
        ],
        -0.05,
        0.05,
        PAINT,
      ),
    );
    kit.box("plain", 0xa5291c, s * 1.29, 4.1, -5.75, 0.13, 0.32, 0.5, PAINT);
    // Air intake
    kit.box("metal", tint, s * 0.98, 1.72, 2.1, 0.66, 0.86, 1.6, {
      ...PAINT,
      bevel: 0.06,
    });
    kit.box("plain", 0x060707, s * 0.98, 1.72, 2.91, 0.52, 0.7, 0.02, RUBBER);
    // Exhaust
    kit.cylinder(
      "plain",
      0x3b3631,
      s * 0.52,
      1.95,
      -6.7,
      0.42,
      0.5,
      1.1,
      "z",
      20,
      { rough: 0.4, metal: 0.8 },
    );
    kit.cylinder(
      "plain",
      0x050505,
      s * 0.52,
      1.95,
      -7.26,
      0.34,
      0.34,
      0.02,
      "z",
      20,
      RUBBER,
    );
    // Missiles under the wing
    for (const x of [2.5, 3.8]) {
      kit.box("metal", under, s * x, 1.76, -1.4, 0.08, 0.22, 1.1, PAINT);
      kit.at(s * x, 1.55, -1.1, [0, 0, 0.785], () => {
        kit.cylinder("plain", 0xc9ccc6, 0, 0, 0, 0.08, 0.08, 3, "z", 10, PAINT);
        for (const z of [-1.35, 0.6]) {
          kit.box("plain", 0x8c9088, 0, 0, z, 0.5, 0.015, 0.22, PAINT);
          kit.box("plain", 0x8c9088, 0, 0, z, 0.015, 0.5, 0.22, PAINT);
        }
      });
    }
    // Main wheels
    kit.rod(
      "plain",
      0xc6c9c2,
      [
        [s * 1.0, 1.6, -1.9],
        [s * 1.35, 0.4, -2.1],
      ],
      0.06,
      8,
      STEEL,
    );
    kit.cylinder(
      "plain",
      0x161615,
      s * 1.42,
      0.38,
      -2.1,
      0.38,
      0.38,
      0.24,
      "x",
      18,
      RUBBER,
    );
  }
  kit.rod(
    "plain",
    0xc6c9c2,
    [
      [0, 1.6, 4.4],
      [0, 0.3, 4.6],
    ],
    0.05,
    8,
    STEEL,
  );
  kit.cylinder(
    "plain",
    0x161615,
    0,
    0.28,
    4.6,
    0.28,
    0.28,
    0.2,
    "x",
    16,
    RUBBER,
  );
  kit.rod(
    "plain",
    0x8b8f88,
    [
      [0, 1.75, 7.55],
      [0, 1.75, 8.3],
    ],
    0.02,
    6,
    STEEL,
  );
};

const waterTower: Draw = (kit) => {
  const steel = 0x74796d;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      kit.box("concrete", 0xb9b7aa, sx * 1.5, 0.15, sz * 1.5, 0.6, 0.5, 0.6);
      kit.rod(
        "metal",
        steel,
        [
          [sx * 1.5, 0, sz * 1.5],
          [sx * 1.15, 6.6, sz * 1.15],
        ],
        0.1,
        8,
        PAINT,
      );
    }
  for (const y of [2.2, 4.4])
    for (let k = 0; k < 4; k += 1)
      kit.at(0, 0, 0, [0, (k * Math.PI) / 2, 0], () => {
        const r = 1.5 - (y / 6.6) * 0.35;
        kit.rod(
          "metal",
          steel,
          [
            [-r, y, r],
            [r, y, r],
          ],
          0.05,
          6,
          PAINT,
        );
        kit.rod(
          "plain",
          steel,
          [
            [-r, y, r],
            [r, y - 2.1, r + 0.1],
          ],
          0.025,
          5,
          STEEL,
        );
      });
  kit.cylinder("metal", steel, 0, 6.65, 0, 1.75, 1.75, 0.14, "y", 24, PAINT);
  kit.cylinder(
    "corrugated",
    0x8e938a,
    0,
    7.95,
    0,
    1.6,
    1.6,
    2.5,
    "y",
    28,
    PAINT,
  );
  kit.cylinder("metal", 0x6b6f66, 0, 9.5, 0, 1.7, 0.1, 0.65, "y", 28, PAINT);
  kit.cylinder("plain", 0x5b5f58, 0, 3.4, 0, 0.12, 0.12, 6.6, "y", 10, STEEL);
};

/** Front of a cell, 3 m wide. The door is part of the grating. */
const cellBars: Draw = (kit) => {
  const steel = 0x3f4541;
  for (const y of [0.05, 0.95, 1.9, 2.75])
    kit.box("plain", steel, 0, y, 0, 3, 0.07, 0.05, STEEL);
  for (let k = 0; k <= 22; k += 1)
    kit.cylinder(
      "plain",
      steel,
      -1.48 + k * 0.1345,
      1.4,
      0,
      0.014,
      0.014,
      2.75,
      "y",
      6,
      STEEL,
    );
};

const tableLab: Draw = (kit) => {
  kit.box("metal", 0xd4d8d6, 0, 0.88, 0, 2.2, 0.05, 0.9, {
    ...PAINT,
    bevel: 0.01,
  });
  for (const s of [-1, 1]) {
    kit.box("metal", 0x9fa6a5, s * 0.72, 0.45, 0, 0.66, 0.8, 0.78, {
      ...PAINT,
      bevel: 0.01,
    });
    for (let k = 0; k < 3; k += 1)
      kit.box(
        "plain",
        0x5f6664,
        s * 0.72,
        0.24 + k * 0.24,
        0.395,
        0.24,
        0.02,
        0.02,
        STEEL,
      );
  }
  // Microscope, flasks, and an instrument
  kit.box("plain", 0x202322, -0.7, 0.93, 0, 0.18, 0.04, 0.24, PAINT);
  kit.rod(
    "plain",
    0xd9dbd6,
    [
      [-0.7, 0.94, -0.08],
      [-0.7, 1.2, -0.08],
      [-0.7, 1.28, 0.02],
    ],
    0.024,
    8,
    PAINT,
  );
  kit.at(-0.7, 1.22, 0.03, [0.5, 0, 0], () =>
    kit.cylinder("plain", 0x202322, 0, 0, 0, 0.026, 0.03, 0.24, "y", 10, PAINT),
  );
  for (const [x, z, tint] of [
    [-0.2, 0.1, 0x2f7a55],
    [-0.05, -0.12, 0xa06a1f],
    [0.08, 0.14, 0x2c5f8a],
  ] as const) {
    kit.cylinder("plain", tint, x, 0.96, z, 0.055, 0.02, 0.11, "y", 12, {
      rough: 0.08,
    });
    kit.cylinder("plain", 0xcfd6d4, x, 1.05, z, 0.018, 0.018, 0.08, "y", 8, {
      rough: 0.08,
    });
  }
  kit.box("metal", 0xe2e4de, 0.66, 1.08, -0.08, 0.6, 0.34, 0.4, {
    ...PAINT,
    bevel: 0.015,
  });
  kit.box("glow", 0x2b9f74, 0.56, 1.13, 0.125, 0.26, 0.15, 0.01);
  for (let k = 0; k < 4; k += 1)
    kit.cylinder(
      "plain",
      0x33393a,
      0.8 + (k % 2) * 0.08,
      1.05 + (k >> 1) * 0.1,
      0.13,
      0.022,
      0.022,
      0.03,
      "z",
      10,
      PAINT,
    );
};

/** Pressure vessel with pipes, the heart of the secret plant. */
const reactorCore: Draw = (kit) => {
  const shell = 0xa9afa9;
  kit.cylinder("concrete", 0xaeb0a8, 0, 0.25, 0, 1.8, 1.75, 0.5, "y", 32);
  kit.cylinder("metal", shell, 0, 2.05, 0, 1.25, 1.25, 3.1, "y", 32, {
    rough: 0.35,
    metal: 0.5,
  });
  kit.cylinder("metal", shell, 0, 3.85, 0, 1.25, 0.55, 0.5, "y", 32, {
    rough: 0.35,
    metal: 0.5,
  });
  kit.cylinder("plain", 0x4a4f4d, 0, 4.3, 0, 0.6, 0.6, 0.4, "y", 24, STEEL);
  for (const y of [0.75, 1.65, 2.55, 3.45]) {
    kit.cylinder("plain", 0x565c59, 0, y, 0, 1.32, 1.32, 0.12, "y", 32, STEEL);
    for (let k = 0; k < 20; k += 1) {
      const angle = (k / 20) * Math.PI * 2;
      kit.cylinder(
        "plain",
        0x2f3331,
        Math.sin(angle) * 1.29,
        y + 0.08,
        Math.cos(angle) * 1.29,
        0.03,
        0.03,
        0.05,
        "y",
        6,
        STEEL,
      );
    }
  }
  for (let k = 0; k < 6; k += 1) {
    const angle = (k / 6) * Math.PI * 2 + 0.3;
    kit.at(0, 0, 0, [0, angle, 0], () => {
      kit.rod(
        "metal",
        k % 2 ? 0xa8501f : 0x6f7774,
        [
          [0, 4.3, 0.5],
          [0, 4.3, 1.55],
          [0, 0.4, 1.55],
        ],
        0.11,
        10,
        { rough: 0.4, metal: 0.4 },
      );
      kit.box("glow", 0x3fc6e8, 0.42, 2.1, 1.17, 0.07, 1.6, 0.03);
    });
  }
  kit.box("metal", 0x8c2a1e, 0, 1.4, 1.34, 0.5, 0.7, 0.18, {
    ...PAINT,
    bevel: 0.02,
  });
  kit.cylinder(
    "plain",
    0xd9c02c,
    0,
    1.45,
    1.45,
    0.14,
    0.14,
    0.03,
    "z",
    16,
    PAINT,
  );
};

const loudspeaker: Draw = (kit) => {
  kit.cylinder("metal", 0x6f746a, 0, 2.4, 0, 0.07, 0.06, 4.8, "y", 10, PAINT);
  for (const s of [-1, 1])
    kit.at(s * 0.1, 4.6, 0, [0.12, s * 1.1, 0], () => {
      kit.cylinder(
        "plain",
        0x9b9f94,
        0,
        0,
        0.28,
        0.07,
        0.26,
        0.5,
        "z",
        18,
        PAINT,
      );
      kit.cylinder(
        "plain",
        DARK,
        0,
        0,
        0.52,
        0.22,
        0.22,
        0.02,
        "z",
        18,
        RUBBER,
      );
      kit.cylinder(
        "plain",
        0x5b5f58,
        0,
        0,
        -0.05,
        0.1,
        0.1,
        0.2,
        "z",
        12,
        PAINT,
      );
    });
};

/** Flat railway wagon with a covered load. Runs along z. */
const railWagon: Draw = (kit, tint) => {
  kit.box("metal", 0x3f4238, 0, 1.05, 0, 2.6, 0.24, 11.4, {
    ...PAINT,
    bevel: 0.02,
  });
  for (const z of [-4, 4])
    for (const dz of [-0.9, 0.9]) {
      kit.cylinder(
        "plain",
        0x34302b,
        0,
        0.5,
        z + dz,
        0.07,
        0.07,
        1.7,
        "x",
        10,
        STEEL,
      );
      for (const s of [-1, 1])
        kit.cylinder(
          "plain",
          0x4b4640,
          s * 0.76,
          0.5,
          z + dz,
          0.46,
          0.46,
          0.13,
          "x",
          22,
          STEEL,
        );
      kit.box("plain", 0x2c2e28, 0, 0.55, z, 1.9, 0.26, 2.3, PAINT);
    }
  kit.box("corrugated", tint, 0, 2.45, 0, 2.56, 2.5, 11.1, PAINT);
  kit.cylinder("metal", 0x5d6158, 0, 3.62, 0, 1.3, 1.3, 11.2, "z", 24, PAINT);
  for (const s of [-1, 1]) {
    kit.box("metal", 0x4a4e44, s * 1.3, 2.4, 0, 0.06, 2.3, 2.5, {
      ...PAINT,
      bevel: 0.01,
    });
    kit.box("plain", 0x8a8e84, s * 1.34, 2.3, 0.9, 0.04, 0.5, 0.05, STEEL);
    for (const z of [-5.2, -2.6, 2.6, 5.2])
      kit.box("metal", 0x4a4e44, s * 1.3, 2.4, z, 0.06, 2.4, 0.12, PAINT);
    for (const z of [-5.75, 5.75])
      kit.cylinder(
        "plain",
        0x2a2a28,
        s * 0.85,
        1.05,
        z,
        0.2,
        0.2,
        0.12,
        "z",
        14,
        STEEL,
      );
  }
};

/** Speed boat, afloat at y 0. */
const boat: Draw = (kit) => {
  kit.hull(
    "metal",
    0x3b443b,
    [
      ring(3.3, 0.04, 0.12, 0.62),
      ring(2.6, 0.55, 0.4, 0.42, 2.4),
      ring(1.2, 1.0, 0.5, 0.3, 3.4),
      ring(-2.7, 1.08, 0.5, 0.28, 4),
      ring(-2.8, 1.0, 0.44, 0.28, 4),
    ],
    22,
    { rough: 0.5, metal: 0.1 },
  );
  kit.box("plain", 0x23261f, 0, 0.77, -0.9, 1.7, 0.06, 3.5, RUBBER);
  kit.box("metal", 0x4a5348, 0, 1.05, 0.5, 0.9, 0.6, 0.5, {
    ...PAINT,
    bevel: 0.04,
  });
  kit.at(0, 1.5, 0.75, [-0.5, 0, 0], () =>
    kit.box("plain", 0x10181a, 0, 0, 0, 1.3, 0.42, 0.02, GLASS),
  );
  for (const z of [-0.5, -1.6])
    kit.box("sandbag", 0x55573f, 0, 0.98, z, 1.4, 0.36, 0.45);
  kit.box("plain", 0x1a1b1a, 0, 1.05, -2.95, 0.42, 0.8, 0.45, {
    rough: 0.4,
    bevel: 0.08,
  });
  kit.box("plain", 0x1a1b1a, 0, 0.3, -3.0, 0.14, 0.9, 0.2, PAINT);
  for (const s of [-1, 1])
    kit.rod(
      "plain",
      0x969a92,
      [
        [s * 0.98, 0.78, -2.4],
        [s * 0.98, 1.05, -2.2],
        [s * 0.95, 1.05, 1.0],
        [s * 0.6, 0.9, 2.3],
      ],
      0.02,
      6,
      STEEL,
    );
};

/** Wall of status screens for command rooms, 5 m wide. */
const screenWall: Draw = (kit) => {
  kit.box("metal", 0x2c302f, 0, 1.75, -0.08, 5, 2.5, 0.14, {
    ...PAINT,
    bevel: 0.02,
  });
  const pictures = [0x15506b, 0x1f6b4a, 0x6b4a15, 0x153f6b, 0x1f6b62, 0x6b2a1a];
  for (let k = 0; k < 6; k += 1) {
    const x = -1.62 + (k % 3) * 1.62;
    const y = 2.35 - (k > 2 ? 1.18 : 0);
    kit.box("plain", 0x0b0d0d, x, y, 0, 1.54, 1.08, 0.04, PAINT);
    kit.box("glow", pictures[k], x, y, 0.022, 1.44, 0.98, 0.006);
    for (let n = 0; n < 7; n += 1) {
      const w = 0.2 + ((n * 37 + k * 53) % 10) * 0.09;
      kit.box(
        "glow",
        0x9fd8e8,
        x - 0.62 + w / 2,
        y + 0.36 - n * 0.12,
        0.027,
        w,
        0.018,
        0.003,
      );
    }
  }
};

export const HEAVY_DRAW: Partial<Record<PropKind, Draw>> = {
  radarDish,
  tent,
  missile,
  missileUp,
  missileLauncher,
  jetFighter,
  waterTower,
  cellBars,
  tableLab,
  reactorCore,
  loudspeaker,
  railWagon,
  boat,
  screenWall,
};

export const HEAVY_TINTS: Partial<Record<PropKind, number>> = {
  missileLauncher: OLIVE,
  jetFighter: 0x5f6f7b,
  railWagon: 0x5b4a3a,
};

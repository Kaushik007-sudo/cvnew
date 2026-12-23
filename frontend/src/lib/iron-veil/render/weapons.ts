import type { WeaponId } from "../weapons";
import { Kit, type Vec2 } from "./kit";

/** Metres from the grip: x to the left, y up, z towards the muzzle. */
export type Point = [number, number, number];

export type WeaponModel = {
  /** Fixed parts. */
  body: Kit;
  /** Comes out during a reload. */
  magazine: Kit | null;
  /** Slide or bolt. Moves back with each shot. */
  slide: Kit | null;
  slideTravel: number;
  muzzle: Point;
  /** Where the left hand holds. */
  support: Point;
  /** Point that the left hand takes while it pulls the slide or bolt. */
  handle: Point;
  magazineAt: Point;
  eject: Point;
  /** Height and place of the rear sight. The eye goes behind it while aiming. */
  sight: { y: number; z: number };
  /** Butt of the stock, for the shoulder. */
  butt: Point;
};

const GUN = { rough: 0.4, metal: 0.72, bevel: 0.0022 };
const DULL = { rough: 0.62, metal: 0.35, bevel: 0.003 };
const POLYMER = { rough: 0.72, metal: 0, bevel: 0.0045 };
const BLACK = 0x232527;
const STEEL = 0x34373a;
const WORN = 0x565a5d;

function rail(kit: Kit, y: number, z0: number, z1: number, width = 0.021) {
  kit.box(
    "plain",
    BLACK,
    0,
    y,
    (z0 + z1) / 2,
    width * 0.75,
    0.006,
    z1 - z0,
    DULL,
  );
  for (let z = z0 + 0.004; z < z1 - 0.003; z += 0.01)
    kit.box("plain", BLACK, 0, y + 0.0045, z, width, 0.005, 0.0055, DULL);
}

function screw(kit: Kit, x: number, y: number, z: number, r = 0.0035) {
  kit.cylinder("plain", WORN, x, y, z, r, r, 0.003, "x", 8, GUN);
  kit.box("plain", 0x111213, x * 1.02, y, z, 0.003, r * 0.3, r * 1.6);
}

function grip(
  kit: Kit,
  tint: number,
  length = 0.105,
  width = 0.03,
  lean = 0.36,
) {
  // Leans back from the trigger, with finger grooves.
  const c = Math.tan(lean);
  const profile: Vec2[] = [
    [0.018, 0.012],
    [0.02 - c * 0.02, -0.014],
    [0.023 - c * 0.045, -0.034],
    [0.018 - c * 0.055, -0.045],
    [0.022 - c * 0.075, -0.066],
    [0.019 - c * length, -length],
    [-0.03 - c * length, -length + 0.004],
    [-0.027 - c * 0.05, -0.05],
    [-0.026, -0.006],
    [-0.03, 0.012],
  ];
  kit.extrude("plain", tint, profile, -width / 2, width / 2, {
    ...POLYMER,
    bevel: 0.007,
  });
}

function trigger(kit: Kit, z = 0.036, y = -0.006) {
  kit.rod(
    "plain",
    BLACK,
    [
      [0, y + 0.004, z - 0.02],
      [0, y - 0.026, z - 0.016],
      [0, y - 0.03, z + 0.012],
      [0, y - 0.022, z + 0.032],
      [0, y + 0.006, z + 0.036],
    ],
    0.0032,
    6,
    DULL,
  );
  kit.rod(
    "plain",
    WORN,
    [
      [0, y + 0.004, z + 0.004],
      [0, y - 0.01, z + 0.001],
      [0, y - 0.021, z + 0.006],
    ],
    0.0028,
    6,
    GUN,
  );
}

function suppressor(
  kit: Kit,
  y: number,
  z0: number,
  length: number,
  radius: number,
) {
  kit.cylinder(
    "plain",
    0x1e2021,
    0,
    y,
    z0 + length / 2,
    radius,
    radius,
    length,
    "z",
    22,
    { rough: 0.55, metal: 0.45 },
  );
  for (const z of [z0 + 0.012, z0 + length * 0.36, z0 + length - 0.014])
    kit.cylinder(
      "plain",
      0x2b2d2f,
      0,
      y,
      z,
      radius * 1.03,
      radius * 1.03,
      0.006,
      "z",
      22,
      GUN,
    );
  kit.cylinder(
    "plain",
    0x050505,
    0,
    y,
    z0 + length + 0.0006,
    0.006,
    0.006,
    0.001,
    "z",
    12,
    { rough: 1 },
  );
}

function bore(kit: Kit, y: number, z: number, radius: number) {
  kit.cylinder("plain", 0x040404, 0, y, z, radius, radius, 0.0012, "z", 12, {
    rough: 1,
  });
}

function curvedMagazine(
  kit: Kit,
  tint: number,
  width: number,
  depth: number,
  length: number,
  bend: number,
  steps = 8,
) {
  const front: Vec2[] = [];
  const back: Vec2[] = [];
  for (let k = 0; k <= steps; k += 1) {
    const t = k / steps;
    const angle = t * bend;
    const radius = length / Math.max(0.001, bend);
    const y = bend > 0.01 ? -Math.sin(angle) * radius : -t * length;
    const z = bend > 0.01 ? (1 - Math.cos(angle)) * radius : 0;
    front.push([
      z + (depth / 2) * Math.cos(angle),
      y + (depth / 2) * Math.sin(angle),
    ]);
    back.push([
      z - (depth / 2) * Math.cos(angle),
      y - (depth / 2) * Math.sin(angle),
    ]);
  }
  kit.extrude(
    "plain",
    tint,
    [...front, ...back.reverse()],
    -width / 2,
    width / 2,
    { ...DULL, bevel: 0.003 },
  );
  // Ribs on the sides
  for (const s of [-1, 1])
    for (let k = 1; k < steps; k += 1) {
      const p = front[k];
      const q = back[steps - k];
      kit.rod(
        "plain",
        tint,
        [
          [
            s * width * 0.5,
            p[1] * 0.92 + q[1] * 0.08,
            p[0] * 0.92 + q[0] * 0.08,
          ],
          [
            s * width * 0.5,
            q[1] * 0.92 + p[1] * 0.08,
            q[0] * 0.92 + p[0] * 0.08,
          ],
        ],
        0.0016,
        5,
        DULL,
      );
    }
}

/** A hollow cylinder along the barrel, seen from outside and inside. */
function tube(
  kit: Kit,
  x: number,
  y: number,
  z: number,
  outer: number,
  inner: number,
  length: number,
  sides: number,
) {
  const h = length / 2;
  const ring = (k: number): [number, number] => {
    const angle = (k / sides) * Math.PI * 2;
    return [Math.cos(angle), Math.sin(angle)];
  };
  type Corner = [number, number, number];
  for (let k = 0; k < sides; k += 1) {
    const [c0, s0] = ring(k);
    const [c1, s1] = ring(k + 1);
    const at = (c: number, s: number, r: number, dz: number): Corner => [
      x + c * r,
      y + s * r,
      z + dz,
    ];
    kit.face(
      "plain",
      BLACK,
      [
        at(c0, s0, outer, h),
        at(c0, s0, outer, -h),
        at(c1, s1, outer, -h),
        at(c1, s1, outer, h),
      ],
      DULL,
      [
        [c0, s0, 0],
        [c0, s0, 0],
        [c1, s1, 0],
        [c1, s1, 0],
      ],
    );
    kit.face(
      "plain",
      BLACK,
      [
        at(c1, s1, inner, h),
        at(c1, s1, inner, -h),
        at(c0, s0, inner, -h),
        at(c0, s0, inner, h),
      ],
      DULL,
      [
        [-c1, -s1, 0],
        [-c1, -s1, 0],
        [-c0, -s0, 0],
        [-c0, -s0, 0],
      ],
    );
    kit.face(
      "plain",
      BLACK,
      [
        at(c0, s0, inner, h),
        at(c0, s0, outer, h),
        at(c1, s1, outer, h),
        at(c1, s1, inner, h),
      ],
      DULL,
    );
    kit.face(
      "plain",
      BLACK,
      [
        at(c1, s1, inner, -h),
        at(c1, s1, outer, -h),
        at(c0, s0, outer, -h),
        at(c0, s0, inner, -h),
      ],
      DULL,
    );
  }
}

function redDot(kit: Kit, y: number, z: number) {
  kit.box("plain", BLACK, 0, y + 0.007, z, 0.026, 0.014, 0.05, DULL);
  // Open tube: the glass is drawn on its own, so the view stays clear.
  tube(kit, 0, y + 0.035, z, 0.021, 0.0182, 0.056, 32);
  kit.cylinder(
    "plain",
    BLACK,
    -0.026,
    y + 0.035,
    z,
    0.009,
    0.009,
    0.012,
    "x",
    14,
    DULL,
  );
  kit.cylinder(
    "plain",
    BLACK,
    0,
    y + 0.06,
    z,
    0.008,
    0.008,
    0.01,
    "y",
    14,
    DULL,
  );
}

function vk74(): WeaponModel {
  const body = new Kit();
  const receiver: Vec2[] = [
    [-0.155, 0.0],
    [0.13, -0.004],
    [0.13, 0.044],
    [-0.155, 0.044],
  ];
  body.extrude("plain", STEEL, receiver, -0.0165, 0.0165, GUN);
  const cover: Vec2[] = [
    [-0.158, 0.042],
    [0.118, 0.042],
    [0.118, 0.058],
    [0.09, 0.066],
    [-0.15, 0.064],
    [-0.158, 0.056],
  ];
  body.extrude("plain", BLACK, cover, -0.0155, 0.0155, {
    ...GUN,
    bevel: 0.006,
  });
  for (let k = 0; k < 7; k += 1)
    body.box(
      "plain",
      BLACK,
      0,
      0.0655,
      -0.12 + k * 0.032,
      0.024,
      0.0035,
      0.006,
      GUN,
    );
  for (const s of [-1, 1]) {
    for (const [y, z] of [
      [0.012, -0.13],
      [0.03, -0.06],
      [0.01, 0.022],
      [0.028, 0.108],
      [0.01, 0.115],
    ])
      screw(body, s * 0.0168, y, z);
    body.box(
      "plain",
      0x24272a,
      s * 0.0166,
      0.018,
      0.055,
      0.0012,
      0.02,
      0.055,
      GUN,
    );
  }
  body.box("plain", WORN, -0.0185, 0.03, -0.02, 0.003, 0.011, 0.12, GUN);
  body.box("plain", 0x0b0c0c, -0.0168, 0.05, 0.05, 0.002, 0.012, 0.075, {
    rough: 0.9,
  });
  // Handguard, gas tube, and barrel
  const guard: Vec2[] = [
    [0.13, -0.006],
    [0.2, -0.012],
    [0.315, -0.008],
    [0.325, 0.002],
    [0.325, 0.034],
    [0.13, 0.036],
  ];
  body.extrude("plain", 0x4d3524, guard, -0.021, 0.021, {
    rough: 0.55,
    metal: 0,
    bevel: 0.009,
  });
  const upper: Vec2[] = [
    [0.14, 0.04],
    [0.32, 0.038],
    [0.32, 0.056],
    [0.14, 0.064],
  ];
  body.extrude("plain", 0x4d3524, upper, -0.0165, 0.0165, {
    rough: 0.55,
    metal: 0,
    bevel: 0.008,
  });
  for (const s of [-1, 1])
    for (const z of [0.18, 0.225, 0.27])
      body.box("plain", 0x0b0b0a, s * 0.0205, 0.018, z, 0.002, 0.008, 0.026, {
        rough: 1,
      });
  body.cylinder(
    "plain",
    STEEL,
    0,
    0.02,
    0.44,
    0.0085,
    0.0078,
    0.4,
    "z",
    14,
    GUN,
  );
  body.cylinder(
    "plain",
    STEEL,
    0,
    0.047,
    0.37,
    0.0088,
    0.0088,
    0.12,
    "z",
    12,
    GUN,
  );
  body.box("plain", STEEL, 0, 0.034, 0.425, 0.018, 0.034, 0.028, GUN);
  body.box("plain", STEEL, 0, 0.034, 0.58, 0.016, 0.034, 0.022, GUN);
  // Sights
  body.box("plain", BLACK, 0, 0.066, 0.122, 0.022, 0.018, 0.03, GUN);
  body.box("plain", BLACK, 0, 0.0755, 0.095, 0.014, 0.004, 0.055, GUN);
  for (const s of [-1, 1])
    body.box(
      "plain",
      BLACK,
      s * 0.0048,
      0.0805,
      0.07,
      0.0058,
      0.007,
      0.004,
      GUN,
    );
  body.cylinder(
    "plain",
    WORN,
    0,
    0.069,
    0.58,
    0.0013,
    0.001,
    0.028,
    "y",
    6,
    GUN,
  );
  for (const s of [-1, 1])
    body.rod(
      "plain",
      BLACK,
      [
        [s * 0.006, 0.05, 0.58],
        [s * 0.0105, 0.07, 0.58],
        [s * 0.0075, 0.088, 0.58],
      ],
      0.0022,
      6,
      GUN,
    );
  // Muzzle brake
  body.cylinder(
    "plain",
    STEEL,
    0,
    0.02,
    0.67,
    0.0125,
    0.0125,
    0.075,
    "z",
    16,
    GUN,
  );
  for (const s of [-1, 1])
    for (const z of [0.665, 0.685])
      body.box("plain", 0x070707, s * 0.0118, 0.02, z, 0.003, 0.009, 0.01, {
        rough: 1,
      });
  bore(body, 0.02, 0.7082, 0.005);
  body.cylinder(
    "plain",
    STEEL,
    0,
    0.002,
    0.46,
    0.0028,
    0.0028,
    0.27,
    "z",
    8,
    GUN,
  );
  // Stock
  const stock: Vec2[] = [
    [-0.155, 0.002],
    [-0.155, 0.042],
    [-0.3, 0.036],
    [-0.392, 0.032],
    [-0.4, 0.02],
    [-0.392, -0.09],
    [-0.375, -0.094],
    [-0.2, -0.012],
  ];
  body.extrude("plain", 0x4d3524, stock, -0.0185, 0.0185, {
    rough: 0.55,
    metal: 0,
    bevel: 0.008,
  });
  body.box("plain", STEEL, 0, -0.03, -0.399, 0.034, 0.118, 0.006, GUN);
  grip(body, 0x2a1d15, 0.1, 0.03);
  trigger(body);
  // Side strap in soft loops
  body.rod(
    "plain",
    0x5b5a45,
    [
      [0.02, -0.002, 0.42],
      [0.03, -0.08, 0.3],
      [0.034, -0.12, 0.1],
      [0.032, -0.1, -0.15],
      [0.02, -0.02, -0.32],
    ],
    0.0055,
    5,
    { rough: 1 },
  );
  const magazine = new Kit();
  curvedMagazine(magazine, 0x3a241a, 0.026, 0.062, 0.2, 0.62);
  const slide = new Kit();
  slide.box("plain", WORN, -0.017, 0.05, 0.055, 0.004, 0.01, 0.07, GUN);
  slide.rod(
    "plain",
    WORN,
    [
      [-0.016, 0.048, 0.078],
      [-0.038, 0.05, 0.082],
    ],
    0.0045,
    8,
    GUN,
  );
  return {
    body,
    magazine,
    slide,
    slideTravel: 0.075,
    muzzle: [0, 0.02, 0.71],
    support: [0, -0.012, 0.245],
    handle: [-0.04, 0.05, 0.082],
    magazineAt: [0, 0.002, 0.082],
    eject: [-0.03, 0.05, 0.05],
    sight: { y: 0.0828, z: 0.07 },
    butt: [0, -0.01, -0.4],
  };
}

function arBody(tint: number, handguard: number) {
  const body = new Kit();
  const lower: Vec2[] = [
    [-0.11, 0.004],
    [-0.03, -0.002],
    [0.055, -0.004],
    [0.055, -0.03],
    [0.118, -0.03],
    [0.118, 0.028],
    [-0.11, 0.028],
  ];
  body.extrude("plain", tint, lower, -0.0125, 0.0125, GUN);
  const upper: Vec2[] = [
    [-0.11, 0.028],
    [0.122, 0.028],
    [0.122, 0.06],
    [0.1, 0.066],
    [-0.1, 0.066],
    [-0.11, 0.058],
  ];
  body.extrude("plain", tint, upper, -0.0135, 0.0135, GUN);
  rail(body, 0.069, -0.1, 0.12 + handguard);
  body.box("plain", 0x0b0c0c, -0.0138, 0.045, 0.06, 0.0015, 0.016, 0.062, {
    rough: 0.9,
  });
  body.box("plain", tint, -0.0165, 0.033, 0.06, 0.004, 0.004, 0.066, GUN);
  body.cylinder(
    "plain",
    tint,
    -0.016,
    0.05,
    0.004,
    0.0062,
    0.0062,
    0.018,
    "x",
    12,
    GUN,
  );
  for (const s of [-1, 1]) {
    screw(body, s * 0.0128, 0.02, -0.095, 0.0045);
    screw(body, s * 0.0128, 0.02, 0.105, 0.0045);
    body.box("plain", tint, s * 0.0132, 0.012, 0.032, 0.004, 0.013, 0.012, GUN);
  }
  const x = 0.0195;
  const outline: Vec2[] = [
    [0.122, 0.018],
    [0.122 + handguard, 0.018],
    [0.122 + handguard, 0.064],
    [0.122, 0.064],
  ];
  body.extrude("plain", tint, outline, -x, x, { ...DULL, bevel: 0.009 });
  for (const s of [-1, 1])
    for (let z = 0.15; z < 0.1 + handguard; z += 0.036) {
      body.box(
        "plain",
        0x090a0a,
        s * (x + 0.0002),
        0.041,
        z,
        0.0012,
        0.009,
        0.024,
        { rough: 1 },
      );
      body.box("plain", 0x090a0a, s * 0.0115, 0.0178, z, 0.008, 0.001, 0.024, {
        rough: 1,
      });
    }
  // Buffer tube and stock
  body.cylinder(
    "plain",
    tint,
    0,
    0.044,
    -0.18,
    0.0145,
    0.0145,
    0.15,
    "z",
    14,
    GUN,
  );
  const stock: Vec2[] = [
    [-0.17, 0.028],
    [-0.17, 0.062],
    [-0.315, 0.066],
    [-0.325, 0.058],
    [-0.325, -0.052],
    [-0.312, -0.06],
    [-0.29, -0.054],
    [-0.25, 0.01],
  ];
  body.extrude("plain", tint, stock, -0.0165, 0.0165, POLYMER);
  body.box("plain", 0x121313, 0, 0.004, -0.328, 0.034, 0.118, 0.01, {
    rough: 0.95,
    bevel: 0.003,
  });
  body.at(0, 0, -0.018, [0, 0, 0], () => grip(body, tint, 0.1, 0.029, 0.3));
  trigger(body, 0.026, -0.002);
  return body;
}

function mr4(): WeaponModel {
  const tint = 0x2a2c2b;
  const body = arBody(tint, 0.21);
  body.cylinder(
    "plain",
    STEEL,
    0,
    0.044,
    0.37,
    0.0085,
    0.0085,
    0.09,
    "z",
    14,
    GUN,
  );
  suppressor(body, 0.044, 0.395, 0.17, 0.0185);
  redDot(body, 0.073, 0.02);
  // Folded iron sights and a short foregrip
  body.box("plain", BLACK, 0, 0.078, 0.31, 0.016, 0.01, 0.02, DULL);
  body.extrude(
    "plain",
    BLACK,
    [
      [0.215, 0.018],
      [0.245, 0.018],
      [0.236, -0.052],
      [0.218, -0.056],
      [0.206, -0.048],
    ],
    -0.0115,
    0.0115,
    POLYMER,
  );
  body.box("plain", BLACK, 0.026, 0.044, 0.29, 0.014, 0.02, 0.055, DULL);
  const magazine = new Kit();
  curvedMagazine(magazine, 0x2b2d2c, 0.022, 0.06, 0.165, 0.24);
  const slide = new Kit();
  slide.box("plain", WORN, -0.0135, 0.046, 0.06, 0.003, 0.013, 0.058, GUN);
  slide.box("plain", BLACK, 0, 0.0665, -0.105, 0.036, 0.006, 0.01, GUN);
  return {
    body,
    magazine,
    slide,
    slideTravel: 0.055,
    muzzle: [0, 0.044, 0.57],
    support: [0, 0.012, 0.225],
    handle: [0.024, 0.068, -0.11],
    magazineAt: [0, -0.024, 0.086],
    eject: [-0.026, 0.05, 0.055],
    sight: { y: 0.108, z: 0.02 },
    butt: [0, 0.004, -0.33],
  };
}

function kestrel(): WeaponModel {
  const body = new Kit();
  const main: Vec2[] = [
    [-0.13, 0.004],
    [0.12, 0.0],
    [0.12, 0.05],
    [0.1, 0.06],
    [-0.12, 0.06],
    [-0.13, 0.05],
  ];
  body.extrude("plain", BLACK, main, -0.0165, 0.0165, { ...GUN, bevel: 0.006 });
  body.extrude(
    "plain",
    BLACK,
    [
      [-0.11, -0.012],
      [0.05, -0.012],
      [0.05, 0.012],
      [-0.11, 0.012],
    ],
    -0.0155,
    0.0155,
    POLYMER,
  );
  body.extrude(
    "plain",
    BLACK,
    [
      [0.055, -0.03],
      [0.105, -0.034],
      [0.105, 0.01],
      [0.055, 0.01],
    ],
    -0.0125,
    0.0125,
    GUN,
  );
  const guard: Vec2[] = [
    [0.12, 0.006],
    [0.17, -0.006],
    [0.25, -0.004],
    [0.285, 0.008],
    [0.285, 0.046],
    [0.12, 0.05],
  ];
  body.extrude("plain", BLACK, guard, -0.0215, 0.0215, {
    ...POLYMER,
    bevel: 0.01,
  });
  for (const s of [-1, 1])
    for (let k = 0; k < 6; k += 1)
      body.box(
        "plain",
        0x0c0d0d,
        s * 0.0212,
        0.02,
        0.155 + k * 0.02,
        0.0015,
        0.026,
        0.006,
        { rough: 1 },
      );
  body.cylinder(
    "plain",
    STEEL,
    0,
    0.026,
    0.34,
    0.0078,
    0.0078,
    0.12,
    "z",
    14,
    GUN,
  );
  body.cylinder(
    "plain",
    STEEL,
    0,
    0.026,
    0.385,
    0.0105,
    0.0105,
    0.028,
    "z",
    14,
    GUN,
  );
  bore(body, 0.026, 0.4005, 0.0048);
  body.cylinder(
    "plain",
    BLACK,
    0,
    0.056,
    0.2,
    0.0085,
    0.0085,
    0.17,
    "z",
    12,
    GUN,
  );
  body.box("plain", 0x0b0c0c, -0.0168, 0.036, 0.03, 0.0015, 0.016, 0.055, {
    rough: 0.9,
  });
  // Ring front sight and drum rear sight
  tube(body, 0, 0.083, 0.268, 0.0126, 0.0104, 0.012, 24);
  body.box("plain", BLACK, 0, 0.0775, 0.268, 0.0016, 0.0125, 0.005, GUN);
  body.box("plain", BLACK, 0, 0.064, 0.268, 0.012, 0.018, 0.014, GUN);
  body.cylinder(
    "plain",
    BLACK,
    0,
    0.069,
    -0.085,
    0.0125,
    0.0125,
    0.018,
    "x",
    14,
    GUN,
  );
  for (const s of [-1, 1])
    body.box(
      "plain",
      BLACK,
      s * 0.0058,
      0.082,
      -0.085,
      0.0062,
      0.009,
      0.004,
      GUN,
    );
  // Wire stock
  for (const s of [-1, 1])
    body.rod(
      "plain",
      STEEL,
      [
        [s * 0.015, 0.036, -0.12],
        [s * 0.015, 0.036, -0.3],
      ],
      0.0042,
      8,
      GUN,
    );
  body.extrude(
    "plain",
    BLACK,
    [
      [-0.3, 0.05],
      [-0.316, 0.048],
      [-0.316, -0.056],
      [-0.3, -0.058],
    ],
    -0.0165,
    0.0165,
    POLYMER,
  );
  body.at(0, -0.006, -0.012, [0, 0, 0], () =>
    grip(body, BLACK, 0.098, 0.03, 0.26),
  );
  trigger(body, 0.026, -0.012);
  for (const s of [-1, 1]) screw(body, s * 0.0158, -0.001, -0.09, 0.005);
  const magazine = new Kit();
  curvedMagazine(magazine, 0x25272a, 0.019, 0.034, 0.2, 0.34);
  const slide = new Kit();
  slide.rod(
    "plain",
    WORN,
    [
      [0.006, 0.058, 0.235],
      [0.03, 0.066, 0.235],
    ],
    0.0048,
    8,
    GUN,
  );
  slide.box("plain", WORN, -0.0165, 0.036, 0.03, 0.003, 0.013, 0.052, GUN);
  return {
    body,
    magazine,
    slide,
    slideTravel: 0.06,
    muzzle: [0, 0.026, 0.41],
    support: [0, 0.0, 0.2],
    handle: [0.032, 0.066, 0.235],
    magazineAt: [0, -0.022, 0.08],
    eject: [-0.028, 0.04, 0.03],
    sight: { y: 0.084, z: -0.085 },
    butt: [0, 0, -0.316],
  };
}

function breacher(): WeaponModel {
  const body = new Kit();
  const receiver: Vec2[] = [
    [-0.11, 0.0],
    [0.105, 0.0],
    [0.105, 0.052],
    [-0.085, 0.052],
    [-0.11, 0.036],
  ];
  body.extrude("plain", STEEL, receiver, -0.0175, 0.0175, {
    ...GUN,
    bevel: 0.006,
  });
  body.box("plain", 0x0b0c0c, -0.0178, 0.032, 0.03, 0.0015, 0.018, 0.075, {
    rough: 0.9,
  });
  body.cylinder(
    "plain",
    STEEL,
    0,
    0.036,
    0.36,
    0.0125,
    0.0118,
    0.52,
    "z",
    18,
    GUN,
  );
  bore(body, 0.036, 0.6205, 0.0092);
  body.cylinder(
    "plain",
    STEEL,
    0,
    0.0085,
    0.32,
    0.0125,
    0.0125,
    0.43,
    "z",
    16,
    GUN,
  );
  body.cylinder(
    "plain",
    WORN,
    0,
    0.0085,
    0.54,
    0.0138,
    0.0138,
    0.022,
    "z",
    16,
    GUN,
  );
  body.box("plain", STEEL, 0, 0.022, 0.5, 0.03, 0.012, 0.018, GUN);
  // Heat shield
  for (let k = 0; k < 9; k += 1) {
    const z = 0.14 + k * 0.034;
    for (let n = 0; n < 7; n += 1) {
      const a = -1.35 + n * 0.45;
      body.at(
        Math.sin(a) * 0.0165,
        0.036 + Math.cos(a) * 0.0165,
        z,
        [0, 0, -a],
        () =>
          body.box(
            "plain",
            BLACK,
            0,
            0,
            0,
            0.0078,
            0.0018,
            k % 2 ? 0.034 : 0.012,
            DULL,
          ),
      );
    }
  }
  body.cylinder(
    "plain",
    0xc9a55a,
    0,
    0.053,
    0.6,
    0.0028,
    0.0028,
    0.006,
    "y",
    8,
    GUN,
  );
  for (const s of [-1, 1])
    body.box(
      "plain",
      BLACK,
      s * 0.0058,
      0.056,
      -0.06,
      0.006,
      0.008,
      0.006,
      GUN,
    );
  // Shells on the side of the receiver
  for (let k = 0; k < 5; k += 1) {
    body.cylinder(
      "plain",
      0x7f1d15,
      0.026,
      0.03,
      -0.045 + k * 0.026,
      0.0098,
      0.0098,
      0.045,
      "y",
      12,
      { rough: 0.5 },
    );
    body.cylinder(
      "plain",
      0xb58f4c,
      0.026,
      0.004,
      -0.045 + k * 0.026,
      0.0104,
      0.0104,
      0.012,
      "y",
      12,
      { rough: 0.3, metal: 0.9 },
    );
  }
  body.box("plain", BLACK, 0.021, 0.022, 0.007, 0.006, 0.026, 0.14, POLYMER);
  const stock: Vec2[] = [
    [-0.105, 0.004],
    [-0.1, 0.044],
    [-0.2, 0.034],
    [-0.345, 0.022],
    [-0.355, 0.01],
    [-0.35, -0.105],
    [-0.335, -0.112],
    [-0.19, -0.034],
    [-0.15, -0.03],
  ];
  body.extrude("plain", BLACK, stock, -0.019, 0.019, {
    ...POLYMER,
    bevel: 0.009,
  });
  body.box("plain", 0x111212, 0, -0.045, -0.358, 0.036, 0.125, 0.014, {
    rough: 0.95,
    bevel: 0.004,
  });
  body.at(0, 0.004, -0.02, [0, 0, 0], () =>
    grip(body, BLACK, 0.1, 0.031, 0.42),
  );
  trigger(body, 0.03, 0.0);
  const slide = new Kit();
  slide.cylinder(
    "plain",
    BLACK,
    0,
    0.0085,
    0.27,
    0.0225,
    0.0225,
    0.14,
    "z",
    16,
    POLYMER,
  );
  for (let k = 0; k < 9; k += 1)
    slide.cylinder(
      "plain",
      0x1c1e1f,
      0,
      0.0085,
      0.213 + k * 0.0142,
      0.0238,
      0.0238,
      0.006,
      "z",
      16,
      POLYMER,
    );
  return {
    body,
    magazine: null,
    slide,
    slideTravel: 0.085,
    muzzle: [0, 0.036, 0.622],
    support: [0, 0.002, 0.27],
    handle: [0, 0.002, 0.27],
    magazineAt: [0, -0.02, 0.05],
    eject: [-0.03, 0.034, 0.03],
    sight: { y: 0.0578, z: -0.06 },
    butt: [0, -0.03, -0.36],
  };
}

function longbow(): WeaponModel {
  const body = new Kit();
  const tan = 0x6d6a50;
  const chassis: Vec2[] = [
    [-0.12, -0.008],
    [0.03, -0.012],
    [0.15, -0.02],
    [0.33, -0.012],
    [0.34, 0.012],
    [0.33, 0.026],
    [-0.12, 0.024],
  ];
  body.extrude("plain", tan, chassis, -0.0225, 0.0225, {
    ...POLYMER,
    bevel: 0.009,
  });
  body.cylinder(
    "plain",
    STEEL,
    0,
    0.042,
    0.02,
    0.018,
    0.018,
    0.28,
    "z",
    20,
    GUN,
  );
  body.cylinder(
    "plain",
    STEEL,
    0,
    0.042,
    0.5,
    0.0145,
    0.0112,
    0.68,
    "z",
    20,
    GUN,
  );
  for (let k = 0; k < 6; k += 1) {
    const a = (k / 6) * Math.PI * 2;
    body.box(
      "plain",
      0x101112,
      Math.sin(a) * 0.0128,
      0.042 + Math.cos(a) * 0.0128,
      0.48,
      0.0025,
      0.0025,
      0.42,
      { rough: 0.8 },
    );
  }
  body.cylinder(
    "plain",
    BLACK,
    0,
    0.042,
    0.875,
    0.0175,
    0.0175,
    0.085,
    "z",
    18,
    GUN,
  );
  for (const s of [-1, 1])
    for (const z of [0.855, 0.878, 0.9])
      body.box("plain", 0x060606, s * 0.0165, 0.042, z, 0.004, 0.015, 0.011, {
        rough: 1,
      });
  bore(body, 0.042, 0.9182, 0.0058);
  // Scope
  rail(body, 0.064, -0.08, 0.12);
  const sy = 0.108;
  body.cylinder(
    "plain",
    BLACK,
    0,
    sy,
    0.02,
    0.0155,
    0.0155,
    0.2,
    "z",
    20,
    DULL,
  );
  body.cylinder(
    "plain",
    BLACK,
    0,
    sy,
    0.145,
    0.0155,
    0.028,
    0.05,
    "z",
    22,
    DULL,
  );
  body.cylinder("plain", BLACK, 0, sy, 0.2, 0.028, 0.028, 0.06, "z", 22, DULL);
  body.cylinder(
    "plain",
    0x10202c,
    0,
    sy,
    0.2305,
    0.0255,
    0.0255,
    0.001,
    "z",
    22,
    { rough: 0.05, metal: 0.9 },
  );
  body.cylinder(
    "plain",
    BLACK,
    0,
    sy,
    -0.1,
    0.021,
    0.0155,
    0.05,
    "z",
    22,
    DULL,
  );
  body.cylinder(
    "plain",
    BLACK,
    0,
    sy,
    -0.145,
    0.021,
    0.021,
    0.045,
    "z",
    22,
    DULL,
  );
  body.cylinder(
    "plain",
    0x0c1216,
    0,
    sy,
    -0.168,
    0.018,
    0.018,
    0.001,
    "z",
    22,
    { rough: 0.05, metal: 0.9 },
  );
  body.cylinder(
    "plain",
    BLACK,
    0,
    sy + 0.024,
    0.02,
    0.012,
    0.012,
    0.022,
    "y",
    16,
    DULL,
  );
  body.cylinder(
    "plain",
    BLACK,
    -0.024,
    sy,
    0.02,
    0.012,
    0.012,
    0.022,
    "x",
    16,
    DULL,
  );
  for (const z of [-0.045, 0.085]) {
    body.cylinder("plain", STEEL, 0, sy, z, 0.0185, 0.0185, 0.02, "z", 20, GUN);
    body.box("plain", STEEL, 0, 0.08, z, 0.024, 0.026, 0.02, GUN);
  }
  // Stock with cheek rest
  const stock: Vec2[] = [
    [-0.115, 0.0],
    [-0.115, 0.024],
    [-0.2, 0.03],
    [-0.4, 0.03],
    [-0.41, 0.02],
    [-0.405, -0.105],
    [-0.39, -0.112],
    [-0.35, -0.09],
    [-0.24, -0.03],
    [-0.17, -0.02],
  ];
  body.extrude("plain", tan, stock, -0.02, 0.02, { ...POLYMER, bevel: 0.009 });
  body.extrude(
    "plain",
    BLACK,
    [
      [-0.2, 0.03],
      [-0.2, 0.056],
      [-0.36, 0.056],
      [-0.37, 0.03],
    ],
    -0.017,
    0.017,
    POLYMER,
  );
  body.box("plain", 0x121313, 0, -0.04, -0.415, 0.038, 0.14, 0.016, {
    rough: 0.95,
    bevel: 0.004,
  });
  body.at(0, 0, -0.03, [0, 0, 0], () => grip(body, tan, 0.1, 0.032, 0.22));
  trigger(body, 0.02, -0.006);
  // Folded bipod
  for (const s of [-1, 1]) {
    body.rod(
      "plain",
      BLACK,
      [
        [s * 0.018, -0.014, 0.31],
        [s * 0.022, -0.026, 0.5],
      ],
      0.0058,
      8,
      DULL,
    );
    body.cylinder(
      "plain",
      0x111212,
      s * 0.022,
      -0.026,
      0.505,
      0.008,
      0.008,
      0.022,
      "z",
      10,
      { rough: 0.95 },
    );
  }
  body.box("plain", BLACK, 0, -0.016, 0.305, 0.04, 0.012, 0.028, DULL);
  const magazine = new Kit();
  curvedMagazine(magazine, BLACK, 0.026, 0.085, 0.075, 0.02, 3);
  const slide = new Kit();
  slide.cylinder(
    "plain",
    WORN,
    0,
    0.042,
    -0.1,
    0.011,
    0.011,
    0.075,
    "z",
    14,
    GUN,
  );
  slide.rod(
    "plain",
    WORN,
    [
      [-0.01, 0.042, -0.07],
      [-0.045, 0.026, -0.076],
    ],
    0.0045,
    8,
    GUN,
  );
  slide.cylinder(
    "plain",
    BLACK,
    -0.05,
    0.024,
    -0.077,
    0.0095,
    0.0095,
    0.018,
    "x",
    12,
    DULL,
  );
  return {
    body,
    magazine,
    slide,
    slideTravel: 0.09,
    muzzle: [0, 0.042, 0.92],
    support: [0, -0.018, 0.25],
    handle: [-0.05, 0.024, -0.077],
    magazineAt: [0, -0.012, 0.09],
    eject: [-0.03, 0.045, 0.01],
    sight: { y: sy, z: -0.17 },
    butt: [0, -0.02, -0.42],
  };
}

function p9s(): WeaponModel {
  const body = new Kit();
  const frame: Vec2[] = [
    [-0.052, 0.012],
    [0.125, 0.012],
    [0.125, 0.03],
    [-0.058, 0.03],
  ];
  body.extrude("plain", BLACK, frame, -0.0125, 0.0125, POLYMER);
  const handle: Vec2[] = [
    [0.004, 0.014],
    [0.0, -0.018],
    [0.003, -0.04],
    [-0.004, -0.058],
    [-0.012, -0.098],
    [-0.062, -0.09],
    [-0.05, -0.045],
    [-0.05, -0.012],
    [-0.06, 0.014],
  ];
  body.extrude("plain", BLACK, handle, -0.0155, 0.0155, {
    ...POLYMER,
    bevel: 0.007,
  });
  for (const s of [-1, 1])
    for (let k = 0; k < 7; k += 1)
      body.box(
        "plain",
        0x191b1c,
        s * 0.0156,
        -0.02 - k * 0.0095,
        -0.028 - k * 0.0016,
        0.0016,
        0.004,
        0.032,
        { rough: 0.95 },
      );
  trigger(body, 0.024, 0.01);
  body.box("plain", BLACK, 0, 0.007, 0.095, 0.016, 0.008, 0.045, POLYMER);
  suppressor(body, 0.047, 0.136, 0.135, 0.0155);
  const slide = new Kit();
  const top: Vec2[] = [
    [-0.066, 0.031],
    [0.132, 0.031],
    [0.132, 0.056],
    [0.126, 0.0615],
    [-0.06, 0.0615],
    [-0.066, 0.056],
  ];
  slide.extrude("plain", 0x2c2e30, top, -0.0125, 0.0125, {
    ...GUN,
    bevel: 0.0035,
  });
  for (const s of [-1, 1])
    for (let k = 0; k < 7; k += 1)
      slide.box(
        "plain",
        0x151617,
        s * 0.0126,
        0.046,
        -0.056 + k * 0.0052,
        0.001,
        0.021,
        0.0022,
        GUN,
      );
  slide.box("plain", 0x0b0c0c, -0.0108, 0.056, 0.035, 0.006, 0.012, 0.034, {
    rough: 0.8,
    metal: 0.5,
  });
  slide.box("plain", BLACK, 0, 0.0655, 0.118, 0.0032, 0.0085, 0.006, GUN);
  slide.box("glow", 0x7de08a, 0, 0.067, 0.1146, 0.0018, 0.0018, 0.0006);
  for (const s of [-1, 1]) {
    slide.box(
      "plain",
      BLACK,
      s * 0.0062,
      0.0655,
      -0.05,
      0.0068,
      0.0085,
      0.006,
      GUN,
    );
    slide.box(
      "glow",
      0x7de08a,
      s * 0.0062,
      0.0665,
      -0.0534,
      0.0018,
      0.0018,
      0.0006,
    );
  }
  const magazine = new Kit();
  magazine.at(0, 0, 0, [0.12, 0, 0], () => {
    magazine.box("plain", STEEL, 0, -0.05, 0, 0.02, 0.1, 0.034, GUN);
    magazine.box("plain", BLACK, 0, -0.103, 0, 0.026, 0.01, 0.044, POLYMER);
  });
  return {
    body,
    magazine,
    slide,
    slideTravel: 0.035,
    muzzle: [0, 0.047, 0.272],
    support: [0.012, -0.03, 0.006],
    handle: [0, 0.062, -0.045],
    magazineAt: [0, 0.006, -0.024],
    eject: [-0.02, 0.058, 0.03],
    sight: { y: 0.0692, z: -0.05 },
    butt: [0, 0, -0.06],
  };
}

function knife(): WeaponModel {
  const body = new Kit();
  // Held low with the blade forward
  body.cylinder(
    "plain",
    0x1d1f1e,
    0,
    0,
    -0.005,
    0.0145,
    0.0155,
    0.115,
    "z",
    12,
    { rough: 0.9 },
  );
  for (let k = 0; k < 6; k += 1)
    body.cylinder(
      "plain",
      0x161817,
      0,
      0,
      -0.05 + k * 0.018,
      0.0168,
      0.0168,
      0.007,
      "z",
      12,
      { rough: 0.95 },
    );
  body.cylinder(
    "plain",
    STEEL,
    0,
    0,
    -0.067,
    0.017,
    0.015,
    0.012,
    "z",
    12,
    GUN,
  );
  body.box("plain", STEEL, 0, 0.002, 0.057, 0.012, 0.062, 0.008, GUN);
  const blade: Vec2[] = [
    [0.06, -0.016],
    [0.17, -0.015],
    [0.205, -0.004],
    [0.225, 0.01],
    [0.185, 0.011],
    [0.15, 0.0165],
    [0.06, 0.017],
  ];
  body.extrude("plain", 0x6f7376, blade, -0.0022, 0.0022, {
    rough: 0.32,
    metal: 0.9,
    bevel: 0.0014,
  });
  for (let k = 0; k < 6; k += 1)
    body.box(
      "plain",
      0x44484a,
      0,
      0.0165,
      0.072 + k * 0.011,
      0.0035,
      0.004,
      0.005,
      GUN,
    );
  return {
    body,
    magazine: null,
    slide: null,
    slideTravel: 0,
    muzzle: [0, 0, 0.22],
    support: [0.2, -0.1, 0.05],
    handle: [0, 0, 0],
    magazineAt: [0, 0, 0],
    eject: [0, 0, 0],
    sight: { y: 0.08, z: 0 },
    butt: [0, 0, -0.07],
  };
}

function grenade(): WeaponModel {
  const body = new Kit();
  const c = (z: number, r: number) => ({ z, w: r, h: r, y: 0, square: 2 });
  body.at(0, 0, 0, [-Math.PI / 2, 0, 0], () =>
    body.hull(
      "plain",
      0x47502f,
      [
        c(-0.045, 0.012),
        c(-0.04, 0.024),
        c(-0.02, 0.031),
        c(0.008, 0.031),
        c(0.027, 0.024),
        c(0.034, 0.014),
      ],
      18,
      { rough: 0.6 },
    ),
  );
  for (const y of [-0.022, -0.006, 0.01])
    body.cylinder("plain", 0x3a4226, 0, y, 0, 0.0318, 0.0318, 0.003, "y", 18, {
      rough: 0.7,
    });
  body.cylinder(
    "plain",
    0x8d8a76,
    0,
    0.042,
    0,
    0.011,
    0.012,
    0.02,
    "y",
    12,
    GUN,
  );
  body.rod(
    "plain",
    0x8d8a76,
    [
      [0, 0.054, 0],
      [0, 0.052, 0.016],
      [0, 0.03, 0.033],
      [0, -0.015, 0.0365],
    ],
    0.0045,
    6,
    GUN,
  );
  for (let k = 0; k < 12; k += 1) {
    const a = (k / 12) * Math.PI * 2;
    const b = ((k + 1) / 12) * Math.PI * 2;
    body.rod(
      "plain",
      0xa7a69a,
      [
        [-0.022, 0.044 + Math.sin(a) * 0.012, Math.cos(a) * 0.012],
        [-0.022, 0.044 + Math.sin(b) * 0.012, Math.cos(b) * 0.012],
      ],
      0.0012,
      5,
      GUN,
    );
  }
  return {
    body,
    magazine: null,
    slide: null,
    slideTravel: 0,
    muzzle: [0, 0, 0],
    support: [0.1, 0, 0.06],
    handle: [0, 0, 0],
    magazineAt: [0, 0, 0],
    eject: [0, 0, 0],
    sight: { y: 0.1, z: 0 },
    butt: [0, 0, 0],
  };
}

export function drawCharge(kit: Kit) {
  kit.box("plain", 0x6a6b4a, 0, 0, 0.022, 0.2, 0.13, 0.044, {
    rough: 0.8,
    bevel: 0.008,
  });
  kit.box("plain", 0x2b2d2a, 0, 0, 0.0445, 0.206, 0.03, 0.004, { rough: 0.9 });
  kit.box("plain", 0x202321, 0.02, 0.012, 0.052, 0.09, 0.06, 0.018, {
    rough: 0.5,
    bevel: 0.004,
  });
  kit.box("glow", 0xff4a30, 0.045, 0.026, 0.0615, 0.009, 0.009, 0.002);
  kit.box("glow", 0x5fae6a, 0.01, 0.02, 0.0615, 0.04, 0.014, 0.001);
  kit.rod(
    "plain",
    0x9c2a1c,
    [
      [-0.02, 0.01, 0.055],
      [-0.06, 0.03, 0.06],
      [-0.075, 0.0, 0.05],
    ],
    0.0022,
    5,
  );
  kit.rod(
    "plain",
    0x2d56a0,
    [
      [-0.02, 0.0, 0.055],
      [-0.055, -0.02, 0.06],
      [-0.07, -0.01, 0.05],
    ],
    0.0022,
    5,
  );
}

function charge(): WeaponModel {
  const body = new Kit();
  body.at(0, 0.02, 0, [0, Math.PI, 0], () => drawCharge(body));
  return {
    body,
    magazine: null,
    slide: null,
    slideTravel: 0,
    muzzle: [0, 0, 0],
    support: [0.09, -0.02, 0],
    handle: [0, 0, 0],
    magazineAt: [0, 0, 0],
    eject: [0, 0, 0],
    sight: { y: 0.12, z: 0 },
    butt: [0, 0, 0],
  };
}

const MAKE: Record<WeaponId, () => WeaponModel> = {
  vk74,
  mr4,
  kestrel,
  breacher,
  longbow,
  p9s,
  knife,
  grenade,
  charge,
};
const made = new Map<WeaponId, WeaponModel>();

export function weaponModel(id: WeaponId) {
  let model = made.get(id);
  if (!model) {
    model = MAKE[id]();
    made.set(id, model);
  }
  return model;
}

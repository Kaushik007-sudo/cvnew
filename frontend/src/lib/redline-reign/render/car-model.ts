import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  type Material,
  type Texture,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { CarDefinition } from "../config";

type Curve = Array<[number, number]>;

type CarShape = {
  /** Half length of the body. */
  length: number;
  wheelFront: number;
  wheelRear: number;
  wheelRadius: number;
  ground: number;
  /** Half width along the car, rear to front. */
  width: Curve;
  /** Height of the bonnet, belt line, and boot. */
  deck: Curve;
  /** Roof height; the cabin exists where this is above the deck. */
  roof: Curve;
  cabinWidth: number;
  roofWidth: number;
  paintedRoof: boolean;
  spoiler: "none" | "lip" | "wing";
  stripes: boolean;
  tail: "bar" | "blocks" | "rings";
};

const SHAPES: Record<CarDefinition["shape"], CarShape> = {
  hyper: {
    length: 2.32,
    wheelFront: 1.42,
    wheelRear: -1.36,
    wheelRadius: 0.36,
    ground: 0.13,
    width: [
      [-2.32, 0.9],
      [-1.4, 1.03],
      [-0.5, 0.94],
      [0.4, 0.92],
      [1.4, 1.0],
      [2.0, 0.9],
      [2.32, 0.66],
    ],
    deck: [
      [-2.32, 0.86],
      [-1.5, 0.88],
      [-0.6, 0.8],
      [0.6, 0.72],
      [1.4, 0.68],
      [2.0, 0.5],
      [2.32, 0.36],
    ],
    roof: [
      [-1.95, 0.84],
      [-1.2, 1.0],
      [-0.4, 1.13],
      [0.1, 1.12],
      [0.7, 0.92],
      [1.3, 0.66],
    ],
    cabinWidth: 0.74,
    roofWidth: 0.5,
    paintedRoof: false,
    spoiler: "wing",
    stripes: false,
    tail: "bar",
  },
  gt: {
    length: 2.36,
    wheelFront: 1.44,
    wheelRear: -1.38,
    wheelRadius: 0.36,
    ground: 0.15,
    width: [
      [-2.36, 0.86],
      [-1.4, 1.0],
      [-0.5, 0.93],
      [0.4, 0.92],
      [1.44, 0.98],
      [2.05, 0.9],
      [2.36, 0.7],
    ],
    deck: [
      [-2.36, 0.92],
      [-1.6, 0.95],
      [-0.6, 0.88],
      [0.6, 0.86],
      [1.4, 0.8],
      [2.0, 0.68],
      [2.36, 0.52],
    ],
    roof: [
      [-1.95, 0.92],
      [-1.2, 1.12],
      [-0.5, 1.27],
      [0.0, 1.27],
      [0.5, 1.1],
      [1.0, 0.82],
    ],
    cabinWidth: 0.76,
    roofWidth: 0.55,
    paintedRoof: true,
    spoiler: "lip",
    stripes: false,
    tail: "bar",
  },
  muscle: {
    length: 2.42,
    wheelFront: 1.5,
    wheelRear: -1.42,
    wheelRadius: 0.37,
    ground: 0.18,
    width: [
      [-2.42, 0.92],
      [-1.4, 1.02],
      [-0.5, 0.96],
      [0.5, 0.95],
      [1.5, 1.0],
      [2.2, 0.96],
      [2.42, 0.88],
    ],
    deck: [
      [-2.42, 0.98],
      [-1.7, 1.02],
      [-0.7, 0.94],
      [0.6, 0.95],
      [1.5, 0.92],
      [2.2, 0.86],
      [2.42, 0.76],
    ],
    roof: [
      [-1.85, 0.98],
      [-1.1, 1.25],
      [-0.5, 1.36],
      [0.0, 1.36],
      [0.42, 1.2],
      [0.85, 0.92],
    ],
    cabinWidth: 0.79,
    roofWidth: 0.6,
    paintedRoof: true,
    spoiler: "lip",
    stripes: true,
    tail: "blocks",
  },
  tuner: {
    length: 2.22,
    wheelFront: 1.34,
    wheelRear: -1.32,
    wheelRadius: 0.34,
    ground: 0.14,
    width: [
      [-2.22, 0.86],
      [-1.32, 0.98],
      [-0.5, 0.9],
      [0.4, 0.89],
      [1.34, 0.97],
      [1.9, 0.88],
      [2.22, 0.74],
    ],
    deck: [
      [-2.22, 0.94],
      [-1.6, 0.97],
      [-0.6, 0.86],
      [0.6, 0.84],
      [1.3, 0.77],
      [1.9, 0.65],
      [2.22, 0.5],
    ],
    roof: [
      [-1.75, 0.94],
      [-1.1, 1.17],
      [-0.5, 1.28],
      [0.0, 1.28],
      [0.5, 1.12],
      [1.05, 0.8],
    ],
    cabinWidth: 0.74,
    roofWidth: 0.56,
    paintedRoof: true,
    spoiler: "wing",
    stripes: false,
    tail: "rings",
  },
};

/** Smooth value from a list of [position, value] keys. */
function evaluate(curve: Curve, at: number) {
  if (at <= curve[0][0]) return curve[0][1];
  const last = curve[curve.length - 1];
  if (at >= last[0]) return last[1];
  let i = 0;
  while (at > curve[i + 1][0]) i += 1;
  const [x0, y0] = curve[i];
  const [x1, y1] = curve[i + 1];
  const before = curve[i - 1] ?? curve[i];
  const after = curve[i + 2] ?? curve[i + 1];
  const span = x1 - x0;
  const slope0 = ((y1 - before[1]) / (x1 - before[0])) * span;
  const slope1 = ((after[1] - y0) / (after[0] - x0)) * span;
  const t = (at - x0) / span;
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * y0 +
    (t3 - 2 * t2 + t) * slope0 +
    (-2 * t3 + 3 * t2) * y1 +
    (t3 - t2) * slope1
  );
}

/** Skins a row of cross sections. Each section lists [x, y] from right to left. */
function loft(
  sections: Array<{ z: number; ring: Array<[number, number]> }>,
  capped: boolean,
) {
  const ringSize = sections[0].ring.length;
  const positions: number[] = [];
  const indices: number[] = [];
  for (const { z, ring } of sections)
    for (const [x, y] of ring) positions.push(x, y, z);

  for (let s = 0; s < sections.length - 1; s += 1) {
    for (let r = 0; r < ringSize - 1; r += 1) {
      const a = s * ringSize + r;
      const b = a + 1;
      const c = a + ringSize;
      indices.push(a, b, c, b, c + 1, c);
    }
  }
  if (capped) {
    for (const end of [0, sections.length - 1]) {
      const { z, ring } = sections[end];
      const start = positions.length / 3;
      for (const [x, y] of ring) positions.push(x, y, z);
      for (let r = 1; r < ringSize - 1; r += 1) {
        if (end === 0) indices.push(start, start + r + 1, start + r);
        else indices.push(start, start + r, start + r + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(positions), 3),
  );
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Left half [x, y] points mirrored into a full ring. x is given positive. */
function mirror(half: Array<[number, number]>): Array<[number, number]> {
  const other = half
    .slice(0, -1)
    .reverse()
    .map(([x, y]): [number, number] => [-x, y]);
  return [...half, ...other];
}

function box(
  width: number,
  height: number,
  depth: number,
  x: number,
  y: number,
  z: number,
  rotateX = 0,
) {
  const geometry = new BoxGeometry(width, height, depth);
  if (rotateX) geometry.rotateX(rotateX);
  geometry.translate(x, y, z);
  return geometry;
}

function pipe(radius: number, depth: number, x: number, y: number, z: number) {
  const geometry = new CylinderGeometry(radius, radius, depth, 14);
  geometry.rotateX(Math.PI / 2);
  geometry.translate(x, y, z);
  return geometry;
}

function merge(parts: BufferGeometry[]) {
  const plain = parts.map((part) => {
    const flat = part.index ? part.toNonIndexed() : part;
    flat.deleteAttribute("uv");
    return flat;
  });
  const merged = mergeGeometries(plain);
  if (!merged) throw new Error("Car parts could not be merged");
  parts.forEach((part) => part.dispose());
  plain.forEach((part) => part.dispose());
  return merged;
}

function buildBody(shape: CarShape) {
  const steps = 72;
  const shell = [];
  const under = [];
  const arch = shape.wheelRadius + 0.075;

  for (let i = 0; i <= steps; i += 1) {
    const z = -shape.length + (i / steps) * shape.length * 2;
    const width = evaluate(shape.width, z);
    const deck = evaluate(shape.deck, z);
    // Lift the floor slightly at the nose and more at the diffuser.
    const nose = Math.max(0, (z - shape.length + 0.5) / 0.5);
    const tail = Math.max(0, (-z - shape.length + 0.6) / 0.6);
    const floor = shape.ground + nose * 0.05 + tail * 0.17;
    const nearest = Math.min(
      Math.abs(z - shape.wheelFront),
      Math.abs(z - shape.wheelRear),
    );
    const archTop =
      nearest < arch
        ? shape.wheelRadius + Math.sqrt(arch * arch - nearest * nearest)
        : 0;
    // Fenders swell over the wheels, high enough to clear the arch.
    const swell =
      Math.max(0.03, shape.wheelRadius * 2 + 0.15 - deck) *
      Math.exp(-((nearest / 0.45) ** 2));
    const shoulder = deck + swell;
    const sill = Math.min(Math.max(floor, archTop), shoulder - 0.06);
    const height = shoulder - sill;

    shell.push({
      z,
      ring: mirror([
        [width * 0.965, sill],
        [width * 0.985, sill + height * 0.1],
        [width * 0.965, sill + height * 0.38],
        [width, sill + height * 0.66],
        [width * 0.985, sill + height * 0.84],
        [width * 0.91, sill + height * 0.965],
        [width * 0.76, deck + 0.012 + swell * 0.8],
        [width * 0.4, deck + 0.03],
        [0, deck + 0.036],
      ]),
    });
    under.push({
      z,
      ring: mirror([
        [width * 0.96, sill],
        [0.6, sill],
        [0.6, floor],
        [0, floor],
      ]).map(([x, y]): [number, number] => [-x, y]),
    });
  }
  return { shell: loft(shell, true), under: loft(under, false) };
}

function buildCabin(shape: CarShape, roofOnly: boolean) {
  const first = shape.roof[0][0];
  const last = shape.roof[shape.roof.length - 1][0];
  const peak = Math.max(...shape.roof.map(([, y]) => y));
  const from = roofOnly ? first + 0.62 : first;
  const to = roofOnly ? last - (last - 0) * 0.92 + 0.02 : last;
  const sections = [];

  for (let i = 0; i <= 30; i += 1) {
    const z = from + (i / 30) * (to - from);
    const deck = evaluate(shape.deck, z) - 0.02;
    const roof = Math.max(deck + 0.005, evaluate(shape.roof, z));
    const rise = Math.min(1, (roof - deck) / (peak - deck));
    const lower = shape.cabinWidth * (0.86 + 0.14 * rise);
    const upper = lower + (shape.roofWidth - lower) * rise;
    const lift = roofOnly ? 0.012 : 0;
    sections.push({
      z,
      ring: roofOnly
        ? mirror([
            [upper * 1.06, roof - 0.045],
            [upper * 0.9, roof + lift * 0.6],
            [upper * 0.5, roof + 0.02 + lift],
            [0, roof + 0.026 + lift],
          ])
        : mirror([
            [lower, deck],
            [lower * 0.97 + upper * 0.03, deck + (roof - deck) * 0.3],
            [upper * 1.05, roof - (roof - deck) * 0.14],
            [upper * 0.86, roof],
            [upper * 0.45, roof + 0.02],
            [0, roof + 0.026],
          ]),
    });
  }
  return loft(sections, false);
}

function buildStripes(shape: CarShape) {
  const parts = [-0.2, 0.2].map((centre) => {
    const sections = [];
    for (let i = 0; i <= 50; i += 1) {
      const z = -shape.length + 0.02 + (i / 50) * (shape.length * 2 - 0.04);
      const deck = evaluate(shape.deck, z) + 0.052;
      const roof = evaluate(shape.roof, z) + 0.044;
      const onCabin =
        z > shape.roof[0][0] && z < shape.roof[shape.roof.length - 1][0];
      const y = onCabin ? Math.max(deck, roof) : deck;
      sections.push({
        z,
        ring: [
          [centre + 0.13, y],
          [centre - 0.13, y],
        ] as Array<[number, number]>,
      });
    }
    return loft(sections, false);
  });
  return merge(parts);
}

function buildWheel(radius: number) {
  const rubber = new Color(0x0b0c0e);
  const metal = new Color(0xb9bec8);
  const dark = new Color(0x1b1d22);
  const parts: Array<[BufferGeometry, Color]> = [];
  const tube = radius * 0.24;

  const tyre = new TorusGeometry(radius - tube, tube, 12, 32);
  tyre.scale(1, 1, 1.35);
  parts.push([tyre, rubber]);
  const tread = new CylinderGeometry(radius, radius, 0.2, 32, 1, true);
  tread.rotateX(Math.PI / 2);
  parts.push([tread, rubber]);
  const disc = new CylinderGeometry(radius * 0.62, radius * 0.62, 0.06, 24);
  disc.rotateX(Math.PI / 2);
  parts.push([disc, dark]);
  for (const side of [-1, 1]) {
    const lip = new TorusGeometry(radius * 0.67, 0.017, 8, 32);
    lip.translate(0, 0, side * 0.11);
    parts.push([lip, metal]);
    for (let i = 0; i < 10; i += 1) {
      const pair = Math.floor(i / 2) * ((Math.PI * 2) / 5) + (i % 2) * 0.3;
      const spoke = new BoxGeometry(0.032, radius * 0.62, 0.03);
      spoke.translate(0, radius * 0.34, side * 0.105);
      spoke.rotateZ(pair);
      parts.push([spoke, metal]);
    }
    const hub = new CylinderGeometry(0.05, 0.05, 0.05, 12);
    hub.rotateX(Math.PI / 2);
    hub.translate(0, 0, side * 0.1);
    parts.push([hub, metal]);
  }

  const coloured = parts.map(([geometry, color]) => {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    flat.deleteAttribute("uv");
    const count = flat.getAttribute("position").count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) color.toArray(colors, i * 3);
    flat.setAttribute("color", new BufferAttribute(colors, 3));
    return flat;
  });
  const merged = mergeGeometries(coloured);
  if (!merged) throw new Error("Wheel parts could not be merged");
  coloured.forEach((part) => part.dispose());
  // The axle runs along x.
  merged.rotateY(Math.PI / 2);
  return merged;
}

export type CarModel = {
  group: Group;
  update: (state: {
    steer: number;
    travelled: number;
    braking: boolean;
    nitro: boolean;
    lean: number;
    squat: number;
    time: number;
    /** False hides the headlight glow, which must not shine through the body. */
    frontVisible: boolean;
  }) => void;
  setPaint: (color: number) => void;
};

type CarModelOptions = {
  shape: CarDefinition["shape"];
  color: number;
  /** The player's car gets layered paint; rivals use a cheaper material. */
  detailed: boolean;
  night: boolean;
  glow: Texture;
  contact: Texture;
};

export function createCarModel(options: CarModelOptions): CarModel {
  const shape = SHAPES[options.shape];
  const group = new Group();
  const body = new Group();
  group.add(body);
  const add = (
    geometry: BufferGeometry,
    material: Material,
    shadow = false,
  ) => {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = shadow;
    body.add(mesh);
    return mesh;
  };

  const paint = options.detailed
    ? new MeshPhysicalMaterial({
        color: options.color,
        metalness: 0.55,
        roughness: 0.36,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.25,
      })
    : new MeshStandardMaterial({
        color: options.color,
        metalness: 0.5,
        roughness: 0.25,
        envMapIntensity: 1.2,
      });
  const trim = new MeshStandardMaterial({
    color: 0x0d0f13,
    metalness: 0.4,
    roughness: 0.5,
    side: DoubleSide,
  });
  const glass = new MeshStandardMaterial({
    color: 0x05070b,
    metalness: 0.85,
    roughness: 0.06,
    envMapIntensity: 1.4,
  });
  const headlight = new MeshBasicMaterial({ color: 0xf4faff });
  const tailColor = new Color(0xff1226);
  const taillight = new MeshBasicMaterial({ color: tailColor });

  const { shell, under } = buildBody(shape);
  const paintParts = [shell];
  if (shape.paintedRoof) paintParts.push(buildCabin(shape, true));
  const front = shape.length;
  const rear = -shape.length;
  const rearDeck = evaluate(shape.deck, rear);
  const noseDeck = evaluate(shape.deck, front);
  const rearWidth = evaluate(shape.width, rear);
  const noseWidth = evaluate(shape.width, front);

  for (const side of [-1, 1]) {
    // Mirrors.
    const z = shape.roof[shape.roof.length - 1][0] - 0.42;
    const y = evaluate(shape.deck, z) + 0.14;
    paintParts.push(
      box(0.3, 0.09, 0.13, side * (shape.cabinWidth + 0.1), y - 0.02, z),
    );
  }
  const trimParts: BufferGeometry[] = [
    under,
    // Splitter, side skirts, diffuser, grille, and rear panel.
    box(noseWidth * 2 + 0.24, 0.03, 0.46, 0, shape.ground + 0.02, front - 0.17),
    box(
      0.05,
      0.07,
      shape.wheelFront - shape.wheelRear - 1,
      0.93,
      shape.ground + 0.05,
      0,
    ),
    box(
      0.05,
      0.07,
      shape.wheelFront - shape.wheelRear - 1,
      -0.93,
      shape.ground + 0.05,
      0,
    ),
    box(
      noseWidth * 1.35,
      (noseDeck - shape.ground) * 0.42,
      0.05,
      0,
      shape.ground + (noseDeck - shape.ground) * 0.33,
      front,
    ),
    box(
      rearWidth * 1.72,
      (rearDeck - 0.3) * 0.36,
      0.05,
      0,
      rearDeck - 0.22,
      rear,
    ),
    box(rearWidth * 1.3, 0.16, 0.1, 0, 0.34, rear + 0.02),
  ];
  for (let i = -2; i <= 2; i += 1)
    trimParts.push(box(0.025, 0.16, 0.34, i * 0.24, 0.29, rear + 0.1));
  for (const x of options.shape === "hyper" ? [-0.12, 0.12] : [-0.52, 0.52])
    trimParts.push(
      pipe(
        0.065,
        0.16,
        x,
        options.shape === "hyper" ? 0.52 : 0.34,
        rear - 0.03,
      ),
    );

  if (shape.spoiler === "wing") {
    const wingY = rearDeck + (options.shape === "hyper" ? 0.22 : 0.3);
    trimParts.push(
      box(1.72, 0.03, 0.34, 0, wingY, rear + 0.24, -0.12),
      box(0.03, 0.18, 0.4, 0.86, wingY, rear + 0.24),
      box(0.03, 0.18, 0.4, -0.86, wingY, rear + 0.24),
      box(
        0.035,
        wingY - rearDeck,
        0.16,
        0.48,
        (wingY + rearDeck) / 2,
        rear + 0.28,
      ),
      box(
        0.035,
        wingY - rearDeck,
        0.16,
        -0.48,
        (wingY + rearDeck) / 2,
        rear + 0.28,
      ),
    );
  } else if (shape.spoiler === "lip") {
    paintParts.push(
      box(rearWidth * 1.72, 0.05, 0.2, 0, rearDeck + 0.055, rear + 0.1, 0.2),
    );
  }

  const paintedBody = add(merge(paintParts), paint, true);
  add(buildCabin(shape, false), glass, true);
  add(merge(trimParts), trim);

  const headParts: BufferGeometry[] = [];
  const headZ = front - 0.24;
  const headX = evaluate(shape.width, headZ) * 0.76;
  const headY = evaluate(shape.deck, headZ);
  for (const side of [-1, 1]) {
    const strip = box(0.34, 0.045, 0.1, 0, 0, 0, 0.35);
    strip.rotateY(side * 0.5);
    strip.translate(side * headX, headY + 0.008, headZ + 0.05);
    headParts.push(strip);
    const lower = box(
      0.05,
      0.13,
      0.05,
      side * noseWidth * 0.86,
      shape.ground + 0.16,
      front - 0.02,
    );
    headParts.push(lower);
  }
  add(merge(headParts), headlight);

  const tailParts: BufferGeometry[] = [];
  const tailY = rearDeck - 0.15;
  if (shape.tail === "bar") {
    tailParts.push(box(rearWidth * 1.66, 0.035, 0.04, 0, tailY, rear - 0.025));
    for (const side of [-1, 1])
      tailParts.push(
        box(
          0.3,
          0.09,
          0.04,
          side * rearWidth * 0.68,
          tailY - 0.02,
          rear - 0.025,
        ),
      );
  } else if (shape.tail === "blocks") {
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i += 1)
        tailParts.push(
          box(
            0.15,
            0.13,
            0.04,
            side * (0.36 + i * 0.19),
            tailY - 0.02,
            rear - 0.025,
          ),
        );
  } else {
    for (const side of [-1, 1])
      for (const x of [0.42, 0.66]) {
        const ring = new TorusGeometry(0.062, 0.024, 8, 22);
        ring.translate(side * x, tailY - 0.03, rear - 0.03);
        tailParts.push(ring);
      }
  }
  add(merge(tailParts), taillight);
  if (shape.stripes)
    add(
      buildStripes(shape),
      new MeshStandardMaterial({
        color: 0x0c0d10,
        roughness: 0.35,
        metalness: 0.2,
      }),
    );

  // Wheels: front pair steers, all four spin.
  const wheelGeometry = buildWheel(shape.wheelRadius);
  const wheelMaterial = new MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.55,
    roughness: 0.42,
  });
  const wheels = [
    [0.84, shape.wheelFront],
    [-0.84, shape.wheelFront],
    [0.85, shape.wheelRear],
    [-0.85, shape.wheelRear],
  ].map(([x, z]) => {
    const mesh = new Mesh(wheelGeometry, wheelMaterial);
    mesh.position.set(x, shape.wheelRadius, z);
    mesh.rotation.order = "YXZ";
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  });

  // Soft contact shadow: always present, even with shadow maps off.
  const contact = new Mesh(
    new PlaneGeometry(3.6, 6.4),
    new MeshBasicMaterial({
      map: options.contact,
      color: 0x000000,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.05;
  group.add(contact);

  const glowSprite = (
    color: number,
    x: number,
    y: number,
    z: number,
    size: number,
  ) => {
    const sprite = new Sprite(
      new SpriteMaterial({
        map: options.glow,
        color,
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    );
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(size);
    body.add(sprite);
    return sprite;
  };
  const tailGlows = [-1, 1].map((side) =>
    glowSprite(0xff1a30, side * rearWidth * 0.7, tailY, rear - 0.12, 1),
  );
  const headGlows = options.night
    ? [-1, 1].map((side) =>
        glowSprite(0xcfe4ff, side * headX, headY, headZ + 0.2, 1.3),
      )
    : [];

  // Nitro flames.
  const flameMaterial = new MeshBasicMaterial({
    color: 0x3aa0ff,
    transparent: true,
    opacity: 0.85,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  const coreMaterial = new MeshBasicMaterial({
    color: 0xe8f6ff,
    transparent: true,
    opacity: 0.9,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  const flames = new Group();
  const exhaustX = options.shape === "hyper" ? 0.12 : 0.52;
  const exhaustY = options.shape === "hyper" ? 0.52 : 0.34;
  for (const side of [-1, 1]) {
    for (const [radius, length, material] of [
      [0.12, 1.5, flameMaterial],
      [0.06, 0.8, coreMaterial],
    ] as const) {
      const cone = new ConeGeometry(radius, length, 12, 1, true);
      cone.rotateX(-Math.PI / 2);
      cone.translate(side * exhaustX, exhaustY, -length / 2);
      flames.add(new Mesh(cone, material));
    }
  }
  flames.position.z = rear - 0.1;
  flames.visible = false;
  body.add(flames);
  const nitroGlow = glowSprite(0x3aa0ff, 0, 0.72, rear - 0.35, 2.3);
  nitroGlow.visible = false;

  return {
    group,
    setPaint(color) {
      (paintedBody.material as MeshStandardMaterial).color.setHex(color);
    },
    update(state) {
      wheels.forEach((wheel, index) => {
        wheel.rotation.x =
          (state.travelled / shape.wheelRadius) % (Math.PI * 2);
        if (index < 2) wheel.rotation.y = -state.steer * 0.42;
      });
      body.rotation.z = state.lean;
      body.rotation.x = state.squat;
      taillight.color.copy(tailColor).multiplyScalar(state.braking ? 1.6 : 0.6);
      const base = options.night ? 0.95 : 0.35;
      tailGlows.forEach((sprite) =>
        sprite.scale.setScalar(state.braking ? 1.9 : base),
      );
      headGlows.forEach((sprite) => {
        sprite.visible = state.frontVisible;
      });
      flames.visible = state.nitro;
      nitroGlow.visible = state.nitro;
      if (state.nitro)
        flames.scale.set(
          1,
          1,
          0.75 + Math.abs(Math.sin(state.time * 47)) * 0.5,
        );
    },
  };
}

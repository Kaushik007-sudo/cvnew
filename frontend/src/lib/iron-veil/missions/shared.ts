import type { LevelBuilder } from "../builder";
import type { TerrainShape } from "../level";

function hash(i: number, j: number) {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Smooth noise from -1 to 1. */
export function noise(x: number, z: number) {
  const i = Math.floor(x);
  const j = Math.floor(z);
  const u = (x - i) ** 2 * (3 - 2 * (x - i));
  const v = (z - j) ** 2 * (3 - 2 * (z - j));
  const top = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * u;
  const bottom = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * u;
  return (top + (bottom - top) * v) * 2 - 1;
}

export function hills(x: number, z: number, scale: number, height: number) {
  return (
    (noise(x / scale, z / scale) +
      noise(x / (scale * 0.47) + 9, z / (scale * 0.47) - 4) * 0.45 +
      noise(x / (scale * 0.2) - 3, z / (scale * 0.2) + 7) * 0.16) *
    height
  );
}

export function smooth(low: number, high: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return t * t * (3 - 2 * t);
}

/** Distance to a rectangle, 0 inside it. */
export function rectDistance(
  x: number,
  z: number,
  rect: [x0: number, z0: number, x1: number, z1: number],
) {
  return Math.hypot(
    Math.max(rect[0] - x, 0, x - rect[2]),
    Math.max(rect[1] - z, 0, z - rect[3]),
  );
}

export function pathDistance(
  x: number,
  z: number,
  points: Array<[number, number]>,
) {
  let best = Infinity;
  for (let k = 0; k < points.length - 1; k += 1) {
    const [ax, az] = points[k];
    const [bx, bz] = points[k + 1];
    const length = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
    const t = Math.min(
      1,
      Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / length),
    );
    best = Math.min(
      best,
      Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t),
    );
  }
  return best;
}

export type GroundPlan = {
  half: number;
  /** Natural ground before anything is levelled. */
  base: (x: number, z: number) => number;
  pads?: Array<{
    rect: [number, number, number, number];
    y: number;
    blend: number;
  }>;
  roads?: Array<{
    points: Array<[number, number]>;
    width: number;
    blend: number;
    /** Height along the road. Follows the ground when missing. */
    y?: (x: number, z: number) => number;
  }>;
  /** Cuts, such as a river bed or a ditch. */
  cuts?: Array<{
    points: Array<[number, number]>;
    width: number;
    bank: number;
    bottom: number;
  }>;
  holes?: TerrainShape["holes"];
  water?: { level: number; points: Array<[number, number]>; width: number };
  /** Mountains rise at the rim of the map. */
  rim?: { from: number; height: number };
};

export function terrainFrom(plan: GroundPlan): TerrainShape {
  const height = (x: number, z: number) => {
    let y = plan.base(x, z);
    if (plan.rim) {
      const edge = Math.max(Math.abs(x), Math.abs(z));
      y +=
        smooth(plan.rim.from, plan.half, edge) *
        plan.rim.height *
        (0.75 + 0.35 * noise(x / 23, z / 23));
    }
    for (const road of plan.roads ?? []) {
      const distance = pathDistance(x, z, road.points);
      const mix =
        1 - smooth(road.width / 2, road.width / 2 + road.blend, distance);
      if (mix > 0) y += ((road.y ? road.y(x, z) : y * 0.6) - y) * mix;
    }
    for (const pad of plan.pads ?? []) {
      const mix = 1 - smooth(0.5, pad.blend, rectDistance(x, z, pad.rect));
      y += (pad.y - y) * mix;
    }
    for (const cut of plan.cuts ?? []) {
      const distance = pathDistance(x, z, cut.points);
      const mix = 1 - smooth(cut.width / 2, cut.width / 2 + cut.bank, distance);
      if (mix > 0) y = Math.min(y, y + (cut.bottom - y) * mix);
    }
    return y;
  };
  const { water } = plan;
  return {
    half: plan.half,
    height,
    holes: plan.holes ?? [],
    water: water && {
      level: water.level,
      inside: (x, z) => pathDistance(x, z, water.points) < water.width / 2,
    },
  };
}

/** Beds, lockers, and a table for a row of sleeping places. */
export function furnishBarracks(
  build: LevelBuilder,
  x: number,
  z: number,
  length: number,
  depth: number,
  y = 0.1,
) {
  const rows = Math.floor((length - 3) / 2.3);
  for (let k = 0; k < rows; k += 1) {
    const at = x - length / 2 + 2 + k * 2.3;
    build.prop("bunk", at, z - depth / 2 + 1.45, { y });
    if (k % 2 === 0) build.prop("locker", at + 1.1, z - depth / 2 + 0.6, { y });
    if (Math.abs(at - x) > 1.6) {
      build.prop("bunk", at, z + depth / 2 - 1.45, { y, turn: 2 });
      if (k % 2 === 1)
        build.prop("locker", at + 1.1, z + depth / 2 - 0.6, { y, turn: 2 });
    }
  }
  for (let k = -1; k <= 1; k += 1)
    build.ceilingLamp(x + (k * length) / 3.2, y + 2.95, z, 8);
}

export function furnishOffice(
  build: LevelBuilder,
  x: number,
  z: number,
  turn: number,
  y: number,
) {
  const [fx, fz] = [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ][((turn % 4) + 4) % 4];
  build.prop("desk", x, z, { y, turn });
  build.prop("officeChair", x - fx * 0.85, z - fz * 0.85, { y, turn });
}

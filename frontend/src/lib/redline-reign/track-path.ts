import { CatmullRomCurve3, Vector3 } from "three";
import type { TrackDefinition } from "./config";

const SAMPLE_SPACING = 3;
const SMOOTHING_PASSES = 60;

/** Evenly spaced samples of a closed track, used by physics and rendering. */
export type TrackPath = {
  count: number;
  length: number;
  spacing: number;
  halfWidth: number;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  /** Unit tangent on the ground plane. */
  tx: Float32Array;
  tz: Float32Array;
  /** Signed curvature in 1/m. Positive bends right. */
  curvature: Float32Array;
  /** Cross slope: height change per metre to the right. */
  bank: Float32Array;
};

export type PathPoint = {
  x: number;
  y: number;
  z: number;
  /** Heading of the road: forward is (sin h, cos h). */
  heading: number;
  curvature: number;
  bank: number;
  slope: number;
};

function smoothClosed(values: Float32Array, passes: number) {
  const count = values.length;
  let current = values;
  for (let pass = 0; pass < passes; pass += 1) {
    const next = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      const before = current[(i - 1 + count) % count];
      const after = current[(i + 1) % count];
      next[i] = (before + current[i] * 2 + after) / 4;
    }
    current = next;
  }
  return current;
}

export function wrap(value: number, size: number) {
  return ((value % size) + size) % size;
}

export function angleDifference(from: number, to: number) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

export function buildTrackPath(definition: TrackDefinition): TrackPath {
  const sample = (points: Vector3[]) => {
    const curve = new CatmullRomCurve3(points, true, "centripetal");
    curve.arcLengthDivisions = 4000;
    const count = Math.round(curve.getLength() / SAMPLE_SPACING);
    return curve.getSpacedPoints(count).slice(0, count);
  };

  // Smoothing rounds off tight kinks; the second pass restores even spacing.
  const rough = sample(
    definition.points.map(([x, z, y]) => new Vector3(x, y, z)),
  );
  const sx = smoothClosed(
    Float32Array.from(rough, (p) => p.x),
    SMOOTHING_PASSES,
  );
  const sy = smoothClosed(
    Float32Array.from(rough, (p) => p.y),
    400,
  );
  const sz = smoothClosed(
    Float32Array.from(rough, (p) => p.z),
    SMOOTHING_PASSES,
  );
  const points = sample(Array.from(sx, (x, i) => new Vector3(x, sy[i], sz[i])));

  const count = points.length;
  const x = Float32Array.from(points, (p) => p.x);
  const y = Float32Array.from(points, (p) => p.y);
  const z = Float32Array.from(points, (p) => p.z);
  const tx = new Float32Array(count);
  const tz = new Float32Array(count);
  let length = 0;

  for (let i = 0; i < count; i += 1) {
    const before = (i - 1 + count) % count;
    const after = (i + 1) % count;
    const dx = x[after] - x[before];
    const dz = z[after] - z[before];
    const size = Math.hypot(dx, dz) || 1;
    tx[i] = dx / size;
    tz[i] = dz / size;
    length += Math.hypot(x[after] - x[i], z[after] - z[i]);
  }

  const spacing = length / count;
  const rawCurvature = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const before = (i - 1 + count) % count;
    const after = (i + 1) % count;
    const turn = angleDifference(
      Math.atan2(tx[before], tz[before]),
      Math.atan2(tx[after], tz[after]),
    );
    rawCurvature[i] = -turn / (2 * spacing);
  }
  const curvature = smoothClosed(rawCurvature, 12);
  // Lean into the corner: the inside edge sits lower than the outside.
  const bank = smoothClosed(
    curvature.map((value) => Math.max(-0.09, Math.min(0.09, -value * 7))),
    40,
  );

  // Put the start line on the straightest stretch so the grid lines up.
  const start = findStraightestIndex(curvature, spacing);
  const fromStart = (values: Float32Array) =>
    values.map((_, i) => values[(i + start) % count]);

  return {
    count,
    length,
    spacing,
    halfWidth: definition.roadHalfWidth,
    x: fromStart(x),
    y: fromStart(y),
    z: fromStart(z),
    tx: fromStart(tx),
    tz: fromStart(tz),
    curvature: fromStart(curvature),
    bank: fromStart(bank),
  };
}

function findStraightestIndex(curvature: Float32Array, spacing: number) {
  const count = curvature.length;
  const behind = Math.round(70 / spacing);
  const ahead = Math.round(130 / spacing);
  let best = 0;
  let bestBend = Infinity;
  for (let i = 0; i < count; i += 1) {
    let bend = 0;
    for (let offset = -behind; offset <= ahead; offset += 1)
      bend += Math.abs(curvature[(i + offset + count) % count]);
    if (bend < bestBend) {
      bestBend = bend;
      best = i;
    }
  }
  return best;
}

export function createPathPoint(): PathPoint {
  return { x: 0, y: 0, z: 0, heading: 0, curvature: 0, bank: 0, slope: 0 };
}

/** Interpolated centre-line data at a distance along the lap. */
export function samplePath(
  path: TrackPath,
  distance: number,
  target: PathPoint,
): PathPoint {
  const position = wrap(distance, path.length) / path.spacing;
  const i = Math.floor(position) % path.count;
  const j = (i + 1) % path.count;
  const t = position - Math.floor(position);
  const lerp = (values: Float32Array) =>
    values[i] + (values[j] - values[i]) * t;

  target.x = lerp(path.x);
  target.y = lerp(path.y);
  target.z = lerp(path.z);
  target.heading = Math.atan2(lerp(path.tx), lerp(path.tz));
  target.curvature = lerp(path.curvature);
  target.bank = lerp(path.bank);
  target.slope = (path.y[j] - path.y[i]) / path.spacing;
  return target;
}

/** Closest sample to a world position, searching near a known index. */
export function nearestIndex(
  path: TrackPath,
  x: number,
  z: number,
  from: number,
  reach = 14,
) {
  let best = from;
  let bestDistance = Infinity;
  for (let offset = -reach; offset <= reach; offset += 1) {
    const i = (from + offset + path.count) % path.count;
    const distance = (path.x[i] - x) ** 2 + (path.z[i] - z) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  }
  return best;
}

/** Highest safe speed at each sample, including the braking needed before it. */
export function buildSpeedProfile(
  path: TrackPath,
  grip: number,
  braking: number,
  topSpeed: number,
) {
  const speeds = Float32Array.from(path.curvature, (value) =>
    Math.min(topSpeed, Math.sqrt(grip / Math.max(1e-5, Math.abs(value)))),
  );
  for (let step = path.count * 2 - 1; step >= 0; step -= 1) {
    const i = step % path.count;
    const next = speeds[(i + 1) % path.count];
    speeds[i] = Math.min(
      speeds[i],
      Math.sqrt(next * next + 2 * braking * path.spacing),
    );
  }
  return speeds;
}

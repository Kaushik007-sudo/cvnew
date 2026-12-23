import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Euler,
  Matrix4,
  Quaternion,
  Vector3,
} from "three";
import type { MaterialId } from "../level";

/** "plain" has no texture: small painted, rubber, and steel parts. */
export type LookId = MaterialId | "plain";

export type Surface = {
  /** 0 to 1. */
  rough?: number;
  metal?: number;
  /** Chamfer in metres. */
  bevel?: number;
};

export type Vec2 = [number, number];

type Bucket = {
  position: number[];
  normal: number[];
  uv: number[];
  color: number[];
  surf: number[];
  index: number[];
};

const DEFAULTS: Partial<Record<LookId, [rough: number, metal: number]>> = {
  metal: [0.55, 0.15],
  corrugated: [0.55, 0.25],
  wood: [0.85, 0],
  glass: [0.06, 0],
  plain: [0.6, 0],
  sandbag: [0.98, 0],
  tiles: [0.4, 0],
};

const color = new Color();
const a = new Vector3();
const b = new Vector3();
const c = new Vector3();
const n = new Vector3();

/** Metres that one texture tile covers. */
export const TILE: Record<LookId, number> = {
  concrete: 3.2,
  plaster: 3,
  brick: 1.7,
  corrugated: 1.6,
  metal: 1.6,
  asphalt: 4,
  slab: 4,
  tiles: 2.4,
  wood: 1.5,
  roof: 3,
  glass: 1,
  mesh: 1,
  sandbag: 0.5,
  glow: 1,
  plain: 1,
};

/** Collects simple solids into one mesh per material. */
export class Kit {
  readonly buckets = new Map<LookId, Bucket>();
  private matrix = new Matrix4();

  private bucket(look: LookId) {
    let bucket = this.buckets.get(look);
    if (!bucket) {
      bucket = {
        position: [],
        normal: [],
        uv: [],
        color: [],
        surf: [],
        index: [],
      };
      this.buckets.set(look, bucket);
    }
    return bucket;
  }

  count(look: LookId) {
    return (this.buckets.get(look)?.position.length ?? 0) / 3;
  }

  /** Runs `draw` in a moved and turned frame. Angles are in radians, in XYZ order. */
  at(
    x: number,
    y: number,
    z: number,
    turn: [number, number, number],
    draw: () => void,
    scale = 1,
  ) {
    const before = this.matrix;
    this.matrix = before
      .clone()
      .multiply(
        new Matrix4().compose(
          new Vector3(x, y, z),
          new Quaternion().setFromEuler(new Euler(...turn, "YXZ")),
          new Vector3(scale, scale, scale),
        ),
      );
    draw();
    this.matrix = before;
  }

  /** One flat polygon, counter-clockwise from the front. */
  face(
    look: LookId,
    tint: number,
    points: Array<[number, number, number]>,
    surface: Surface = {},
    normals?: Array<[number, number, number]>,
  ) {
    const bucket = this.bucket(look);
    const base = bucket.position.length / 3;
    a.fromArray(points[0]);
    b.fromArray(points[1]);
    c.fromArray(points[2]);
    n.crossVectors(b.clone().sub(a), c.clone().sub(a));
    if (points.length > 3) {
      // Newell's method copes with slivers.
      n.set(0, 0, 0);
      for (let i = 0; i < points.length; i += 1) {
        const p = points[i];
        const q = points[(i + 1) % points.length];
        n.x += (p[1] - q[1]) * (p[2] + q[2]);
        n.y += (p[2] - q[2]) * (p[0] + q[0]);
        n.z += (p[0] - q[0]) * (p[1] + q[1]);
      }
    }
    if (n.lengthSq() < 1e-16) return;
    n.normalize();
    const ax = Math.abs(n.x);
    const ay = Math.abs(n.y);
    const az = Math.abs(n.z);
    const tile = TILE[look];
    color.setHex(tint);
    const [rough, metal] = DEFAULTS[look] ?? [0.9, 0];
    const world = n.clone().transformDirection(this.matrix);
    points.forEach((point, i) => {
      const [x, y, z] = point;
      a.set(x, y, z).applyMatrix4(this.matrix);
      bucket.position.push(a.x, a.y, a.z);
      if (normals) {
        b.fromArray(normals[i]).transformDirection(this.matrix);
        bucket.normal.push(b.x, b.y, b.z);
      } else bucket.normal.push(world.x, world.y, world.z);
      if (ay >= ax && ay >= az) bucket.uv.push(x / tile, z / tile);
      else if (ax >= az) bucket.uv.push(z / tile, y / tile);
      else bucket.uv.push(x / tile, y / tile);
      bucket.color.push(color.r, color.g, color.b);
      bucket.surf.push(surface.rough ?? rough, surface.metal ?? metal);
    });
    for (let i = 1; i < points.length - 1; i += 1)
      bucket.index.push(base, base + i, base + i + 1);
  }

  /** Box by its centre. */
  box(
    look: LookId,
    tint: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    surface: Surface = {},
  ) {
    const bevel = Math.min(surface.bevel ?? 0, w * 0.48, h * 0.48, d * 0.48);
    const X = w / 2;
    const Y = h / 2;
    const Z = d / 2;
    const add = (points: Array<[number, number, number]>) =>
      this.face(
        look,
        tint,
        points.map(([p, q, r]) => [x + p, y + q, z + r]),
        surface,
      );
    const x1 = X - bevel;
    const y1 = Y - bevel;
    const z1 = Z - bevel;
    add([
      [X, -y1, z1],
      [X, -y1, -z1],
      [X, y1, -z1],
      [X, y1, z1],
    ]);
    add([
      [-X, -y1, -z1],
      [-X, -y1, z1],
      [-X, y1, z1],
      [-X, y1, -z1],
    ]);
    add([
      [-x1, Y, z1],
      [x1, Y, z1],
      [x1, Y, -z1],
      [-x1, Y, -z1],
    ]);
    add([
      [-x1, -Y, -z1],
      [x1, -Y, -z1],
      [x1, -Y, z1],
      [-x1, -Y, z1],
    ]);
    add([
      [-x1, -y1, Z],
      [x1, -y1, Z],
      [x1, y1, Z],
      [-x1, y1, Z],
    ]);
    add([
      [x1, -y1, -Z],
      [-x1, -y1, -Z],
      [-x1, y1, -Z],
      [x1, y1, -Z],
    ]);
    if (bevel < 1e-4) return;
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        const flip = (points: Array<[number, number, number]>) =>
          add(s * t > 0 ? points : points.reverse());
        flip([
          [s * X, t * y1, z1],
          [s * X, t * y1, -z1],
          [s * x1, t * Y, -z1],
          [s * x1, t * Y, z1],
        ]);
        flip(
          [
            [-x1, s * Y, t * z1],
            [x1, s * Y, t * z1],
            [x1, s * y1, t * Z],
            [-x1, s * y1, t * Z],
          ].reverse() as Array<[number, number, number]>,
        );
        flip([
          [s * X, -y1, t * z1],
          [s * X, y1, t * z1],
          [s * x1, y1, t * Z],
          [s * x1, -y1, t * Z],
        ]);
        for (const u of [-1, 1]) {
          const corner: Array<[number, number, number]> = [
            [s * X, t * y1, u * z1],
            [s * x1, t * Y, u * z1],
            [s * x1, t * y1, u * Z],
          ];
          add(s * t * u > 0 ? corner : corner.reverse());
        }
      }
  }

  /** Cylinder or cone by its centre. The axis is the direction from r0 to r1. */
  cylinder(
    look: LookId,
    tint: number,
    x: number,
    y: number,
    z: number,
    r0: number,
    r1: number,
    length: number,
    axis: "x" | "y" | "z" = "y",
    sides = 12,
    surface: Surface & { open?: boolean } = {},
  ) {
    const turn: [number, number, number] =
      axis === "y"
        ? [0, 0, 0]
        : axis === "z"
          ? [Math.PI / 2, 0, 0]
          : [0, 0, -Math.PI / 2];
    this.at(x, y, z, turn, () => {
      const h = length / 2;
      const slope = (r0 - r1) / length;
      const ring = (k: number): [number, number] => {
        const angle = (k / sides) * Math.PI * 2;
        return [Math.sin(angle), Math.cos(angle)];
      };
      const top: Array<[number, number, number]> = [];
      const bottom: Array<[number, number, number]> = [];
      for (let k = 0; k < sides; k += 1) {
        const [s0, c0] = ring(k);
        const [s1, c1] = ring(k + 1);
        this.face(
          look,
          tint,
          [
            [s0 * r0, -h, c0 * r0],
            [s1 * r0, -h, c1 * r0],
            [s1 * r1, h, c1 * r1],
            [s0 * r1, h, c0 * r1],
          ],
          surface,
          [
            [s0, slope, c0],
            [s1, slope, c1],
            [s1, slope, c1],
            [s0, slope, c0],
          ],
        );
        top.push([s0 * r1, h, c0 * r1]);
        bottom.unshift([s0 * r0, -h, c0 * r0]);
      }
      if (surface.open) return;
      if (r1 > 1e-4) this.face(look, tint, top, surface);
      if (r0 > 1e-4) this.face(look, tint, bottom, surface);
    });
  }

  /** Round bar through the given points. */
  rod(
    look: LookId,
    tint: number,
    points: Array<[number, number, number]>,
    radius: number,
    sides = 6,
    surface: Surface = {},
  ) {
    for (let k = 0; k < points.length - 1; k += 1) {
      const p = new Vector3(...points[k]);
      const q = new Vector3(...points[k + 1]);
      const length = p.distanceTo(q);
      if (length < 1e-5) continue;
      const before = this.matrix;
      const middle = p.clone().add(q).multiplyScalar(0.5);
      const turn = new Quaternion().setFromUnitVectors(
        new Vector3(0, 1, 0),
        q.clone().sub(p).normalize(),
      );
      this.matrix = before
        .clone()
        .multiply(new Matrix4().compose(middle, turn, new Vector3(1, 1, 1)));
      this.cylinder(
        look,
        tint,
        0,
        0,
        0,
        radius,
        radius,
        length + radius * 0.6,
        "y",
        sides,
        surface,
      );
      this.matrix = before;
    }
  }

  /**
   * Side profile in (z, y), counter-clockwise when seen from +x, pulled out
   * along x. The bevel narrows the outline at both ends.
   */
  extrude(
    look: LookId,
    tint: number,
    profile: Vec2[],
    x0: number,
    x1: number,
    surface: Surface = {},
  ) {
    const bevel = Math.min(surface.bevel ?? 0, (x1 - x0) * 0.45);
    let area = 0;
    profile.forEach(([z, y], i) => {
      const [z2, y2] = profile[(i + 1) % profile.length];
      area += z * y2 - z2 * y;
    });
    // Looking from +x, +z points left, so the drawn order flips.
    const outline = area < 0 ? profile : [...profile].reverse();
    const inner = bevel ? inset(outline, -bevel) : outline;
    const count = outline.length;
    const side = (x: number, list: Vec2[]) =>
      list.map(([z, y]): [number, number, number] => [x, y, z]);
    // Ear cutting is not needed for the mostly convex shapes, a fan from the middle works.
    const cap = (x: number, list: Vec2[], front: boolean) => {
      for (const [i, j, k] of triangulate(list)) {
        const corner = side(x, [list[i], list[j], list[k]]);
        this.face(look, tint, front ? corner : corner.reverse(), surface);
      }
    };
    cap(x1, inner, true);
    cap(x0, inner, false);
    for (let i = 0; i < count; i += 1) {
      const j = (i + 1) % count;
      const [p, q] = [outline[i], outline[j]];
      this.face(
        look,
        tint,
        [
          [x1 - bevel, p[1], p[0]],
          [x0 + bevel, p[1], p[0]],
          [x0 + bevel, q[1], q[0]],
          [x1 - bevel, q[1], q[0]],
        ],
        surface,
      );
      if (!bevel) continue;
      const [r, s] = [inner[i], inner[j]];
      this.face(
        look,
        tint,
        [
          [x1, r[1], r[0]],
          [x1 - bevel, p[1], p[0]],
          [x1 - bevel, q[1], q[0]],
          [x1, s[1], s[0]],
        ],
        surface,
      );
      this.face(
        look,
        tint,
        [
          [x0 + bevel, p[1], p[0]],
          [x0, r[1], r[0]],
          [x0, s[1], s[0]],
          [x0 + bevel, q[1], q[0]],
        ],
        surface,
      );
    }
  }

  /** Smooth body through cross-sections along z: half width, half height, middle height, and squareness. */
  hull(
    look: LookId,
    tint: number,
    sections: Array<{
      z: number;
      w: number;
      h: number;
      y: number;
      square?: number;
    }>,
    sides = 16,
    surface: Surface = {},
  ) {
    const rings = sections.map((section) => {
      const power = 2 / (section.square ?? 2);
      return Array.from({ length: sides }, (_, k): [number, number, number] => {
        const angle = (k / sides) * Math.PI * 2;
        const s = Math.sin(angle);
        const o = Math.cos(angle);
        return [
          Math.sign(s) * Math.abs(s) ** power * section.w,
          section.y + Math.sign(o) * Math.abs(o) ** power * section.h,
          section.z,
        ];
      });
    });
    const normal = (r: number, k: number): [number, number, number] => {
      const at = (i: number, j: number) =>
        new Vector3(
          ...rings[Math.min(rings.length - 1, Math.max(0, i))][
            (j + sides) % sides
          ],
        );
      const along = at(r + 1, k).sub(at(r - 1, k));
      const around = at(r, k + 1).sub(at(r, k - 1));
      const out = around.cross(along).normalize();
      return [out.x, out.y, out.z];
    };
    for (let r = 0; r < rings.length - 1; r += 1)
      for (let k = 0; k < sides; k += 1) {
        const j = (k + 1) % sides;
        this.face(
          look,
          tint,
          [rings[r][k], rings[r][j], rings[r + 1][j], rings[r + 1][k]],
          surface,
          [normal(r, k), normal(r, j), normal(r + 1, j), normal(r + 1, k)],
        );
      }
    this.face(look, tint, [...rings[0]].reverse(), surface);
    this.face(look, tint, rings[rings.length - 1], surface);
  }

  /** Adds another kit's shapes in a moved, turned, and scaled frame. */
  add(other: Kit, matrix: Matrix4, tint?: number) {
    const full = this.matrix.clone().multiply(matrix);
    const extra = tint === undefined ? null : new Color(tint);
    for (const [look, source] of other.buckets) {
      const bucket = this.bucket(look);
      const base = bucket.position.length / 3;
      for (let i = 0; i < source.position.length; i += 3) {
        a.fromArray(source.position, i).applyMatrix4(full);
        b.fromArray(source.normal, i).transformDirection(full);
        bucket.position.push(a.x, a.y, a.z);
        bucket.normal.push(b.x, b.y, b.z);
        bucket.color.push(
          source.color[i] * (extra?.r ?? 1),
          source.color[i + 1] * (extra?.g ?? 1),
          source.color[i + 2] * (extra?.b ?? 1),
        );
      }
      for (const value of source.uv) bucket.uv.push(value);
      for (const value of source.surf) bucket.surf.push(value);
      for (const value of source.index) bucket.index.push(base + value);
    }
  }

  geometry(look: LookId) {
    const bucket = this.buckets.get(look);
    if (!bucket) return null;
    const geometry = new BufferGeometry();
    const count = bucket.position.length / 3;
    geometry.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(bucket.position), 3),
    );
    geometry.setAttribute(
      "normal",
      new BufferAttribute(
        Int8Array.from(bucket.normal, (v) => Math.round(v * 127)),
        3,
        true,
      ),
    );
    geometry.setAttribute(
      "uv",
      new BufferAttribute(new Float32Array(bucket.uv), 2),
    );
    geometry.setAttribute(
      "color",
      new BufferAttribute(
        Uint16Array.from(bucket.color, (v) => Math.min(65535, v * 65535)),
        3,
        true,
      ),
    );
    geometry.setAttribute(
      "surf",
      new BufferAttribute(
        Uint8Array.from(bucket.surf, (v) => Math.round(v * 255)),
        2,
        true,
      ),
    );
    geometry.setIndex(
      new BufferAttribute(
        count > 65535
          ? new Uint32Array(bucket.index)
          : new Uint16Array(bucket.index),
        1,
      ),
    );
    return geometry;
  }

  /** Everything in one mesh for the "plain" look, for weapons and small moving things. */
  merged() {
    const all = new Kit();
    const target = all.bucket("plain");
    for (const source of this.buckets.values()) {
      const base = target.position.length / 3;
      target.position.push(...source.position);
      target.normal.push(...source.normal);
      target.uv.push(...source.uv);
      target.color.push(...source.color);
      target.surf.push(...source.surf);
      for (const value of source.index) target.index.push(base + value);
    }
    return all.geometry("plain") as BufferGeometry;
  }
}

/** Moves every edge outwards by `amount`. Negative values shrink the outline. */
function inset(outline: Vec2[], amount: number): Vec2[] {
  const count = outline.length;
  const direction = (i: number): Vec2 => {
    const [ax, ay] = outline[i];
    const [bx, by] = outline[(i + 1) % count];
    const length = Math.hypot(bx - ax, by - ay) || 1;
    return [-(by - ay) / length, (bx - ax) / length];
  };
  return outline.map(([x, y], i) => {
    const [px, py] = direction((i + count - 1) % count);
    const [qx, qy] = direction(i);
    const dot = 1 + px * qx + py * qy;
    const scale = amount / Math.max(0.45, dot);
    return [x + (px + qx) * scale, y + (py + qy) * scale];
  });
}

/** Ear clipping for small outlines in clockwise (z, y) order. */
function triangulate(list: Vec2[]) {
  const result: Array<[number, number, number]> = [];
  const left = list.map((_, i) => i);
  const cross = (o: Vec2, p: Vec2, q: Vec2) =>
    (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  let guard = 0;
  while (left.length > 3 && guard < 500) {
    guard += 1;
    let cut = false;
    for (let k = 0; k < left.length; k += 1) {
      const i = left[(k + left.length - 1) % left.length];
      const j = left[k];
      const m = left[(k + 1) % left.length];
      if (cross(list[i], list[j], list[m]) >= -1e-12) continue;
      const covers = left.some(
        (o) =>
          o !== i &&
          o !== j &&
          o !== m &&
          cross(list[i], list[j], list[o]) < 1e-12 &&
          cross(list[j], list[m], list[o]) < 1e-12 &&
          cross(list[m], list[i], list[o]) < 1e-12,
      );
      if (covers) continue;
      result.push([i, j, m]);
      left.splice(k, 1);
      cut = true;
      break;
    }
    if (!cut) break;
  }
  if (left.length === 3) result.push([left[0], left[1], left[2]]);
  return result;
}

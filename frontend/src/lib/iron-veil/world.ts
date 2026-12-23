import type { LevelData, MaterialId, Solid, TerrainShape } from "./level";

export const TERRAIN_CELL = 2;
const HASH_CELL = 4;

export type RayMode = "bullets" | "sight" | "block";

export type RayHit = {
  distance: number;
  nx: number;
  ny: number;
  nz: number;
  /** Missing when the ray hit the ground. */
  solid: Solid | null;
};

export type Body = {
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
};

export type SurfaceKind = MaterialId | "ground" | "gravel" | "water";

/** Evenly spaced ground heights with cut-out cells for stairs that lead down. */
export class Terrain {
  readonly size: number;
  readonly half: number;
  readonly heights: Float32Array;
  readonly holes: Uint8Array;

  constructor(readonly shape: TerrainShape) {
    this.half = shape.half;
    this.size = Math.round((shape.half * 2) / TERRAIN_CELL);
    const row = this.size + 1;
    this.heights = new Float32Array(row * row);
    this.holes = new Uint8Array(this.size * this.size);
    for (let j = 0; j < row; j += 1)
      for (let i = 0; i < row; i += 1)
        this.heights[j * row + i] = shape.height(
          i * TERRAIN_CELL - this.half,
          j * TERRAIN_CELL - this.half,
        );
    for (const hole of shape.holes)
      for (let j = 0; j < this.size; j += 1)
        for (let i = 0; i < this.size; i += 1) {
          const x = (i + 0.5) * TERRAIN_CELL - this.half;
          const z = (j + 0.5) * TERRAIN_CELL - this.half;
          if (x > hole.x0 && x < hole.x1 && z > hole.z0 && z < hole.z1)
            this.holes[j * this.size + i] = 1;
        }
  }

  isHole(x: number, z: number) {
    const i = Math.floor((x + this.half) / TERRAIN_CELL);
    const j = Math.floor((z + this.half) / TERRAIN_CELL);
    if (i < 0 || j < 0 || i >= this.size || j >= this.size) return false;
    return this.holes[j * this.size + i] === 1;
  }

  /** Height on the same two triangles per cell that are drawn. */
  heightAt(x: number, z: number) {
    const fx = Math.min(
      this.size - 1e-4,
      Math.max(0, (x + this.half) / TERRAIN_CELL),
    );
    const fz = Math.min(
      this.size - 1e-4,
      Math.max(0, (z + this.half) / TERRAIN_CELL),
    );
    const i = Math.floor(fx);
    const j = Math.floor(fz);
    const u = fx - i;
    const v = fz - j;
    const row = this.size + 1;
    const a = this.heights[j * row + i];
    const b = this.heights[j * row + i + 1];
    const c = this.heights[(j + 1) * row + i];
    const d = this.heights[(j + 1) * row + i + 1];
    return u + v <= 1
      ? a + (b - a) * u + (c - a) * v
      : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }

  slopeAt(x: number, z: number) {
    const dx = this.heightAt(x + 1, z) - this.heightAt(x - 1, z);
    const dz = this.heightAt(x, z + 1) - this.heightAt(x, z - 1);
    return Math.hypot(dx, dz) / 2;
  }
}

/** Ground plus axis-aligned solids, with a grid for fast lookups. */
export class CollisionWorld {
  readonly terrain: Terrain;
  readonly solids: Solid[];
  private readonly grid = new Map<number, number[]>();
  private readonly stamps: Uint32Array;
  private stamp = 0;
  private readonly columns: number;
  private readonly origin: number;

  constructor(level: Pick<LevelData, "terrain" | "solids">) {
    this.terrain = new Terrain(level.terrain);
    this.solids = level.solids;
    this.stamps = new Uint32Array(this.solids.length);
    this.origin = -this.terrain.half - 40;
    this.columns = Math.ceil((this.terrain.half * 2 + 80) / HASH_CELL);
    this.solids.forEach((solid, index) => {
      if (!solid.block && !solid.bullets && !solid.sight) return;
      const i1 = this.cell(solid.x1);
      const j1 = this.cell(solid.z1);
      for (let j = this.cell(solid.z0); j <= j1; j += 1)
        for (let i = this.cell(solid.x0); i <= i1; i += 1) {
          const key = j * this.columns + i;
          const list = this.grid.get(key);
          if (list) list.push(index);
          else this.grid.set(key, [index]);
        }
    });
  }

  private cell(value: number) {
    return Math.min(
      this.columns - 1,
      Math.max(0, Math.floor((value - this.origin) / HASH_CELL)),
    );
  }

  /** Calls back once for every solid whose footprint may overlap the area. */
  forEachNear(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    visit: (solid: Solid) => void,
  ) {
    this.stamp += 1;
    const iEnd = this.cell(x1);
    const jEnd = this.cell(z1);
    for (let j = this.cell(z0); j <= jEnd; j += 1)
      for (let i = this.cell(x0); i <= iEnd; i += 1) {
        const list = this.grid.get(j * this.columns + i);
        if (!list) continue;
        for (const index of list) {
          if (this.stamps[index] === this.stamp) continue;
          this.stamps[index] = this.stamp;
          const solid = this.solids[index];
          if (
            !solid.off &&
            solid.x0 < x1 &&
            solid.x1 > x0 &&
            solid.z0 < z1 &&
            solid.z1 > z0
          )
            visit(solid);
        }
      }
  }

  /** Terrain height, or -Infinity where the ground is cut away or overhead. */
  groundLevel(x: number, z: number, fromY: number) {
    if (this.terrain.isHole(x, z)) return -Infinity;
    const height = this.terrain.heightAt(x, z);
    return height <= fromY + 1.1 ? height : -Infinity;
  }

  /** Highest surface under a round footprint that is at most `maxY`. */
  supportAt(x: number, z: number, radius: number, maxY: number) {
    let best = this.groundLevel(x, z, maxY - 0.5);
    let surface: Solid | null = null;
    this.forEachNear(
      x - radius,
      z - radius,
      x + radius,
      z + radius,
      (solid) => {
        if (solid.block && solid.y1 <= maxY && solid.y1 > best) {
          best = solid.y1;
          surface = solid;
        }
      },
    );
    return { y: best, surface: surface as Solid | null };
  }

  /** Lowest ceiling above a footprint. */
  ceilingAt(x: number, z: number, radius: number, fromY: number) {
    let best = Infinity;
    this.forEachNear(
      x - radius,
      z - radius,
      x + radius,
      z + radius,
      (solid) => {
        if (solid.block && solid.y0 >= fromY && solid.y0 < best)
          best = solid.y0;
      },
    );
    return best;
  }

  overlaps(
    x: number,
    y: number,
    z: number,
    radius: number,
    height: number,
    stepUp = 0,
  ) {
    let hit = false;
    this.forEachNear(
      x - radius,
      z - radius,
      x + radius,
      z + radius,
      (solid) => {
        if (solid.block && solid.y1 > y + stepUp && solid.y0 < y + height)
          hit = true;
      },
    );
    return hit;
  }

  /** Slides a body sideways along walls. Returns true when something blocked it. */
  slide(body: Body, dx: number, dz: number, stepUp: number) {
    const { radius, height } = body;
    let blocked = false;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (radius * 0.8)));
    for (let step = 0; step < steps; step += 1) {
      for (const axis of ["x", "z"] as const) {
        const move = (axis === "x" ? dx : dz) / steps;
        if (move === 0) continue;
        let target = body[axis] + move;
        const cx = axis === "x" ? target : body.x;
        const cz = axis === "z" ? target : body.z;
        this.forEachNear(
          Math.min(cx, body.x) - radius,
          Math.min(cz, body.z) - radius,
          Math.max(cx, body.x) + radius,
          Math.max(cz, body.z) + radius,
          (solid) => {
            if (
              !solid.block ||
              solid.y1 <= body.y + stepUp ||
              solid.y0 >= body.y + height
            )
              return;
            const low = axis === "x" ? solid.x0 : solid.z0;
            const high = axis === "x" ? solid.x1 : solid.z1;
            // Already inside, for example a door that swung shut: let it out.
            if (
              body[axis] + radius > low + 0.02 &&
              body[axis] - radius < high - 0.02
            )
              return;
            if (move > 0 && body[axis] + radius <= low + 0.021)
              target = Math.min(target, low - radius - 0.001);
            else if (move < 0 && body[axis] - radius >= high - 0.021)
              target = Math.max(target, high + radius + 0.001);
          },
        );
        if (Math.abs(target - body[axis] - move) > 1e-6) blocked = true;
        body[axis] = target;
      }
    }
    const edge = this.terrain.half - 3;
    body.x = Math.min(edge, Math.max(-edge, body.x));
    body.z = Math.min(edge, Math.max(-edge, body.z));
    return blocked;
  }

  /** First thing along a ray. The direction must have length 1. */
  raycast(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDistance: number,
    mode: RayMode,
    ignore?: Solid | null,
  ): RayHit | null {
    let best = maxDistance;
    let hitSolid: Solid | null = null;
    let axis = 0;
    this.stamp += 1;
    const { stamp, stamps, solids } = this;
    const ix = 1 / (dx || 1e-12);
    const iy = 1 / (dy || 1e-12);
    const iz = 1 / (dz || 1e-12);

    let i = this.cell(ox);
    let j = this.cell(oz);
    const stepI = dx > 0 ? 1 : -1;
    const stepJ = dz > 0 ? 1 : -1;
    const deltaI = Math.abs(HASH_CELL * ix);
    const deltaJ = Math.abs(HASH_CELL * iz);
    let nextI = (this.origin + (i + (dx > 0 ? 1 : 0)) * HASH_CELL - ox) * ix;
    let nextJ = (this.origin + (j + (dz > 0 ? 1 : 0)) * HASH_CELL - oz) * iz;
    let entered = 0;
    while (entered <= best) {
      const list = this.grid.get(j * this.columns + i);
      if (list)
        for (const index of list) {
          if (stamps[index] === stamp) continue;
          stamps[index] = stamp;
          const solid = solids[index];
          if (solid.off || !solid[mode] || solid === ignore) continue;
          const tx0 = (solid.x0 - ox) * ix;
          const tx1 = (solid.x1 - ox) * ix;
          const ty0 = (solid.y0 - oy) * iy;
          const ty1 = (solid.y1 - oy) * iy;
          const tz0 = (solid.z0 - oz) * iz;
          const tz1 = (solid.z1 - oz) * iz;
          const nearX = Math.min(tx0, tx1);
          const nearY = Math.min(ty0, ty1);
          const nearZ = Math.min(tz0, tz1);
          const near = Math.max(nearX, nearY, nearZ);
          const far = Math.min(
            Math.max(tx0, tx1),
            Math.max(ty0, ty1),
            Math.max(tz0, tz1),
          );
          if (near < 0 || near > far || near >= best) continue;
          best = near;
          hitSolid = solid;
          axis = near === nearX ? 0 : near === nearY ? 1 : 2;
        }
      if (nextI < nextJ) {
        entered = nextI;
        nextI += deltaI;
        i += stepI;
        if (i < 0 || i >= this.columns) break;
      } else {
        entered = nextJ;
        nextJ += deltaJ;
        j += stepJ;
        if (j < 0 || j >= this.columns) break;
      }
    }

    const ground = this.rayTerrain(ox, oy, oz, dx, dy, dz, best);
    if (ground !== null) {
      const x = ox + dx * ground;
      const z = oz + dz * ground;
      const gx =
        this.terrain.heightAt(x - 0.5, z) - this.terrain.heightAt(x + 0.5, z);
      const gz =
        this.terrain.heightAt(x, z - 0.5) - this.terrain.heightAt(x, z + 0.5);
      const length = Math.hypot(gx, 1, gz);
      return {
        distance: ground,
        nx: gx / length,
        ny: 1 / length,
        nz: gz / length,
        solid: null,
      };
    }
    if (!hitSolid) return null;
    return {
      distance: best,
      nx: axis === 0 ? -Math.sign(dx) : 0,
      ny: axis === 1 ? -Math.sign(dy) : 0,
      nz: axis === 2 ? -Math.sign(dz) : 0,
      solid: hitSolid,
    };
  }

  /** Only counts crossings from above, so rays can run through bunkers. */
  private rayTerrain(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDistance: number,
  ) {
    const { terrain } = this;
    let previous = oy - terrain.heightAt(ox, oz);
    if (dy >= 0 && previous > 30) return null;
    let t = 0;
    while (t < maxDistance) {
      const next = Math.min(
        maxDistance,
        t + Math.max(0.6, Math.min(3, Math.abs(previous) * 0.6)),
      );
      const x = ox + dx * next;
      const z = oz + dz * next;
      const above = oy + dy * next - terrain.heightAt(x, z);
      if (previous >= 0 && above < 0) {
        let low = t;
        let high = next;
        for (let k = 0; k < 7; k += 1) {
          const middle = (low + high) / 2;
          if (
            oy + dy * middle <
            terrain.heightAt(ox + dx * middle, oz + dz * middle)
          )
            high = middle;
          else low = middle;
        }
        if (!terrain.isHole(ox + dx * low, oz + dz * low)) return low;
      }
      previous = above;
      t = next;
    }
    return null;
  }

  /** True when nothing blocks the view between two points. */
  clear(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    mode: RayMode = "sight",
  ) {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const length = Math.hypot(dx, dy, dz);
    if (length < 0.05) return true;
    return (
      this.raycast(
        ax,
        ay,
        az,
        dx / length,
        dy / length,
        dz / length,
        length - 0.05,
        mode,
      ) === null
    );
  }
}

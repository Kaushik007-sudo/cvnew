import type { CollisionWorld } from "./world";

export const NAV_CELL = 0.8;
const MAX_LAYERS = 4;
const STEP = 0.5;
const PERSON_HEIGHT = 1.75;
const PERSON_RADIUS = 0.32;

const CENTRE: Array<[number, number]> = [[0, 0]];
const SHIFTS: Array<[number, number]> = [
  [0, 0],
  [25, 0],
  [-25, 0],
  [0, 25],
  [0, -25],
  [25, 25],
  [-25, 25],
  [25, -25],
  [-25, -25],
];

export type NavPoint = { x: number; y: number; z: number };

/**
 * Walkable cells for soldiers. A cell can hold several layers, so floors,
 * stairs, and bunkers work like open ground.
 */
export class NavGrid {
  readonly columns: number;
  readonly originX: number;
  readonly originZ: number;
  /** Height per layer, or NaN. */
  private readonly heights: Float32Array;
  /** Offset of the standing point inside the cell, so that narrow doors still fit. */
  private readonly shiftX: Int8Array;
  private readonly shiftZ: Int8Array;
  /** 1 where nothing stands close by. */
  private readonly bare: Uint8Array;
  /** Higher values keep soldiers away from walls and off steep ground. */
  private readonly cost: Uint8Array;
  private readonly score: Float32Array;
  private readonly from: Int32Array;
  private readonly visit: Uint32Array;
  private readonly closed: Uint32Array;
  private search = 0;

  constructor(
    private readonly world: CollisionWorld,
    area: { x0: number; z0: number; x1: number; z1: number },
    private readonly water?: (x: number, z: number) => boolean,
  ) {
    const half = world.terrain.half - 4;
    this.originX = Math.max(-half, area.x0);
    this.originZ = Math.max(-half, area.z0);
    const span = Math.max(
      Math.min(half, area.x1) - this.originX,
      Math.min(half, area.z1) - this.originZ,
    );
    this.columns = Math.ceil(span / NAV_CELL);
    const count = this.columns * this.columns * MAX_LAYERS;
    this.heights = new Float32Array(count).fill(NaN);
    this.shiftX = new Int8Array(count);
    this.shiftZ = new Int8Array(count);
    this.bare = new Uint8Array(count);
    this.cost = new Uint8Array(count);
    this.score = new Float32Array(count);
    this.from = new Int32Array(count);
    this.visit = new Uint32Array(count);
    this.closed = new Uint32Array(count);
    this.build();
  }

  private build() {
    const { columns, world } = this;
    const reach = PERSON_RADIUS + 0.26;
    const near: Array<{
      x0: number;
      y0: number;
      z0: number;
      x1: number;
      y1: number;
      z1: number;
    }> = [];
    const tops: number[] = [];
    for (let j = 0; j < columns; j += 1)
      for (let i = 0; i < columns; i += 1) {
        const cx = this.originX + (i + 0.5) * NAV_CELL;
        const cz = this.originZ + (j + 0.5) * NAV_CELL;
        near.length = 0;
        world.forEachNear(
          cx - reach,
          cz - reach,
          cx + reach,
          cz + reach,
          (solid) => {
            // Doors are ignored: soldiers open them.
            if (solid.block && !solid.owner?.startsWith("door"))
              near.push(solid);
          },
        );
        const base = (j * columns + i) * MAX_LAYERS;
        let layer = 0;
        for (const [ox, oz] of near.length ? SHIFTS : CENTRE) {
          const x = cx + ox / 100;
          const z = cz + oz / 100;
          tops.length = 0;
          if (!world.terrain.isHole(x, z) && !this.water?.(x, z))
            tops.push(world.terrain.heightAt(x, z));
          for (const solid of near)
            if (
              x >= solid.x0 - 0.05 &&
              x <= solid.x1 + 0.05 &&
              z >= solid.z0 - 0.05 &&
              z <= solid.z1 + 0.05
            )
              tops.push(solid.y1);
          for (const y of tops) {
            if (layer >= MAX_LAYERS) break;
            let taken = false;
            for (let k = 0; k < layer; k += 1)
              if (Math.abs(this.heights[base + k] - y) < 0.3) taken = true;
            if (
              taken ||
              near.some(
                (solid) =>
                  solid.y1 > y + STEP &&
                  solid.y0 < y + PERSON_HEIGHT &&
                  solid.x1 > x - PERSON_RADIUS &&
                  solid.x0 < x + PERSON_RADIUS &&
                  solid.z1 > z - PERSON_RADIUS &&
                  solid.z0 < z + PERSON_RADIUS,
              )
            )
              continue;
            this.heights[base + layer] = y;
            this.shiftX[base + layer] = ox;
            this.shiftZ[base + layer] = oz;
            this.bare[base + layer] = near.length ? 0 : 1;
            layer += 1;
          }
        }
      }
    // Cells beside a wall or a drop cost more, so paths keep a little distance.
    for (let j = 1; j < columns - 1; j += 1)
      for (let i = 1; i < columns - 1; i += 1)
        for (let layer = 0; layer < MAX_LAYERS; layer += 1) {
          const index = (j * columns + i) * MAX_LAYERS + layer;
          const y = this.heights[index];
          if (Number.isNaN(y)) break;
          let open = 0;
          for (const [di, dj] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const next = this.neighbour(i + di, j + dj, y);
            if (next >= 0 && this.linked(index, next)) open += 1;
          }
          this.cost[index] = (4 - open) * 3;
        }
  }

  /** True when a body fits at this place. Doors do not count. */
  private free(x: number, y: number, z: number, radius: number) {
    let clear = true;
    this.world.forEachNear(
      x - radius,
      z - radius,
      x + radius,
      z + radius,
      (solid) => {
        if (
          solid.block &&
          !solid.owner?.startsWith("door") &&
          solid.y1 > y + STEP &&
          solid.y0 < y + PERSON_HEIGHT
        )
          clear = false;
      },
    );
    return clear;
  }

  /** Two points can lie on both sides of a thin wall, so check between them. */
  private linked(a: number, b: number) {
    if (this.bare[a] || this.bare[b]) return true;
    const p = this.point(a);
    const q = this.point(b);
    return this.free(
      (p.x + q.x) / 2,
      Math.max(p.y, q.y),
      (p.z + q.z) / 2,
      0.19,
    );
  }

  private neighbour(i: number, j: number, y: number) {
    if (i < 0 || j < 0 || i >= this.columns || j >= this.columns) return -1;
    const base = (j * this.columns + i) * MAX_LAYERS;
    let best = -1;
    let bestGap = STEP + 0.12;
    for (let index = base; index < base + MAX_LAYERS; index += 1) {
      const gap = Math.abs(this.heights[index] - y);
      if (Number.isNaN(gap)) break;
      if (gap > bestGap) continue;
      bestGap = gap;
      best = index;
    }
    return best;
  }

  /** Nearest walkable cell, searched in growing squares. */
  nearest(x: number, y: number, z: number, reach = 4) {
    const ci = Math.floor((x - this.originX) / NAV_CELL);
    const cj = Math.floor((z - this.originZ) / NAV_CELL);
    let best = -1;
    let bestDistance = Infinity;
    for (let ring = 0; ring <= reach; ring += 1) {
      for (let j = cj - ring; j <= cj + ring; j += 1)
        for (let i = ci - ring; i <= ci + ring; i += 1) {
          if (
            (Math.abs(i - ci) !== ring && Math.abs(j - cj) !== ring) ||
            i < 0 ||
            j < 0 ||
            i >= this.columns ||
            j >= this.columns
          )
            continue;
          const base = (j * this.columns + i) * MAX_LAYERS;
          for (let layer = 0; layer < MAX_LAYERS; layer += 1) {
            const height = this.heights[base + layer];
            if (Number.isNaN(height)) break;
            const spot = this.point(base + layer);
            let distance =
              Math.abs(height - y) * 2 + Math.hypot(spot.x - x, spot.z - z);
            if (distance >= bestDistance) continue;
            // A spot behind a wall is a poor choice.
            for (const part of [0.35, 0.7])
              if (
                !this.free(
                  x + (spot.x - x) * part,
                  Math.max(y, height),
                  z + (spot.z - z) * part,
                  0.12,
                )
              ) {
                distance += 3;
                break;
              }
            if (distance < bestDistance) {
              bestDistance = distance;
              best = base + layer;
            }
          }
        }
      if (best >= 0 && bestDistance <= ring * NAV_CELL + 0.6) break;
    }
    return best;
  }

  point(index: number): NavPoint {
    const cell = Math.floor(index / MAX_LAYERS);
    return {
      x:
        this.originX +
        ((cell % this.columns) + 0.5) * NAV_CELL +
        this.shiftX[index] / 100,
      y: this.heights[index],
      z:
        this.originZ +
        (Math.floor(cell / this.columns) + 0.5) * NAV_CELL +
        this.shiftZ[index] / 100,
    };
  }

  /** Path from one point to another, or null when there is no way through. */
  findPath(from: NavPoint, to: NavPoint, limit = 26000): NavPoint[] | null {
    const start = this.nearest(from.x, from.y, from.z);
    const goal = this.nearest(to.x, to.y, to.z);
    if (start < 0 || goal < 0) return null;
    if (start === goal) return [{ ...to }];
    this.search += 1;
    const { search, score, visit, closed, columns } = this;
    const goalCell = Math.floor(goal / MAX_LAYERS);
    const gi = goalCell % columns;
    const gj = Math.floor(goalCell / columns);
    const heap: number[] = [];
    const keys: number[] = [];
    const push = (node: number, key: number) => {
      let at = heap.length;
      heap.push(node);
      keys.push(key);
      while (at > 0) {
        const parent = (at - 1) >> 1;
        if (keys[parent] <= key) break;
        heap[at] = heap[parent];
        keys[at] = keys[parent];
        at = parent;
      }
      heap[at] = node;
      keys[at] = key;
    };
    const pop = () => {
      const top = heap[0];
      const node = heap.pop() as number;
      const key = keys.pop() as number;
      if (heap.length) {
        let at = 0;
        for (;;) {
          let child = at * 2 + 1;
          if (child >= heap.length) break;
          if (child + 1 < heap.length && keys[child + 1] < keys[child])
            child += 1;
          if (keys[child] >= key) break;
          heap[at] = heap[child];
          keys[at] = keys[child];
          at = child;
        }
        heap[at] = node;
        keys[at] = key;
      }
      return top;
    };
    const guess = (i: number, j: number) => {
      const a = Math.abs(i - gi);
      const b = Math.abs(j - gj);
      return (Math.max(a, b) + 0.414 * Math.min(a, b)) * 1.08;
    };
    score[start] = 0;
    visit[start] = search;
    this.from[start] = -1;
    push(start, 0);
    let expanded = 0;
    while (heap.length) {
      const node = pop();
      if (closed[node] === search) continue;
      closed[node] = search;
      if (node === goal) return this.trace(node, from, to);
      expanded += 1;
      if (expanded > limit) return null;
      const cell = Math.floor(node / MAX_LAYERS);
      const i = cell % columns;
      const j = Math.floor(cell / columns);
      const y = this.heights[node];
      for (let dj = -1; dj <= 1; dj += 1)
        for (let di = -1; di <= 1; di += 1) {
          if (!di && !dj) continue;
          if (
            di &&
            dj &&
            (this.neighbour(i + di, j, y) < 0 ||
              this.neighbour(i, j + dj, y) < 0)
          )
            continue;
          if (
            i + di < 0 ||
            j + dj < 0 ||
            i + di >= columns ||
            j + dj >= columns
          )
            continue;
          // A stair cell can offer two treads, so every layer in reach counts.
          const base = ((j + dj) * columns + i + di) * MAX_LAYERS;
          for (let next = base; next < base + MAX_LAYERS; next += 1) {
            const height = this.heights[next];
            if (Number.isNaN(height)) break;
            const slope = Math.abs(height - y);
            if (slope > STEP + 0.12 || closed[next] === search) continue;
            const length = di && dj ? 1.414 : 1;
            const total =
              score[node] + length + this.cost[next] * 0.12 + slope * 1.5;
            if (visit[next] === search && score[next] <= total) continue;
            if (!this.linked(node, next)) continue;
            visit[next] = search;
            score[next] = total;
            this.from[next] = node;
            push(next, total + guess(i + di, j + dj));
          }
        }
    }
    return null;
  }

  private trace(node: number, from: NavPoint, to: NavPoint) {
    const cells: NavPoint[] = [];
    for (let at = node; at >= 0; at = this.from[at]) cells.push(this.point(at));
    cells.push({ x: from.x, y: from.y, z: from.z });
    cells.reverse();
    cells.push({ x: to.x, y: cells[cells.length - 1].y, z: to.z });
    // Skip points that can be reached in a straight walk.
    const path: NavPoint[] = [];
    let anchor = 0;
    while (anchor < cells.length - 1) {
      let next = anchor + 1;
      const limit = Math.min(cells.length - 1, anchor + 14);
      for (let k = limit; k > anchor + 1; k -= 1)
        if (this.straight(cells[anchor], cells[k])) {
          next = k;
          break;
        }
      path.push(cells[next]);
      anchor = next;
    }
    return path;
  }

  private straight(a: NavPoint, b: NavPoint) {
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.ceil(length / (NAV_CELL * 0.3));
    let { y } = a;
    for (let k = 1; k <= steps; k += 1) {
      const x = a.x + ((b.x - a.x) * k) / steps;
      const z = a.z + ((b.z - a.z) * k) / steps;
      const cell = this.neighbour(
        Math.floor((x - this.originX) / NAV_CELL),
        Math.floor((z - this.originZ) / NAV_CELL),
        y,
      );
      if (cell < 0 || this.cost[cell] > 6) return false;
      y = this.heights[cell];
      if (!this.free(x, y, z, 0.31)) return false;
    }
    return Math.abs(y - b.y) < 0.7;
  }

  /** Random walkable points around a place, for searching and flanking. */
  around(
    x: number,
    y: number,
    z: number,
    minimum: number,
    maximum: number,
    count: number,
    random: () => number,
  ) {
    const points: NavPoint[] = [];
    for (let k = 0; k < count * 3 && points.length < count; k += 1) {
      const angle = random() * Math.PI * 2;
      const distance = minimum + random() * (maximum - minimum);
      const node = this.nearest(
        x + Math.sin(angle) * distance,
        y,
        z + Math.cos(angle) * distance,
        2,
      );
      if (node >= 0) points.push(this.point(node));
    }
    return points;
  }
}

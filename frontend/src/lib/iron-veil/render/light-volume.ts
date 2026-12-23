import {
  Color,
  Data3DTexture,
  LinearFilter,
  RGBAFormat,
  UnsignedByteType,
  Vector3,
} from "three";
import type { LevelData } from "../level";
import type { CollisionWorld } from "../world";

const CELL = 1;
/** Brightest lamp light that the 8-bit texture can hold. */
export const LAMP_RANGE = 14;

const SKY_DIRECTIONS: Array<[number, number, number, number]> = [
  [0, 1, 0, 0.32],
  [1, 1, 0, 0.12],
  [-1, 1, 0, 0.12],
  [0, 1, 1, 0.12],
  [0, 1, -1, 0.12],
  [1, 0, 0, 0.05],
  [-1, 0, 0, 0.05],
  [0, 0, 1, 0.05],
  [0, 0, -1, 0.05],
];

/**
 * A grid of light samples over the base: lamp light and its main direction,
 * open sky, and sunlight. Every surface and person reads it, so indoor and
 * outdoor light match and nothing has to be computed while playing.
 */
export class LightVolume {
  readonly min = new Vector3();
  readonly size = new Vector3(1, 1, 1);
  readonly lamps: Data3DTexture;
  readonly directions: Data3DTexture;
  private readonly nx: number;
  private readonly ny: number;
  private readonly nz: number;
  private readonly sky: Float32Array;

  constructor(
    private readonly level: LevelData,
    private readonly world: CollisionWorld,
    private readonly sun: Vector3,
  ) {
    let x0 = Infinity;
    let y0 = Infinity;
    let z0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    let z1 = -Infinity;
    for (const solid of level.solids) {
      if (!solid.sight || !solid.draw) continue;
      x0 = Math.min(x0, solid.x0);
      z0 = Math.min(z0, solid.z0);
      x1 = Math.max(x1, solid.x1);
      z1 = Math.max(z1, solid.z1);
      y0 = Math.min(y0, solid.y0);
      if (solid.x1 - solid.x0 > 2 || solid.z1 - solid.z0 > 2)
        y1 = Math.max(y1, solid.y1);
    }
    const reach = level.terrain.half;
    x0 = Math.max(-reach, x0 - 5);
    z0 = Math.max(-reach, z0 - 5);
    x1 = Math.min(reach, x1 + 5);
    z1 = Math.min(reach, z1 + 5);
    y0 = Math.max(-14, y0 - 0.5);
    y1 = Math.min(y1 + 2, y0 + 30);
    this.nx = Math.ceil((x1 - x0) / CELL);
    this.ny = Math.ceil((y1 - y0) / CELL);
    this.nz = Math.ceil((z1 - z0) / CELL);
    this.min.set(x0, y0, z0);
    this.size.set(this.nx * CELL, this.ny * CELL, this.nz * CELL);
    this.sky = new Float32Array(this.nx * this.ny * this.nz);
    const make = () => {
      const texture = new Data3DTexture(
        new Uint8Array(this.nx * this.ny * this.nz * 4),
        this.nx,
        this.ny,
        this.nz,
      );
      texture.format = RGBAFormat;
      texture.type = UnsignedByteType;
      texture.minFilter = LinearFilter;
      texture.magFilter = LinearFilter;
      texture.unpackAlignment = 1;
      return texture;
    };
    this.lamps = make();
    this.directions = make();
  }

  private at(i: number, j: number, k: number) {
    return (k * this.ny + j) * this.nx + i;
  }

  private place(i: number, j: number, k: number) {
    return [
      this.min.x + (i + 0.5) * CELL,
      this.min.y + (j + 0.5) * CELL,
      this.min.z + (k + 0.5) * CELL,
    ] as const;
  }

  /** Share of open sky at a point, 1 outside the grid. */
  skyAt(x: number, y: number, z: number) {
    const i = Math.floor((x - this.min.x) / CELL);
    const j = Math.floor((y - this.min.y) / CELL);
    const k = Math.floor((z - this.min.z) / CELL);
    if (i < 0 || j < 0 || k < 0 || i >= this.nx || j >= this.ny || k >= this.nz)
      return 1;
    return this.sky[this.at(i, j, k)];
  }

  /** Fills the grid in slices, so that the loading screen keeps moving. */
  async bake(progress: (share: number) => void, pause: () => Promise<void>) {
    let last = performance.now();
    const breathe = async (share: number) => {
      if (performance.now() - last < 14) return;
      progress(share);
      await pause();
      last = performance.now();
    };
    const { nx, ny, nz, world } = this;
    const buried = new Uint8Array(nx * ny * nz);
    for (let k = 0; k < nz; k += 1)
      for (let i = 0; i < nx; i += 1) {
        const [x, , z] = this.place(i, 0, k);
        const ground = world.terrain.isHole(x, z)
          ? -Infinity
          : world.terrain.heightAt(x, z);
        for (let j = 0; j < ny; j += 1)
          if (this.place(i, j, k)[1] < ground - 0.45)
            buried[this.at(i, j, k)] = 1;
      }

    // Open sky: each direction passes visibility from cell to cell.
    let step = 0;
    for (const [dx, dy, dz, weight] of SKY_DIRECTIONS) {
      const seen = new Uint8Array(nx * ny * nz);
      const order = (count: number, direction: number, index: number) =>
        direction > 0 ? count - 1 - index : index;
      for (let jj = 0; jj < ny; jj += 1) {
        const j = order(ny, dy, jj);
        for (let kk = 0; kk < nz; kk += 1) {
          const k = order(nz, dz, kk);
          for (let ii = 0; ii < nx; ii += 1) {
            const i = order(nx, dx, ii);
            const here = this.at(i, j, k);
            if (buried[here]) continue;
            const [a, b, c] = [i + dx, j + dy, k + dz];
            const outside = a < 0 || c < 0 || a >= nx || b >= ny || c >= nz;
            if (!outside && !seen[this.at(a, b, c)]) continue;
            const [x, y, z] = this.place(i, j, k);
            if (
              world.clear(
                x,
                y,
                z,
                x + dx * CELL,
                y + dy * CELL,
                z + dz * CELL,
                "sight",
              )
            ) {
              seen[here] = 1;
              this.sky[here] += weight;
            }
          }
          await breathe((step + jj / ny) / 14);
        }
      }
      step += 1;
    }

    // Daylight spills through doors and windows, a little weaker with each metre.
    const open = new Uint8Array(nx * ny * nz);
    const sides: Array<[number, number, number, number]> = [
      [1, 0, 0, 1],
      [0, 1, 0, 2],
      [0, 0, 1, 4],
    ];
    for (let k = 0; k < nz; k += 1) {
      for (let j = 0; j < ny; j += 1)
        for (let i = 0; i < nx; i += 1) {
          const here = this.at(i, j, k);
          const [x, y, z] = this.place(i, j, k);
          for (const [dx, dy, dz, bit] of sides) {
            if (i + dx >= nx || j + dy >= ny || k + dz >= nz) continue;
            if (
              this.sky[here] > 0.95 &&
              this.sky[this.at(i + dx, j + dy, k + dz)] > 0.95
            ) {
              open[here] |= bit;
              continue;
            }
            if (world.clear(x, y, z, x + dx, y + dy, z + dz, "sight"))
              open[here] |= bit;
          }
        }
      await breathe((step + k / nz) / 14);
    }
    step += 1;
    const steps = [1, nx, nx * ny];
    const bits = [1, 2, 4];
    for (let round = 0; round < 7; round += 1) {
      const next = this.sky.slice();
      for (let n = 0; n < next.length; n += 1) {
        if (buried[n]) continue;
        let best = 0;
        let sum = 0;
        let count = 0;
        for (let s = 0; s < 3; s += 1) {
          if (open[n] & bits[s]) {
            const value = this.sky[n + steps[s]];
            best = Math.max(best, value);
            sum += value;
            count += 1;
          }
          const back = n - steps[s];
          if (back >= 0 && open[back] & bits[s]) {
            const value = this.sky[back];
            best = Math.max(best, value);
            sum += value;
            count += 1;
          }
        }
        if (count)
          next[n] = Math.max(next[n], best * 0.42 + (sum / count) * 0.3);
      }
      this.sky.set(next);
      await breathe((step + round / 7) / 14);
    }
    step += 1;

    const lampData = this.lamps.image.data as Uint8Array;
    const flowData = this.directions.image.data as Uint8Array;
    const { sun } = this;
    const color = new Color();
    const lamps = this.level.lights.map((light) => {
      color.setHex(light.color);
      return { ...light, r: color.r, g: color.g, b: color.b };
    });
    for (let k = 0; k < nz; k += 1) {
      for (let j = 0; j < ny; j += 1)
        for (let i = 0; i < nx; i += 1) {
          const here = this.at(i, j, k);
          const [x, y, z] = this.place(i, j, k);
          let red = 0;
          let green = 0;
          let blue = 0;
          let fx = 0;
          let fy = 0;
          let fz = 0;
          let total = 0;
          if (!buried[here])
            for (const lamp of lamps) {
              const dx = lamp.x - x;
              const dy = lamp.y - y;
              const dz = lamp.z - z;
              const square = dx * dx + dy * dy + dz * dz;
              if (square > lamp.range * lamp.range) continue;
              const distance = Math.sqrt(square);
              let power =
                (lamp.power / (square + 0.7)) *
                (1 - (distance / lamp.range) ** 4) ** 2;
              if (lamp.down)
                power *= Math.min(
                  1,
                  Math.max(0.05, (dy / distance) * 1.35 + 0.1),
                );
              if (power < 0.006) continue;
              if (
                !world.clear(
                  x,
                  y,
                  z,
                  x + dx * 0.96,
                  y + dy * 0.96,
                  z + dz * 0.96,
                  "sight",
                )
              )
                power *= 0.07;
              red += lamp.r * power;
              green += lamp.g * power;
              blue += lamp.b * power;
              total += power;
              fx += (dx / distance) * power;
              fy += (dy / distance) * power;
              fz += (dz / distance) * power;
            }
          const n = here * 4;
          const pack = (value: number) =>
            Math.min(255, Math.round(Math.sqrt(value / LAMP_RANGE) * 255));
          lampData[n] = pack(red);
          lampData[n + 1] = pack(green);
          lampData[n + 2] = pack(blue);
          lampData[n + 3] = Math.min(255, Math.round(this.sky[here] * 255));
          const share = total || 1;
          flowData[n] = Math.round((fx / share) * 127 + 128);
          flowData[n + 1] = Math.round((fy / share) * 127 + 128);
          flowData[n + 2] = Math.round((fz / share) * 127 + 128);
          const lit =
            this.sky[here] > 0.02 &&
            world.clear(
              x,
              y,
              z,
              x + sun.x * 70,
              y + sun.y * 70,
              z + sun.z * 70,
              "sight",
            );
          flowData[n + 3] = lit ? 255 : 0;
        }
      await breathe((step + (k / nz) * 3) / 14);
    }
    this.lamps.needsUpdate = true;
    this.directions.needsUpdate = true;
    progress(1);
  }

  dispose() {
    this.lamps.dispose();
    this.directions.dispose();
  }
}

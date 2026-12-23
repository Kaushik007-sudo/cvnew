import { type BufferGeometry, Group, Mesh } from "three";
import type { LevelData, Solid } from "../level";
import { Kit, type LookId } from "./kit";
import type { LookBook } from "./looks";

type Range = {
  geometry: BufferGeometry;
  start: number;
  count: number;
  saved: Float32Array | null;
};

/** Every wall, floor, and fixed prop, merged into one mesh per material. */
export class Structures {
  readonly group = new Group();
  private readonly ranges = new Map<string, Range[]>();

  constructor(
    level: LevelData,
    looks: LookBook,
    /** Adds the props. `owner` marks shapes that can disappear later. */
    addProps: (
      kit: Kit,
      owned: (owner: string, draw: () => void) => void,
    ) => void,
  ) {
    const kit = new Kit();
    const pending: Array<{
      owner: string;
      look: LookId;
      start: number;
      count: number;
    }> = [];
    const owned = (owner: string, draw: () => void) => {
      const before = new Map(
        [...kit.buckets.keys()].map((look) => [look, kit.count(look)]),
      );
      draw();
      for (const look of kit.buckets.keys()) {
        const start = before.get(look) ?? 0;
        const count = kit.count(look) - start;
        if (count) pending.push({ owner, look, start, count });
      }
    };
    for (const solid of level.solids) {
      if (!solid.draw) continue;
      const draw = () => drawSolid(kit, solid);
      if (solid.owner) owned(solid.owner, draw);
      else draw();
    }
    addProps(kit, owned);
    const geometries = new Map<LookId, BufferGeometry>();
    for (const look of kit.buckets.keys()) {
      const geometry = kit.geometry(look) as BufferGeometry;
      geometries.set(look, geometry);
      const mesh = new Mesh(geometry, looks.get(look));
      mesh.castShadow = look !== "glass" && look !== "glow";
      mesh.receiveShadow = look !== "glow";
      if (look === "glass") mesh.renderOrder = 2;
      this.group.add(mesh);
    }
    for (const { owner, look, start, count } of pending) {
      const list = this.ranges.get(owner) ?? [];
      list.push({
        geometry: geometries.get(look) as BufferGeometry,
        start,
        count,
        saved: null,
      });
      this.ranges.set(owner, list);
    }
  }

  /** Hides everything that belongs to a broken window, fence, or prop. */
  remove(owner: string) {
    for (const range of this.ranges.get(owner) ?? []) {
      if (range.saved) continue;
      const { geometry, start, count } = range;
      const position = geometry.getAttribute("position");
      range.saved = (position.array as Float32Array).slice(
        start * 3,
        (start + count) * 3,
      );
      for (let i = start; i < start + count; i += 1)
        position.setXYZ(i, 0, -500, 0);
      position.needsUpdate = true;
    }
  }

  /** Puts back everything that was destroyed, for a fresh start. */
  reset() {
    for (const list of this.ranges.values())
      for (const range of list) {
        if (!range.saved) continue;
        const position = range.geometry.getAttribute("position");
        (position.array as Float32Array).set(range.saved, range.start * 3);
        position.needsUpdate = true;
        range.saved = null;
      }
  }

  dispose() {
    for (const child of this.group.children) (child as Mesh).geometry.dispose();
  }
}

function drawSolid(kit: Kit, solid: Solid) {
  const { x0, y0, z0, x1, y1, z1, mat, color } = solid;
  kit.box(
    mat,
    color,
    (x0 + x1) / 2,
    (y0 + y1) / 2,
    (z0 + z1) / 2,
    x1 - x0,
    y1 - y0,
    z1 - z0,
  );
}

import type {
  Door,
  Interactive,
  LevelData,
  LightSource,
  MaterialId,
  Prop,
  PropKind,
  SoldierSpawn,
  Solid,
  TerrainShape,
} from "./level";
import { PROP_SHAPES } from "./prop-shapes";

export type Side = "n" | "s" | "e" | "w";

type SolidOptions = Partial<
  Pick<Solid, "draw" | "block" | "bullets" | "sight" | "pierce" | "owner">
> & { color?: number };

export type Opening = {
  /** Centre of the opening, measured from the middle of the wall. */
  at: number;
  width: number;
  /** Bottom and top above the floor. */
  bottom: number;
  top: number;
  door?: {
    kind: Door["kind"];
    id?: string;
    key?: string;
    sealed?: boolean;
    flip?: boolean;
  };
  window?: { glass?: boolean; bars?: boolean };
};

export type DoorSpec = {
  side: Side;
  at: number;
  floor?: number;
  width?: number;
  height?: number;
  kind?: Door["kind"];
  id?: string;
  key?: string;
  sealed?: boolean;
  flip?: boolean;
  /** Leaves a plain gap without a door. */
  open?: boolean;
  lamp?: boolean;
};

export type WindowSpec = {
  side: Side;
  at: number;
  floor?: number;
  width?: number;
  sill?: number;
  height?: number;
  bars?: boolean;
};

export type RoomWall = {
  /** Direction the wall runs in. */
  axis: "x" | "z";
  /** Position across the building, from its centre. */
  at: number;
  from: number;
  to: number;
  floor?: number;
  doors?: Array<{
    at: number;
    width?: number;
    id?: string;
    key?: string;
    kind?: Door["kind"];
    open?: boolean;
    flip?: boolean;
    sealed?: boolean;
  }>;
};

export type StairSpec = {
  /** Foot of the stairs from the building centre. */
  x: number;
  z: number;
  dir: Side;
  width: number;
  floor?: number;
};

export type BuildingSpec = {
  x: number;
  z: number;
  /** Outer size along x and z. */
  w: number;
  d: number;
  /** Floor level. */
  y?: number;
  floors?: number;
  storey?: number;
  wall: MaterialId;
  color?: number;
  inside?: number;
  floorMat?: MaterialId;
  roof?: "flat" | "pitched" | "none";
  roofColor?: number;
  parapet?: boolean;
  doors?: DoorSpec[];
  windows?: WindowSpec[];
  rooms?: RoomWall[];
  stairs?: StairSpec[];
  /** Openings in the roof slab, from the centre: x0, z0, x1, z1. */
  roofHole?: [number, number, number, number];
  trim?: number;
  /** Paint on the lower part of the inner walls. Null leaves it out. */
  dado?: number | null;
};

const WALL = 0.3;
const SLAB = 0.24;

/** Small seeded generator, so that a map is the same on every visit. */
export function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Turns building and prop descriptions into the flat lists of a LevelData. */
export class LevelBuilder {
  readonly level: LevelData;
  private nextId = 1;

  constructor(terrain: TerrainShape) {
    this.level = {
      terrain,
      paint: [],
      solids: [],
      props: [],
      doors: [],
      ladders: [],
      lights: [],
      interactives: [],
      soldiers: [],
      cameras: [],
      searchlights: [],
      trees: [],
      rocks: [],
      fences: [],
      zones: [],
      reinforcements: [],
      start: { x: 0, z: 0, yaw: 0 },
      labels: [],
    };
  }

  private id(prefix: string) {
    this.nextId += 1;
    return `${prefix}-${this.nextId}`;
  }

  /** Adds a box by its corners. */
  solid(
    mat: MaterialId,
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    options: SolidOptions = {},
  ) {
    if (x1 - x0 < 1e-3 || y1 - y0 < 1e-3 || z1 - z0 < 1e-3) return;
    const seeThrough = mat === "glass" || mat === "mesh";
    this.level.solids.push({
      x0,
      y0,
      z0,
      x1,
      y1,
      z1,
      mat,
      color: options.color ?? 0xffffff,
      draw: options.draw ?? true,
      block: options.block ?? true,
      bullets: options.bullets ?? mat !== "mesh",
      sight: options.sight ?? !seeThrough,
      pierce: options.pierce ?? 0,
      owner: options.owner,
    });
  }

  /** Adds a box by its floor centre and size. */
  box(
    mat: MaterialId,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    options: SolidOptions = {},
  ) {
    this.solid(
      mat,
      x - w / 2,
      y,
      z - d / 2,
      x + w / 2,
      y + h,
      z + d / 2,
      options,
    );
  }

  /** Decoration without a collider. */
  trim(
    mat: MaterialId,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color?: number,
  ) {
    this.box(mat, x, y, z, w, h, d, {
      color,
      block: false,
      bullets: false,
      sight: false,
    });
  }

  prop(
    kind: PropKind,
    x: number,
    z: number,
    options: {
      y?: number;
      /** Quarter turns. */
      turn?: number;
      /** Small extra turn that only shows. */
      tilt?: number;
      scale?: number;
      color?: number;
      text?: string;
      id?: string;
    } = {},
  ): Prop {
    const turn = (((options.turn ?? 0) % 4) + 4) % 4;
    const scale = options.scale ?? 1;
    const y = options.y ?? this.level.terrain.height(x, z);
    const shape = PROP_SHAPES[kind];
    const id =
      options.id ?? (shape.health ? this.id(`prop-${kind}`) : undefined);
    const prop: Prop = {
      kind,
      x,
      y,
      z,
      yaw: (turn * Math.PI) / 2 + (options.tilt ?? 0),
      scale,
      color: options.color,
      text: options.text,
      id,
    };
    this.level.props.push(prop);
    shape.boxes.forEach((raw, index) => {
      let [x0, , z0, x1, , z1] = raw;
      for (let k = 0; k < turn; k += 1) {
        // A quarter turn maps (x, z) to (z, -x).
        [x0, z0, x1, z1] = [z0, -x1, z1, -x0];
      }
      this.solid(
        shape.mat,
        x + x0 * scale,
        y + raw[1] * scale,
        z + z0 * scale,
        x + x1 * scale,
        y + raw[4] * scale,
        z + z1 * scale,
        {
          draw: false,
          pierce: shape.pierce,
          sight: !shape.seeThrough?.includes(index),
          bullets: kind !== "waterTower" && kind !== "radioMast",
          owner: id,
        },
      );
    });
    return prop;
  }

  light(light: LightSource) {
    this.level.lights.push(light);
  }

  ceilingLamp(
    x: number,
    y: number,
    z: number,
    power = 9,
    color = 0xffe2b0,
    turn = 0,
  ) {
    this.prop("ceilingLamp", x, z, { y, turn });
    // Strong lamps hang in tall halls and must reach the floor.
    this.light({
      x,
      y: y - 0.22,
      z,
      color,
      power,
      range: power > 12 ? 18 : 11,
    });
  }

  wallLamp(
    x: number,
    y: number,
    z: number,
    side: Side,
    power = 8,
    color = 0xffc98a,
  ) {
    const turn = { s: 0, e: 1, n: 2, w: 3 }[side];
    const out = { s: [0, 1], n: [0, -1], e: [1, 0], w: [-1, 0] }[side];
    this.prop("wallLamp", x, z, { y, turn });
    this.light({
      x: x + out[0] * 0.45,
      y: y - 0.05,
      z: z + out[1] * 0.45,
      color,
      power,
      range: 13,
      down: true,
    });
  }

  lampPost(x: number, z: number, turn = 0, power = 30, color = 0xffd9a0) {
    this.prop("lampPost", x, z, { turn });
    const reach = [
      [0, 1.5],
      [1.5, 0],
      [0, -1.5],
      [-1.5, 0],
    ][((turn % 4) + 4) % 4];
    this.light({
      x: x + reach[0],
      y: this.level.terrain.height(x, z) + 6.3,
      z: z + reach[1],
      color,
      power,
      range: 20,
      down: true,
    });
  }

  door(door: Omit<Door, "id"> & { id?: string }) {
    const id = `door-${door.id ?? this.id("d")}`;
    const entry: Door = { ...door, id };
    this.level.doors.push(entry);
    const { axis, sign, width, x, y, z } = entry;
    const thick =
      entry.kind === "gate" ? 0.12 : entry.kind === "blast" ? 0.3 : 0.07;
    const reach = sign * width;
    const box = (y0: number, y1: number, sight: boolean) =>
      axis === "x"
        ? this.solid(
            entry.kind === "wood" ? "wood" : "metal",
            Math.min(x, x + reach),
            y0,
            z - thick / 2,
            Math.max(x, x + reach),
            y1,
            z + thick / 2,
            {
              draw: false,
              owner: id,
              sight,
              bullets: entry.kind !== "gate",
              pierce: entry.kind === "wood" ? 0.6 : 0,
            },
          )
        : this.solid(
            entry.kind === "wood" ? "wood" : "metal",
            x - thick / 2,
            y0,
            Math.min(z, z + reach),
            x + thick / 2,
            y1,
            Math.max(z, z + reach),
            {
              draw: false,
              owner: id,
              sight,
              bullets: entry.kind !== "gate",
              pierce: entry.kind === "wood" ? 0.6 : 0,
            },
          );
    if (entry.kind === "barrier") box(y + 0.85, y + 1.1, false);
    else box(y, y + entry.height, entry.kind !== "gate");
    return entry;
  }

  /** A straight wall that can have openings. Layers give the outside and inside their own look. */
  wall(spec: {
    axis: "x" | "z";
    /** Middle of the wall. */
    x: number;
    z: number;
    y: number;
    length: number;
    height: number;
    layers: Array<{
      mat: MaterialId;
      color: number;
      from: number;
      to: number;
      /** Painted lower part, as in offices and barracks. */
      dado?: { height: number; color: number };
    }>;
    openings?: Opening[];
    trim?: number;
    pierce?: number;
  }) {
    const { axis, x, y, z, length, height } = spec;
    const openings = [...(spec.openings ?? [])].sort((a, b) => a.at - b.at);
    const piece = (a: number, b: number, bottom: number, top: number) => {
      for (const layer of spec.layers) {
        const split = layer.dado?.height ?? 0;
        if (layer.dado && bottom < split && top > split) {
          piece(a, b, bottom, split);
          piece(a, b, split, top);
          return;
        }
      }
      for (const whole of spec.layers) {
        const layer =
          whole.dado && top <= whole.dado.height
            ? { ...whole, color: whole.dado.color }
            : whole;
        const options = { color: layer.color, pierce: spec.pierce };
        if (axis === "x")
          this.solid(
            layer.mat,
            x + a,
            y + bottom,
            z + layer.from,
            x + b,
            y + top,
            z + layer.to,
            options,
          );
        else
          this.solid(
            layer.mat,
            x + layer.from,
            y + bottom,
            z + a,
            x + layer.to,
            y + top,
            z + b,
            options,
          );
      }
    };
    const near = Math.min(...spec.layers.map((layer) => layer.from));
    const far = Math.max(...spec.layers.map((layer) => layer.to));
    const middle = (near + far) / 2;
    const depth = far - near;
    let cursor = -length / 2;
    for (const opening of openings) {
      const a = opening.at - opening.width / 2;
      const b = opening.at + opening.width / 2;
      piece(cursor, a, 0, height);
      piece(a, b, 0, opening.bottom);
      piece(a, b, opening.top, height);
      cursor = b;
      this.frame(axis, x, y, z, a, b, opening, middle, depth, spec.trim);
    }
    piece(cursor, length / 2, 0, height);
  }

  private frame(
    axis: "x" | "z",
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    opening: Opening,
    middle: number,
    depth: number,
    trimColor = 0x5b6158,
  ) {
    const along = (
      mat: MaterialId,
      from: number,
      to: number,
      bottom: number,
      top: number,
      thick: number,
      options: SolidOptions,
      offset = 0,
    ) => {
      const c = middle + offset;
      if (axis === "x")
        this.solid(
          mat,
          x + from,
          y + bottom,
          z + c - thick / 2,
          x + to,
          y + top,
          z + c + thick / 2,
          options,
        );
      else
        this.solid(
          mat,
          x + c - thick / 2,
          y + bottom,
          z + from,
          x + c + thick / 2,
          y + top,
          z + to,
          options,
        );
    };
    const soft = {
      color: trimColor,
      block: false,
      bullets: false,
      sight: false,
    };
    const { bottom, top } = opening;
    const rim = 0.06;
    along("metal", a - 0.02, a + rim, bottom, top, depth + 0.05, soft);
    along("metal", b - rim, b + 0.02, bottom, top, depth + 0.05, soft);
    along("metal", a, b, top - rim, top + 0.02, depth + 0.05, soft);
    if (opening.window) {
      along(
        "concrete",
        a - 0.08,
        b + 0.08,
        bottom - 0.05,
        bottom + 0.03,
        depth + 0.16,
        {
          ...soft,
          color: 0xd8d6cc,
        },
      );
      const mid = (a + b) / 2;
      along("metal", mid - 0.025, mid + 0.025, bottom, top, 0.05, soft);
      if (top - bottom > 1)
        along(
          "metal",
          a,
          b,
          bottom + (top - bottom) * 0.66,
          bottom + (top - bottom) * 0.66 + 0.05,
          0.05,
          soft,
        );
      if (opening.window.glass !== false) {
        const pane = this.id("glass");
        along("glass", a + rim, b - rim, bottom + 0.03, top - rim, 0.02, {
          owner: pane,
          pierce: 0.95,
        });
      }
      if (opening.window.bars)
        for (let k = a + 0.16; k < b - 0.05; k += 0.17)
          along(
            "metal",
            k - 0.011,
            k + 0.011,
            bottom,
            top,
            0.022,
            {
              ...soft,
              color: 0x2c2f2c,
            },
            depth / 2 - 0.03,
          );
    } else {
      along("metal", a, b, bottom - 0.02, bottom + 0.012, depth + 0.02, {
        ...soft,
        color: 0x3b3e3a,
      });
    }
    if (opening.door) {
      const { kind, id, key, sealed, flip } = opening.door;
      const hinge = flip ? b - rim : a + rim;
      this.door({
        id,
        x: axis === "x" ? x + hinge : x + middle,
        y: y + bottom,
        z: axis === "x" ? z + middle : z + hinge,
        width: b - a - rim * 2,
        height: top - bottom - rim,
        axis,
        sign: flip ? -1 : 1,
        kind,
        key,
        sealed,
      });
    }
  }

  /** A walk-in building. Positions in the lists are measured from its centre. */
  building(spec: BuildingSpec) {
    const { x, z, w, d } = spec;
    const y = spec.y ?? 0;
    const floors = spec.floors ?? 1;
    const storey = spec.storey ?? 3.2;
    const color = spec.color ?? 0xffffff;
    const inside = spec.inside ?? 0xd9d8c8;
    const trim = spec.trim ?? 0x4d5548;
    const floorMat = spec.floorMat ?? "tiles";
    const inner = 0.12;
    const dado =
      spec.dado === null
        ? undefined
        : { height: 1.25, color: spec.dado ?? 0x93a595 };

    // Ground slab, a little above the yard.
    this.solid(
      "concrete",
      x - w / 2 - 0.05,
      y - 0.4,
      z - d / 2 - 0.05,
      x + w / 2 + 0.05,
      y + 0.08,
      z + d / 2 + 0.05,
      { color: 0xb9b8ae },
    );
    this.solid(
      floorMat,
      x - w / 2 + WALL,
      y + 0.08,
      z - d / 2 + WALL,
      x + w / 2 - WALL,
      y + 0.1,
      z + d / 2 - WALL,
    );

    for (let floor = 0; floor < floors; floor += 1) {
      const base = y + 0.1 + floor * storey;
      const height = storey - (floor === floors - 1 ? 0 : 0);
      const sides: Array<[Side, "x" | "z", number, number, number, 1 | -1]> = [
        ["n", "x", x, z - d / 2 + WALL / 2, w, -1],
        ["s", "x", x, z + d / 2 - WALL / 2, w, 1],
        ["w", "z", x - w / 2 + WALL / 2, z, d - WALL * 2, -1],
        ["e", "z", x + w / 2 - WALL / 2, z, d - WALL * 2, 1],
      ];
      for (const [side, axis, cx, cz, length, out] of sides) {
        const openings: Opening[] = [];
        for (const door of spec.doors ?? [])
          if (door.side === side && (door.floor ?? 0) === floor)
            openings.push({
              at: door.at,
              width: door.width ?? 1.15,
              bottom: 0,
              top: door.height ?? 2.2,
              door: door.open
                ? undefined
                : {
                    kind: door.kind ?? "steel",
                    id: door.id,
                    key: door.key,
                    sealed: door.sealed,
                    flip: door.flip,
                  },
            });
        for (const window of spec.windows ?? [])
          if (window.side === side && (window.floor ?? 0) === floor) {
            const sill = window.sill ?? 1;
            openings.push({
              at: window.at,
              width: window.width ?? 1.3,
              bottom: sill,
              top: sill + (window.height ?? 1.25),
              window: { bars: window.bars },
            });
          }
        const split = WALL / 2 - inner;
        this.wall({
          axis,
          x: cx,
          z: cz,
          y: base,
          length,
          height,
          trim,
          openings,
          layers:
            out > 0
              ? [
                  {
                    mat: "plaster",
                    color: inside,
                    from: -WALL / 2,
                    to: -split,
                    dado,
                  },
                  { mat: spec.wall, color, from: -split, to: WALL / 2 },
                ]
              : [
                  { mat: spec.wall, color, from: -WALL / 2, to: split },
                  {
                    mat: "plaster",
                    color: inside,
                    from: split,
                    to: WALL / 2,
                    dado,
                  },
                ],
        });
        for (const door of spec.doors ?? [])
          if (
            door.side === side &&
            (door.floor ?? 0) === floor &&
            door.lamp !== false
          ) {
            const reach = WALL / 2 + 0.02;
            const lx = axis === "x" ? cx + door.at : cx + out * reach;
            const lz = axis === "x" ? cz + out * reach : cz + door.at;
            this.wallLamp(lx, base + (door.height ?? 2.2) + 0.35, lz, side);
          }
      }

      for (const room of spec.rooms ?? [])
        if ((room.floor ?? 0) === floor)
          this.wall({
            axis: room.axis,
            x: room.axis === "x" ? x + (room.from + room.to) / 2 : x + room.at,
            z: room.axis === "x" ? z + room.at : z + (room.from + room.to) / 2,
            y: base,
            length: room.to - room.from,
            height: storey - SLAB,
            trim,
            pierce: 0.4,
            openings: (room.doors ?? []).map((door) => ({
              at: door.at - (room.from + room.to) / 2,
              width: door.width ?? 1.05,
              bottom: 0,
              top: 2.15,
              door: door.open
                ? undefined
                : {
                    kind: door.kind ?? "wood",
                    id: door.id,
                    key: door.key,
                    sealed: door.sealed,
                    flip: door.flip,
                  },
            })),
            layers: [
              { mat: "plaster", color: inside, from: -0.08, to: 0.08, dado },
            ],
          });

      // Ceiling slab, or the floor of the next storey, with a stair well cut out.
      const top = base + storey;
      const last = floor === floors - 1;
      const holes: Array<[number, number, number, number]> = [];
      for (const stair of spec.stairs ?? [])
        if ((stair.floor ?? 0) === floor && !last)
          holes.push(this.stairs(stair, x, base, z, storey));
      if (last && spec.roofHole) holes.push(spec.roofHole);
      if (!last || (spec.roof ?? "flat") !== "none")
        this.slab(
          x - w / 2 + (last ? -0.2 : WALL),
          z - d / 2 + (last ? -0.2 : WALL),
          x + w / 2 - (last ? -0.2 : WALL),
          z + d / 2 - (last ? -0.2 : WALL),
          last ? top : top - SLAB,
          last ? top + SLAB : top - 0.02,
          holes.map(([a, b, c, e]) => [x + a, z + b, x + c, z + e]),
          "plaster",
          last ? 0xc9c8bd : 0xdedcd0,
        );
      if (!last)
        this.slab(
          x - w / 2 + WALL,
          z - d / 2 + WALL,
          x + w / 2 - WALL,
          z + d / 2 - WALL,
          top - 0.02,
          top,
          holes.map(([a, b, c, e]) => [x + a, z + b, x + c, z + e]),
          floorMat,
          0xffffff,
        );
    }

    this.roof(spec, y + 0.1 + floors * storey);
    this.facadeDetails(spec, y, floors * storey);
  }

  private slab(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    y0: number,
    y1: number,
    holes: Array<[number, number, number, number]>,
    mat: MaterialId,
    color: number,
  ) {
    let pieces: Array<[number, number, number, number]> = [[x0, z0, x1, z1]];
    for (const [hx0, hz0, hx1, hz1] of holes)
      pieces = pieces.flatMap(([a, b, c, e]) => {
        if (hx1 <= a || hx0 >= c || hz1 <= b || hz0 >= e)
          return [[a, b, c, e] as [number, number, number, number]];
        const parts: Array<[number, number, number, number]> = [
          [a, b, c, Math.max(b, hz0)],
          [a, Math.min(e, hz1), c, e],
          [a, Math.max(b, hz0), Math.max(a, hx0), Math.min(e, hz1)],
          [Math.min(c, hx1), Math.max(b, hz0), c, Math.min(e, hz1)],
        ];
        return parts.filter(([p, q, r, s]) => r - p > 0.01 && s - q > 0.01);
      });
    for (const [a, b, c, e] of pieces)
      this.solid(mat, a, y0, b, c, y1, e, { color });
  }

  /** Builds a straight flight and returns the stair well, from the building centre. */
  private stairs(
    stair: StairSpec,
    cx: number,
    base: number,
    cz: number,
    storey: number,
  ): [number, number, number, number] {
    const count = Math.round(storey / 0.2);
    const rise = storey / count;
    const run = 0.28;
    const length = count * run;
    const [dx, dz] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[
      stair.dir
    ];
    const half = stair.width / 2;
    for (let k = 0; k < count; k += 1) {
      const from = k * run;
      const to = from + run;
      const x0 = cx + stair.x + (dx ? Math.min(dx * from, dx * to) : -half);
      const x1 = cx + stair.x + (dx ? Math.max(dx * from, dx * to) : half);
      const z0 = cz + stair.z + (dz ? Math.min(dz * from, dz * to) : -half);
      const z1 = cz + stair.z + (dz ? Math.max(dz * from, dz * to) : half);
      this.solid(
        "concrete",
        x0,
        Math.max(base, base + (k + 1) * rise - 0.5),
        z0,
        x1,
        base + (k + 1) * rise,
        z1,
        { color: 0xc9c7bc },
      );
      if (k % 3 === 1)
        for (const side of [-1, 1])
          this.trim(
            "metal",
            cx + stair.x + (dx ? dx * (from + run / 2) : side * (half - 0.05)),
            base + (k + 1) * rise,
            cz + stair.z + (dz ? dz * (from + run / 2) : side * (half - 0.05)),
            0.035,
            0.95,
            0.035,
            0x3f463d,
          );
    }
    // Railing around the stair well upstairs, open where the flight arrives.
    const deck = base + storey;
    const rail = (ax: number, az: number, bx: number, bz: number) => {
      const w = Math.max(0.05, Math.abs(bx - ax));
      const d = Math.max(0.05, Math.abs(bz - az));
      const mx = cx + stair.x + (ax + bx) / 2;
      const mz = cz + stair.z + (az + bz) / 2;
      this.box("metal", mx, deck, mz, w, 1, d, {
        draw: false,
        bullets: false,
        sight: false,
      });
      for (const h of [0.5, 0.95])
        this.trim("metal", mx, deck + h, mz, w, 0.04, d, 0x3f463d);
      const posts = Math.max(1, Math.round(Math.max(w, d) / 1.1));
      for (let k = 0; k <= posts; k += 1)
        this.trim(
          "metal",
          cx + stair.x + ax + ((bx - ax) * k) / posts,
          deck,
          cz + stair.z + az + ((bz - az) * k) / posts,
          0.045,
          0.98,
          0.045,
          0x3f463d,
        );
    };
    const out = half + 0.04;
    for (const side of [-out, out]) {
      if (dx) rail(0, side, dx * length, side);
      else rail(side, 0, side, dz * length);
    }
    if (dx) rail(-dx * 0.04, -out, -dx * 0.04, out);
    else rail(-out, -dz * 0.04, out, -dz * 0.04);
    return dx
      ? [
          Math.min(stair.x, stair.x + dx * length),
          stair.z - half,
          Math.max(stair.x, stair.x + dx * length),
          stair.z + half,
        ]
      : [
          stair.x - half,
          Math.min(stair.z, stair.z + dz * length),
          stair.x + half,
          Math.max(stair.z, stair.z + dz * length),
        ];
  }

  private roof(spec: BuildingSpec, top: number) {
    const { x, z, w, d } = spec;
    const style = spec.roof ?? "flat";
    if (style === "none") return;
    const y = top + SLAB;
    if (style === "flat") {
      const holes: Array<[number, number, number, number]> = spec.roofHole
        ? [
            [
              x + spec.roofHole[0],
              z + spec.roofHole[1],
              x + spec.roofHole[2],
              z + spec.roofHole[3],
            ],
          ]
        : [];
      this.slab(
        x - w / 2,
        z - d / 2,
        x + w / 2,
        z + d / 2,
        y,
        y + 0.03,
        holes,
        "roof",
        0xffffff,
      );
      if (spec.parapet !== false) {
        const h = 0.55;
        const o = 0.2;
        const color = 0xc4c3b8;
        this.solid(
          "concrete",
          x - w / 2 - o,
          y,
          z - d / 2 - o,
          x + w / 2 + o,
          y + h,
          z - d / 2 + 0.1,
          { color },
        );
        this.solid(
          "concrete",
          x - w / 2 - o,
          y,
          z + d / 2 - 0.1,
          x + w / 2 + o,
          y + h,
          z + d / 2 + o,
          { color },
        );
        this.solid(
          "concrete",
          x - w / 2 - o,
          y,
          z - d / 2 + 0.1,
          x - w / 2 + 0.1,
          y + h,
          z + d / 2 - 0.1,
          { color },
        );
        this.solid(
          "concrete",
          x + w / 2 - 0.1,
          y,
          z - d / 2 + 0.1,
          x + w / 2 + o,
          y + h,
          z + d / 2 - 0.1,
          { color },
        );
      }
      return;
    }
    // Stepped courses read as a pitched metal roof and stay cheap to collide with.
    const along = w >= d ? "x" : "z";
    const span = (along === "x" ? d : w) + 0.9;
    const length = (along === "x" ? w : d) + 0.7;
    const courses = Math.max(5, Math.round(span / 1.1));
    const step = span / 2 / courses;
    const rise = (span * 0.17) / courses;
    const color = spec.roofColor ?? 0x6c7466;
    for (let k = 0; k < courses; k += 1) {
      const half = span / 2 - k * step;
      const y0 = y + k * rise;
      for (const side of [-1, 1]) {
        const a = side < 0 ? -half : half - step - 0.12;
        const b = side < 0 ? -half + step + 0.12 : half;
        if (along === "x")
          this.solid(
            "corrugated",
            x - length / 2,
            y0,
            z + a,
            x + length / 2,
            y0 + rise + 0.03,
            z + b,
            { color },
          );
        else
          this.solid(
            "corrugated",
            x + a,
            y0,
            z - length / 2,
            x + b,
            y0 + rise + 0.03,
            z + length / 2,
            { color },
          );
      }
      if (k < courses - 1) {
        const inset = span / 2 - k * step - step;
        for (const end of [-1, 1]) {
          const at = end * ((along === "x" ? w : d) / 2 - 0.1);
          if (along === "x")
            this.solid(
              spec.wall,
              x + at - 0.1,
              y0,
              z - inset,
              x + at + 0.1,
              y0 + rise,
              z + inset,
              { color: spec.color },
            );
          else
            this.solid(
              spec.wall,
              x - inset,
              y0,
              z + at - 0.1,
              x + inset,
              y0 + rise,
              z + at + 0.1,
              { color: spec.color },
            );
        }
      }
    }
  }

  private facadeDetails(spec: BuildingSpec, y: number, height: number) {
    const { x, z, w, d } = spec;
    // Drain pipes on the corners.
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      this.trim(
        "metal",
        x + sx * (w / 2 - 0.35),
        y,
        z + sz * (d / 2 + 0.07),
        0.1,
        height,
        0.1,
        0x6e7268,
      );
      for (let k = 1; k < height; k += 1.6)
        this.trim(
          "metal",
          x + sx * (w / 2 - 0.35),
          y + k,
          z + sz * (d / 2 + 0.05),
          0.15,
          0.05,
          0.12,
          0x4f534c,
        );
    }
  }

  ladder(x: number, z: number, y0: number, y1: number, side: Side) {
    const yaw = { n: Math.PI, s: 0, e: Math.PI / 2, w: -Math.PI / 2 }[side];
    this.level.ladders.push({ x, z, y0, y1, yaw });
  }

  /** Guard tower with a cabin, ladder, and lamp. The ladder is on the given side. */
  tower(
    x: number,
    z: number,
    ladderSide: Side,
    options: {
      height?: number;
      searchlight?: number;
      soldier?: Partial<SoldierSpawn> | null;
    } = {},
  ) {
    const ground = this.level.terrain.height(x, z);
    const height = options.height ?? 6;
    const y = ground + height;
    const steel = 0x59614f;
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      this.box(
        "concrete",
        x + sx * 1.35,
        ground - 0.4,
        z + sz * 1.35,
        0.55,
        0.65,
        0.55,
        { color: 0xc4c2b6 },
      );
      this.box(
        "metal",
        x + sx * 1.35,
        ground,
        z + sz * 1.35,
        0.2,
        height + 2.9,
        0.2,
        { color: steel },
      );
    }
    for (let k = 1; k < height - 0.5; k += 1.9)
      for (const s of [-1, 1]) {
        this.box("metal", x, ground + k, z + s * 1.35, 2.6, 0.12, 0.1, {
          color: steel,
          block: false,
        });
        this.box("metal", x + s * 1.35, ground + k, z, 0.1, 0.12, 2.6, {
          color: steel,
          block: false,
        });
      }
    this.solid("wood", x - 1.75, y - 0.16, z - 1.75, x + 1.75, y, z + 1.75, {
      color: 0xb7ab98,
    });
    this.solid(
      "metal",
      x - 1.8,
      y - 0.28,
      z - 1.8,
      x + 1.8,
      y - 0.16,
      z + 1.8,
      { color: steel },
    );
    const gap = ladderSide;
    for (const side of ["n", "s", "e", "w"] as Side[]) {
      const out = side === "n" || side === "w" ? -1 : 1;
      const alongX = side === "n" || side === "s";
      const segments: Array<[number, number]> =
        side === gap
          ? [
              [-1.75, -0.45],
              [0.45, 1.75],
            ]
          : [[-1.75, 1.75]];
      for (const [a, b] of segments) {
        if (alongX)
          this.solid(
            "corrugated",
            x + a,
            y,
            z + out * 1.72 - 0.05,
            x + b,
            y + 1.05,
            z + out * 1.72 + 0.05,
            { color: 0x7d8570, pierce: 0.4 },
          );
        else
          this.solid(
            "corrugated",
            x + out * 1.72 - 0.05,
            y,
            z + a,
            x + out * 1.72 + 0.05,
            y + 1.05,
            z + b,
            { color: 0x7d8570, pierce: 0.4 },
          );
      }
    }
    this.solid(
      "corrugated",
      x - 2.2,
      y + 2.75,
      z - 2.2,
      x + 2.2,
      y + 2.85,
      z + 2.2,
      { color: 0x66705c },
    );
    this.solid(
      "corrugated",
      x - 1.5,
      y + 2.85,
      z - 1.5,
      x + 1.5,
      y + 3.05,
      z + 1.5,
      { color: 0x66705c },
    );
    const [dx, dz] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[
      ladderSide
    ];
    const opposite = { n: "s", s: "n", e: "w", w: "e" }[ladderSide] as Side;
    this.ladder(x + dx * 1.98, z + dz * 1.98, ground, y, opposite);
    this.light({ x, y: y + 2.4, z, color: 0xffd8a0, power: 5, range: 8 });
    if (options.searchlight !== undefined)
      this.level.searchlights.push({
        x: x - dx * 1.6,
        y: y + 1.45,
        z: z - dz * 1.6,
        yaw: options.searchlight,
        sweep: 0.9,
        reach: 42,
      });
    if (options.soldier !== null)
      this.level.soldiers.push({
        role: "guard",
        x,
        z,
        y,
        yaw: Math.atan2(-dx, -dz),
        fixed: true,
        ...options.soldier,
      });
    return y;
  }

  /** Chain-link fence with barbed wire. */
  fence(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    options: {
      height?: number;
      id?: string;
      wire?: boolean;
      floor?: number;
    } = {},
  ) {
    const height = options.height ?? 2.6;
    const owner = options.id ? `fence-${options.id}` : undefined;
    this.level.fences.push({
      x0,
      z0,
      x1,
      z1,
      height,
      id: owner,
      wire: options.wire ?? true,
      floor: options.floor,
    });
    const y =
      options.floor ??
      Math.min(
        this.level.terrain.height(x0, z0),
        this.level.terrain.height(x1, z1),
      );
    this.solid(
      "mesh",
      Math.min(x0, x1) - 0.06,
      y - (options.floor === undefined ? 0.5 : 0),
      Math.min(z0, z1) - 0.06,
      Math.max(x0, x1) + 0.06,
      y + height + 0.5,
      Math.max(z0, z1) + 0.06,
      { draw: false, owner },
    );
  }

  /** Concrete perimeter wall. */
  perimeterWall(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    height = 3,
    color = 0xc6c4b8,
  ) {
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    const length = alongX ? x1 - x0 : z1 - z0;
    const panels = Math.max(1, Math.round(Math.abs(length) / 3));
    for (let k = 0; k < panels; k += 1) {
      const a = (length * k) / panels;
      const b = (length * (k + 1)) / panels;
      if (alongX) {
        this.solid(
          "concrete",
          x0 + Math.min(a, b) + 0.02,
          -0.5,
          z0 - 0.11,
          x0 + Math.max(a, b) - 0.02,
          height,
          z0 + 0.11,
          { color },
        );
        this.box("concrete", x0 + a, -0.5, z0, 0.36, height + 0.65, 0.36, {
          color: 0xb5b3a7,
        });
      } else {
        this.solid(
          "concrete",
          x0 - 0.11,
          -0.5,
          z0 + Math.min(a, b) + 0.02,
          x0 + 0.11,
          height,
          z0 + Math.max(a, b) - 0.02,
          { color },
        );
        this.box("concrete", x0, -0.5, z0 + a, 0.36, height + 0.65, 0.36, {
          color: 0xb5b3a7,
        });
      }
    }
    this.box("concrete", x1, -0.5, z1, 0.36, height + 0.65, 0.36, {
      color: 0xb5b3a7,
    });
    this.level.fences.push({
      x0,
      z0,
      x1,
      z1,
      height: height,
      wire: true,
      id: "wall-top",
    });
  }

  interactive(entry: Interactive) {
    this.level.interactives.push(entry);
  }

  soldier(entry: SoldierSpawn) {
    this.level.soldiers.push(entry);
  }

  /** Fills a square map with forest, leaving clear areas free. */
  forest(options: {
    random: () => number;
    count: number;
    half: number;
    clear: (x: number, z: number) => boolean;
    density?: (x: number, z: number) => number;
    spacing?: number;
  }) {
    const { random, half } = options;
    const spacing = options.spacing ?? 2.6;
    const taken = new Set<string>();
    let placed = 0;
    for (let k = 0; k < options.count * 12 && placed < options.count; k += 1) {
      const x = (random() * 2 - 1) * half;
      const z = (random() * 2 - 1) * half;
      if (options.clear(x, z) || random() > (options.density?.(x, z) ?? 1))
        continue;
      const key = `${Math.round(x / spacing)}:${Math.round(z / spacing)}`;
      if (taken.has(key)) continue;
      taken.add(key);
      placed += 1;
      const roll = random();
      const kind =
        roll < 0.34
          ? "firA"
          : roll < 0.58
            ? "pineA"
            : roll < 0.8
              ? "pineB"
              : "firS";
      const scale = 0.75 + random() * 0.5;
      this.level.trees.push({ kind, x, z, scale, yaw: random() * Math.PI * 2 });
      if (Math.abs(x) < half && Math.abs(z) < half && kind !== "firS") {
        const y = this.level.terrain.height(x, z);
        const r = 0.2 * scale;
        this.solid("wood", x - r, y - 1, z - r, x + r, y + 8, z + r, {
          draw: false,
        });
      }
    }
  }

  rocks(options: {
    random: () => number;
    count: number;
    half: number;
    clear: (x: number, z: number) => boolean;
  }) {
    const { random, half } = options;
    let placed = 0;
    for (let k = 0; k < options.count * 10 && placed < options.count; k += 1) {
      const x = (random() * 2 - 1) * half;
      const z = (random() * 2 - 1) * half;
      if (options.clear(x, z)) continue;
      placed += 1;
      const roll = random();
      const kind =
        roll < 0.3
          ? "rockA"
          : roll < 0.62
            ? "rockB"
            : roll < 0.8
              ? "rockC"
              : roll < 0.92
                ? "log"
                : "stump";
      const rock = kind.startsWith("rock");
      const scale = rock ? 1.4 + random() ** 2 * 9 : 0.9 + random() * 0.5;
      this.level.rocks.push({ kind, x, z, scale, yaw: random() * Math.PI * 2 });
      const y = this.level.terrain.height(x, z);
      if (rock && scale > 3) {
        const r = scale * (kind === "rockB" ? 0.075 : 0.12);
        this.solid(
          "concrete",
          x - r,
          y - 1,
          z - r,
          x + r,
          y + scale * 0.12,
          z + r,
          { draw: false },
        );
      }
      if (kind === "stump")
        this.solid(
          "wood",
          x - 0.4,
          y - 0.5,
          z - 0.4,
          x + 0.4,
          y + 0.4 * scale,
          z + 0.4,
          { draw: false },
        );
    }
  }
}

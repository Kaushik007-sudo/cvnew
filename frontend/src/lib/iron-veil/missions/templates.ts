import type { BuildingSpec, LevelBuilder, Side } from "../builder";
import type { Interactive, InteractiveKind } from "../level";
import { furnishBarracks, furnishOffice } from "./shared";

const YAW: Record<Side, number> = {
  s: 0,
  e: Math.PI / 2,
  n: Math.PI,
  w: -Math.PI / 2,
};

const SUPPLIES: Partial<Record<InteractiveKind, [string, number]>> = {
  ammo: ["Take ammunition", 0.6],
  medkit: ["Take medkit", 0],
  armor: ["Take body armour", 0.6],
  grenades: ["Take grenades", 0.4],
  charges: ["Take C-4 charges", 1],
  alarm: ["Disable alarm panel", 1.4],
};

/** Adds something to use. `side` is the side it faces, where the player stands. */
export function item(
  build: LevelBuilder,
  id: string,
  kind: InteractiveKind,
  x: number,
  y: number,
  z: number,
  side: Side,
  options: Partial<Interactive> = {},
) {
  const [label, hold] = SUPPLIES[kind] ?? ["Use", 1];
  build.interactive({
    id,
    kind,
    x,
    y,
    z,
    yaw: YAW[side],
    label,
    hold,
    ...options,
  });
}

/** Sleeping quarters for a squad, with a washroom at the east end. */
export function barracks(
  build: LevelBuilder,
  x: number,
  z: number,
  options: {
    y?: number;
    color?: number;
    roofColor?: number;
    wall?: BuildingSpec["wall"];
    id: string;
  },
) {
  const y = options.y ?? 0;
  build.building({
    x,
    z,
    y,
    w: 23,
    d: 9,
    wall: options.wall ?? "corrugated",
    color: options.color ?? 0x8b9379,
    roof: "pitched",
    roofColor: options.roofColor ?? 0x6a7260,
    doors: [
      { side: "s", at: 0, width: 1.4, id: `${options.id}-front` },
      { side: "e", at: 0, id: `${options.id}-side` },
    ],
    windows: [-9, -5.5, 4.5, 8.6].flatMap((at) => [
      { side: "n" as const, at },
      { side: "s" as const, at },
    ]),
    rooms: [{ axis: "z", at: 7, from: -4.2, to: 4.2, doors: [{ at: 0 }] }],
  });
  furnishBarracks(build, x - 3.8, z, 15, 8.4, y + 0.1);
  build.prop("sink", x + 9, z - 3.75, { y: y + 0.1 });
  build.prop("bench", x + 10, z + 3.6, { y: y + 0.1, turn: 2 });
  build.ceilingLamp(x + 9, y + 3, z, 5);
  item(build, `${options.id}-med`, "medkit", x + 9, y + 1.05, z - 3.6, "s");
}

/** One-room hut with a desk, a door, and a window on each free side. */
export function hut(
  build: LevelBuilder,
  x: number,
  z: number,
  options: {
    y?: number;
    w?: number;
    d?: number;
    door: Side;
    id: string;
    key?: string;
    wall?: BuildingSpec["wall"];
    color?: number;
    storey?: number;
    windows?: boolean;
    desk?: boolean;
  },
) {
  const y = options.y ?? 0;
  const w = options.w ?? 6;
  const d = options.d ?? 5;
  const opposite = { n: "s", s: "n", e: "w", w: "e" }[options.door] as Side;
  build.building({
    x,
    z,
    y,
    w,
    d,
    wall: options.wall ?? "brick",
    color: options.color ?? 0xb4aea8,
    storey: options.storey ?? 2.9,
    floorMat: "slab",
    doors: [{ side: options.door, at: 0, id: options.id, key: options.key }],
    windows:
      options.windows === false
        ? []
        : (["n", "s", "e", "w"] as Side[])
            .filter((side) => side !== options.door)
            .map((side) => ({
              side,
              at: 0,
              sill: 1.1,
              height: 1,
              width: side === opposite ? 1.6 : 1.1,
            })),
  });
  build.ceilingLamp(x, y + (options.storey ?? 2.9) - 0.15, z, 6);
  if (options.desk)
    furnishOffice(build, x + w / 2 - 1.4, z + d / 2 - 1.2, 0, y + 0.1);
}

/** Large shed with shelves, crates, and a gate on the given long or short side. */
export function warehouse(
  build: LevelBuilder,
  x: number,
  z: number,
  options: {
    y?: number;
    w?: number;
    d?: number;
    gate: Side;
    back: Side;
    id: string;
    color?: number;
    roofColor?: number;
    height?: number;
    random: () => number;
    empty?: boolean;
    gateWidth?: number;
  },
) {
  const y = options.y ?? 0;
  const w = options.w ?? 26;
  const d = options.d ?? 18;
  const height = options.height ?? 6.2;
  build.building({
    x,
    z,
    y,
    w,
    d,
    wall: "corrugated",
    color: options.color ?? 0x7f8c93,
    storey: height,
    dado: null,
    roof: "pitched",
    roofColor: options.roofColor ?? 0x5f676b,
    floorMat: "slab",
    inside: 0xb8bab0,
    doors: [
      {
        side: options.gate,
        at: 0,
        width: options.gateWidth ?? 4.6,
        height: Math.min(4.6, height - 1),
        kind: "gate",
        id: `${options.id}-gate`,
        open: true,
      },
      { side: options.back, at: 3, id: `${options.id}-back` },
    ],
    windows: (["n", "s"] as const).flatMap((side) =>
      [-0.3, 0.3].map((share) => ({
        side,
        at: share * w,
        sill: height - 1.9,
        height: 1,
        width: 2.4,
      })),
    ),
  });
  for (const sx of [-0.27, 0.27])
    for (const sz of [-0.24, 0.24])
      build.ceilingLamp(x + sx * w, y + height - 0.3, z + sz * d, 20);
  if (options.empty) return;
  const { random } = options;
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const cx = x + sx * (w / 2 - 2.6);
    const cz = z + sz * (d / 2 - 2.6);
    for (let k = 0; k < 4; k += 1)
      build.prop(
        "crate",
        cx + (k % 2) * -sx * 1.32,
        cz + (k >> 1) * -sz * 1.32,
        {
          y: y + 0.1,
          tilt: (random() - 0.5) * 0.12,
        },
      );
    build.prop("crate", cx, cz, { y: y + 1.3, tilt: (random() - 0.5) * 0.2 });
  }
  build.prop("shelf", x - 3, z, { y: y + 0.1 });
  build.prop("shelf", x + 3, z, { y: y + 0.1 });
  build.prop("pallet", x, z + 2.6, { y: y + 0.1 });
}

/** Scatters cover over open ground. It keeps a walking gap around everything that is already there. */
export function clutter(
  build: LevelBuilder,
  random: () => number,
  rect: [x0: number, z0: number, x1: number, z1: number],
  count: number,
  options: {
    y?: number;
    keep?: (x: number, z: number) => boolean;
    gap?: number;
  } = {},
) {
  const gap = options.gap ?? 1.7;
  const kinds = [
    { kind: "container", w: 2.44, d: 6.06 },
    { kind: "crate", w: 1.2, d: 1.2 },
    { kind: "crate", w: 2.6, d: 1.3 },
    { kind: "sandbags", w: 2.6, d: 0.7 },
    { kind: "barrierBlock", w: 2.4, d: 0.55 },
    { kind: "barrel", w: 1.2, d: 0.6 },
    { kind: "pallet", w: 1.2, d: 1 },
    { kind: "tireStack", w: 1, d: 1 },
    { kind: "jeep", w: 1.8, d: 4.1 },
  ] as const;
  const colors = [0x4d5b46, 0x7a5a3a, 0x51606b, 0x6b4a36];
  let placed = 0;
  for (let k = 0; k < count * 30 && placed < count; k += 1) {
    const x = rect[0] + random() * (rect[2] - rect[0]);
    const z = rect[1] + random() * (rect[3] - rect[1]);
    const pick = kinds[Math.floor(random() * kinds.length)];
    const turn = Math.floor(random() * 4);
    const w = (turn % 2 ? pick.d : pick.w) / 2 + gap;
    const d = (turn % 2 ? pick.w : pick.d) / 2 + gap;
    if (options.keep?.(x, z)) continue;
    const y = options.y ?? build.level.terrain.height(x, z);
    const busy =
      build.level.solids.some(
        (solid) =>
          solid.block &&
          solid.y1 > y + 0.15 &&
          solid.y0 < y + 3 &&
          solid.x0 < x + w &&
          solid.x1 > x - w &&
          solid.z0 < z + d &&
          solid.z1 > z - d,
      ) ||
      build.level.soldiers.some((one) =>
        [one, ...(one.patrol ?? [])].some(
          (stop) =>
            Math.abs(stop.x - x) < w + 0.4 && Math.abs(stop.z - z) < d + 0.4,
        ),
      );
    if (busy) continue;
    placed += 1;
    const tilt = pick.kind === "crate" ? (random() - 0.5) * 0.25 : 0;
    build.prop(pick.kind, x, z, {
      y,
      turn,
      tilt,
      color:
        pick.kind === "container"
          ? colors[Math.floor(random() * colors.length)]
          : undefined,
    });
    if (pick.w === 2.6 && pick.kind === "crate")
      build.prop("crate", x + (turn % 2 ? 0 : 1.3), z + (turn % 2 ? 1.3 : 0), {
        y,
        tilt: -tilt,
      });
    if (pick.kind === "crate" && random() < 0.5)
      build.prop("crate", x, z, { y: y + 1.2, tilt: -tilt * 1.5 });
    if (pick.kind === "barrel") build.prop("barrel", x + 0.62, z + 0.05, { y });
  }
}

/** Swing gate of two leaves with a barrier in front, in a wall that runs along x. */
export function mainGate(
  build: LevelBuilder,
  x: number,
  z: number,
  y: number,
  barrier: 1 | -1 = 1,
) {
  for (const sign of [1, -1] as const)
    build.door({
      id: sign > 0 ? "gate-w" : "gate-e",
      x: x - sign * 5.4,
      y,
      z,
      width: 5.3,
      height: 2.7,
      axis: "x",
      sign,
      kind: "gate",
    });
  build.door({
    id: "barrier",
    x: x - 3.6,
    y,
    z: z + barrier * 6,
    width: 7,
    height: 1.2,
    axis: "x",
    sign: 1,
    kind: "barrier",
  });
}

/** Dresses a bare hall: pillars, pipes under the ceiling, wall ducts, and floor markings. */
export function dressHall(
  build: LevelBuilder,
  rect: [x0: number, z0: number, x1: number, z1: number],
  y: number,
  height: number,
  options: { pillars?: Array<[number, number]>; stripe?: number } = {},
) {
  const [x0, z0, x1, z1] = rect;
  for (const [x, z] of options.pillars ?? []) {
    build.box("concrete", x, y, z, 0.7, height, 0.7, { color: 0xa9aca6 });
    build.trim("metal", x, y, z, 0.74, 1.1, 0.74, 0xc79a1c);
  }
  const top = y + height - 0.55;
  build.trim(
    "metal",
    x0 + 0.35,
    top,
    (z0 + z1) / 2,
    0.34,
    0.34,
    z1 - z0,
    0x8d938e,
  );
  build.trim(
    "metal",
    x0 + 0.8,
    top + 0.08,
    (z0 + z1) / 2,
    0.14,
    0.14,
    z1 - z0,
    0xa8501f,
  );
  build.trim(
    "metal",
    x1 - 0.35,
    top - 0.1,
    (z0 + z1) / 2,
    0.5,
    0.42,
    z1 - z0,
    0x7e8580,
  );
  build.trim(
    "metal",
    (x0 + x1) / 2,
    top,
    z0 + 0.3,
    x1 - x0,
    0.2,
    0.2,
    0x6f7c84,
  );
  const stripe = options.stripe ?? 0xc79a1c;
  const inset = 1.5;
  for (const x of [x0 + inset, x1 - inset])
    build.trim(
      "metal",
      x,
      y,
      (z0 + z1) / 2,
      0.12,
      0.006,
      z1 - z0 - inset * 2,
      stripe,
    );
  for (const z of [z0 + inset, z1 - inset])
    build.trim(
      "metal",
      (x0 + x1) / 2,
      y,
      z,
      x1 - x0 - inset * 2,
      0.006,
      0.12,
      stripe,
    );
}

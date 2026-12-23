import type { MaterialId, PropKind } from "./level";

/** One collider: x0, y0, z0, x1, y1, z1 around the prop's origin, front towards +z. */
export type PropBox = [number, number, number, number, number, number];

export type PropShape = {
  boxes: PropBox[];
  /** Sound and impact material. */
  mat: MaterialId;
  /** Share of bullet damage that passes through. */
  pierce?: number;
  /** Boxes that people can see through, by index. */
  seeThrough?: number[];
  /** Hit points, for props that can be destroyed. */
  health?: number;
};

const box = (w: number, h: number, d: number, y = 0): PropBox => [
  -w / 2,
  y,
  -d / 2,
  w / 2,
  y + h,
  d / 2,
];

/** Sizes in metres. The models in render/props are drawn to match. */
export const PROP_SHAPES: Record<PropKind, PropShape> = {
  truck: {
    mat: "metal",
    boxes: [
      [-1.2, 0.55, 1.75, 1.2, 2.65, 3.75],
      [-1.2, 0.85, -3.7, 1.2, 1.4, 1.7],
      [-1.2, 1.4, -3.7, 1.2, 2.95, 1.45],
      [-1.2, 0, 2.1, -0.8, 1, 3.1],
      [0.8, 0, 2.1, 1.2, 1, 3.1],
      [-1.2, 0, -3.1, -0.8, 1, -0.9],
      [0.8, 0, -3.1, 1.2, 1, -0.9],
    ],
  },
  jeep: {
    mat: "metal",
    boxes: [
      [-0.9, 0.35, -2.05, 0.9, 1.1, 2.05],
      [-0.85, 1.1, -1.9, 0.85, 1.85, 0.6],
    ],
  },
  apc: {
    mat: "metal",
    boxes: [
      [-1.4, 0.35, -3.6, 1.4, 2.0, 3.6],
      [-0.8, 2.0, -0.6, 0.8, 2.6, 1.2],
    ],
  },
  helicopter: {
    mat: "metal",
    boxes: [
      [-1.25, 0.5, -3.2, 1.25, 2.9, 4.6],
      [-0.4, 1.7, -9.5, 0.4, 2.7, -3.2],
      [-0.15, 2.2, -10.4, 0.15, 4.6, -9.2],
    ],
  },
  container: { mat: "metal", boxes: [box(2.44, 2.6, 6.06)] },
  crate: { mat: "wood", boxes: [box(1.2, 1.2, 1.2)], pierce: 0.35 },
  ammoCrate: { mat: "wood", boxes: [box(1.0, 0.45, 0.5)], pierce: 0.35 },
  barrel: { mat: "metal", boxes: [box(0.58, 0.9, 0.58)], pierce: 0.3 },
  fuelBarrel: { mat: "metal", boxes: [box(0.58, 0.9, 0.58)], health: 40 },
  fuelTank: { mat: "metal", boxes: [box(2.6, 2.9, 6.4)], health: 1e9 },
  generator: { mat: "metal", boxes: [box(1.6, 1.75, 3.1)] },
  bunk: {
    mat: "metal",
    boxes: [box(0.95, 0.5, 2), box(0.95, 0.24, 2, 1.32)],
    pierce: 0.5,
  },
  locker: { mat: "metal", boxes: [box(0.95, 1.9, 0.5)], pierce: 0.6 },
  desk: { mat: "wood", boxes: [box(1.6, 0.76, 0.75)], pierce: 0.5 },
  officeChair: { mat: "wood", boxes: [box(0.5, 0.5, 0.5)], pierce: 0.8 },
  monitorDesk: { mat: "metal", boxes: [box(2.4, 0.78, 0.8)], pierce: 0.5 },
  shelf: { mat: "metal", boxes: [box(2.4, 2.1, 0.6)], pierce: 0.6 },
  sofa: { mat: "wood", boxes: [box(2, 0.75, 0.85)], pierce: 0.6 },
  table: { mat: "wood", boxes: [box(2, 0.76, 0.9)], pierce: 0.6 },
  bench: { mat: "wood", boxes: [box(1.8, 0.46, 0.36)], pierce: 0.7 },
  mapBoard: { mat: "wood", boxes: [], pierce: 0.9 },
  cabinet: { mat: "metal", boxes: [box(0.9, 1.35, 0.5)], pierce: 0.5 },
  serverRack: { mat: "metal", boxes: [box(0.75, 2.05, 0.9)], pierce: 0.3 },
  safe: { mat: "metal", boxes: [box(0.8, 1.1, 0.7)] },
  sink: { mat: "metal", boxes: [box(1.2, 0.85, 0.5)], pierce: 0.5 },
  lampPost: { mat: "metal", boxes: [box(0.18, 6.5, 0.18)] },
  wallLamp: { mat: "metal", boxes: [] },
  ceilingLamp: { mat: "metal", boxes: [] },
  radarDish: { mat: "metal", boxes: [box(3, 3.4, 3)], health: 1e9 },
  radioMast: { mat: "metal", boxes: [box(1.2, 28, 1.2)], seeThrough: [0] },
  satDish: { mat: "metal", boxes: [box(1.2, 1.6, 1.2)] },
  sandbags: { mat: "sandbag", boxes: [box(2.6, 1.05, 0.7)] },
  barrierBlock: { mat: "concrete", boxes: [box(2.4, 0.9, 0.55)] },
  hedgehog: { mat: "metal", boxes: [box(1.1, 0.95, 1.1)], seeThrough: [0] },
  tent: {
    mat: "sandbag",
    boxes: [
      [-2.15, 0, -2.6, -2.05, 1.7, 2.6],
      [2.05, 0, -2.6, 2.15, 1.7, 2.6],
      [-2.1, 0, -2.65, 2.1, 1.9, -2.55],
      [-2.2, 1.75, -2.6, 2.2, 1.85, 2.6],
      [-1.1, 2.3, -2.6, 1.1, 2.4, 2.6],
    ],
    pierce: 0.9,
  },
  flagpole: { mat: "metal", boxes: [box(0.14, 9, 0.14)] },
  airUnit: { mat: "metal", boxes: [box(1, 0.75, 0.45)], pierce: 0.3 },
  pipeRun: { mat: "metal", boxes: [box(0.5, 0.45, 6)] },
  tireStack: { mat: "sandbag", boxes: [box(1, 0.95, 1)] },
  pallet: { mat: "wood", boxes: [box(1.2, 0.15, 1)], pierce: 0.8 },
  forklift: {
    mat: "metal",
    boxes: [
      [-0.55, 0.1, -1.2, 0.55, 1.05, 0.7],
      [-0.5, 1.05, -1, 0.5, 2.05, 0.35],
    ],
    seeThrough: [1],
  },
  signBoard: { mat: "metal", boxes: [], pierce: 0.9 },
  missile: { mat: "metal", boxes: [box(1.3, 1.5, 8.5)] },
  missileUp: {
    mat: "metal",
    boxes: [box(2.2, 1, 2.2), box(0.9, 10, 0.9)],
    health: 1e9,
  },
  missileLauncher: {
    mat: "metal",
    boxes: [
      [-1.4, 0, -5.1, 1.4, 1.6, 5.1],
      [-1.4, 1.6, 3.1, 1.4, 2.7, 5],
      [-0.6, 1.6, -5, 0.6, 2.8, 3.8],
    ],
    health: 1e9,
  },
  jetFighter: {
    mat: "metal",
    boxes: [
      [-0.9, 1, -6.5, 0.9, 2.6, 7],
      [-4.6, 1.4, -4, 4.6, 1.8, 0.5],
      [-1.5, 2.2, -6.8, 1.5, 4.4, -4.8],
    ],
    health: 1e9,
  },
  transformer: { mat: "metal", boxes: [box(1.8, 2, 1.4)] },
  waterTower: { mat: "metal", boxes: [box(3.4, 9, 3.4)], seeThrough: [0] },
  bed: { mat: "metal", boxes: [box(0.95, 0.5, 2)], pierce: 0.6 },
  cellBars: {
    mat: "metal",
    boxes: [box(3, 2.8, 0.08)],
    seeThrough: [0],
    pierce: 0.8,
  },
  tableLab: { mat: "metal", boxes: [box(2.2, 0.9, 0.9)], pierce: 0.4 },
  reactorCore: { mat: "metal", boxes: [box(3.6, 4.6, 3.6)] },
  consoleBank: { mat: "metal", boxes: [box(3, 1.15, 0.9)], pierce: 0.2 },
  campfire: { mat: "wood", boxes: [box(0.8, 0.3, 0.8)] },
  loudspeaker: { mat: "metal", boxes: [box(0.16, 4.8, 0.16)] },
  railWagon: { mat: "metal", boxes: [box(2.6, 3.9, 11.4)] },
  boat: { mat: "metal", boxes: [box(2, 0.8, 6)] },
  screenWall: { mat: "metal", boxes: [box(5, 3, 0.2)] },
  toolCart: { mat: "metal", boxes: [box(0.9, 0.95, 0.5)], pierce: 0.4 },
};

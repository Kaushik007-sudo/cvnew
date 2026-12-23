import type { Prop } from "../level";
import type { Kit } from "./kit";

export const OLIVE = 0x4c5438;
export const DARK = 0x1d1f1c;
export const RUBBER = { rough: 0.92, metal: 0 };
export const STEEL = { rough: 0.38, metal: 0.85 };
export const PAINT = { rough: 0.6, metal: 0.1, bevel: 0.02 };
export const GLASS = { rough: 0.08, metal: 0.4 };

export type Draw = (kit: Kit, tint: number, prop: Prop) => void;

export function wheel(
  kit: Kit,
  x: number,
  z: number,
  radius: number,
  width: number,
  outer: 1 | -1,
) {
  const side = outer * width * 0.5;
  kit.cylinder(
    "plain",
    0x171716,
    x,
    radius,
    z,
    radius * 0.86,
    radius,
    width * 0.18,
    "x",
    18,
    RUBBER,
  );
  kit.cylinder(
    "plain",
    0x1a1a19,
    x,
    radius,
    z,
    radius,
    radius,
    width * 0.7,
    "x",
    18,
    RUBBER,
  );
  kit.cylinder(
    "plain",
    0x171716,
    x + side * 0.7,
    radius,
    z,
    outer > 0 ? radius : radius * 0.88,
    outer > 0 ? radius * 0.88 : radius,
    width * 0.3,
    "x",
    18,
    RUBBER,
  );
  // Tread blocks
  for (let k = 0; k < 18; k += 1)
    kit.at(x, radius, z, [(k / 18) * Math.PI * 2, 0, 0], () => {
      kit.box(
        "plain",
        0x141413,
        0,
        radius * 1.005,
        0,
        width * 0.68,
        radius * 0.05,
        radius * 0.17,
        RUBBER,
      );
    });
  const face = x + side * 0.98;
  kit.cylinder(
    "plain",
    0x3d4431,
    face - side * 0.14,
    radius,
    z,
    radius * 0.58,
    radius * 0.58,
    width * 0.16,
    "x",
    16,
    PAINT,
  );
  kit.cylinder(
    "plain",
    0x2b3024,
    face,
    radius,
    z,
    radius * 0.24,
    radius * 0.2,
    width * 0.24,
    "x",
    10,
    PAINT,
  );
  for (let k = 0; k < 8; k += 1) {
    const angle = (k / 8) * Math.PI * 2;
    kit.cylinder(
      "plain",
      0x6a6c66,
      face,
      radius + Math.cos(angle) * radius * 0.4,
      z + Math.sin(angle) * radius * 0.4,
      0.018,
      0.018,
      width * 0.1,
      "x",
      6,
      STEEL,
    );
  }
}

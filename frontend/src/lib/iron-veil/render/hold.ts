import { Quaternion, Vector3 } from "three";
import type { WeaponId } from "../weapons";
import type { Pose, Side } from "./rig";
import type { WeaponModel } from "./weapons";

const reach = new Vector3();
const across = new Vector3();
const palm = new Vector3();
const wrist = new Vector3();
const point = new Vector3();
const shoulder = new Vector3();

type HandPlan = {
  /** Directions in the weapon's space. */
  reach: [number, number, number];
  across: [number, number, number];
  /** From the held point to the wrist: along the hand and off the palm. */
  back: number;
  off: number;
  curl: number[];
  thumb: [number, number];
};

const GRIP: HandPlan = {
  reach: [0.2, -0.32, 0.92],
  across: [0.05, 0.95, 0.3],
  back: 0.082,
  off: 0.032,
  curl: [0.62, 1.05, 1.08, 1.1],
  thumb: [0.35, 0.35],
};
const GUARD: HandPlan = {
  reach: [-0.72, 0.22, 0.68],
  across: [0.66, 0.08, 0.74],
  back: 0.043,
  off: 0.033,
  curl: [0.86, 0.9, 0.94, 0.98],
  thumb: [1.1, 0.15],
};
const CUP: HandPlan = {
  reach: [-0.35, 0.02, 0.93],
  across: [0.1, 0.95, 0.05],
  back: 0.07,
  off: 0.042,
  curl: [0.85, 0.9, 0.95, 1],
  thumb: [0.2, 0.3],
};
const PINCH: HandPlan = {
  reach: [-0.55, -0.2, 0.55],
  across: [0.25, 0.8, 0.5],
  back: 0.13,
  off: 0.02,
  curl: [0.5, 0.7, 0.9, 1],
  thumb: [0.4, 0.3],
};
const MAGAZINE: HandPlan = {
  reach: [-0.55, 0.45, 0.6],
  across: [0.5, 0.2, 0.8],
  back: 0.08,
  off: 0.03,
  curl: [0.6, 0.65, 0.7, 0.75],
  thumb: [-0.3, 0.2],
};
const FIST: HandPlan = {
  reach: [0.35, -0.05, 0.55],
  across: [0, 0.3, 0.9],
  back: 0.075,
  off: 0.024,
  curl: [1.05, 1.1, 1.12, 1.15],
  thumb: [0.4, 0.5],
};
const BALL: HandPlan = {
  reach: [0.1, 0.45, 0.8],
  across: [0.2, 0.85, -0.4],
  back: 0.085,
  off: 0.036,
  curl: [0.62, 0.66, 0.7, 0.72],
  thumb: [0.3, 0.3],
};

export const PLANS = { GRIP, GUARD, CUP, PINCH, MAGAZINE, FIST, BALL };

const FIT: Partial<Record<WeaponId, HandPlan>> = {
  knife: FIST,
  grenade: BALL,
  charge: BALL,
};

/** Puts one hand on a point of the weapon. */
export function placeHand(
  pose: Pose,
  side: Side,
  plan: HandPlan,
  held: Vector3,
  weaponPlace: Vector3,
  weaponTurn: Quaternion,
  pole: Vector3,
  trigger = 0,
) {
  reach.fromArray(plan.reach).normalize();
  across.fromArray(plan.across);
  across.addScaledVector(reach, -across.dot(reach)).normalize();
  // The palm faces the weapon.
  palm.crossVectors(reach, across);
  if (side === "R") palm.negate();
  const facing = pose.anatomy.hands[side];
  const sign = Math.sign(
    new Vector3().crossVectors(facing.reach, facing.across).dot(facing.palm),
  );
  palm.crossVectors(reach, across).multiplyScalar(sign);
  wrist
    .copy(held)
    .addScaledVector(reach, -plan.back)
    .addScaledVector(palm, -plan.off);
  wrist.applyQuaternion(weaponTurn).add(weaponPlace);
  reach.applyQuaternion(weaponTurn);
  across.applyQuaternion(weaponTurn);
  pose.reach(`Arm${side}`, `Fore${side}`, `Hand${side}`, wrist, pole);
  const curl = trigger
    ? [plan.curl[0] + trigger * 0.12, ...plan.curl.slice(1)]
    : plan.curl;
  pose.hand(side, reach, across, curl, plan.thumb);
}

export function gripPlan(id: WeaponId) {
  return FIT[id] ?? GRIP;
}

export function supportPlan(id: WeaponId) {
  return id === "p9s" ? CUP : GUARD;
}

/** Slides the left hand back along the weapon when the arm is too short. */
export function supportPoint(
  pose: Pose,
  id: WeaponId,
  model: WeaponModel,
  weaponPlace: Vector3,
  weaponTurn: Quaternion,
  out: Vector3,
) {
  out.fromArray(model.support);
  if (id === "p9s") return out;
  shoulder.copy(pose.at("ArmL"));
  for (let k = 0; k < 8; k += 1) {
    point.copy(out);
    point.z -= 0.055;
    point.applyQuaternion(weaponTurn).add(weaponPlace);
    if (point.distanceTo(shoulder) < 0.515) break;
    out.z -= 0.018;
  }
  return out;
}

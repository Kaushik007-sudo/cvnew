import { Matrix4, Quaternion, Vector3 } from "three";

export type Clip = {
  duration: number;
  /** Ground speed in m/s that the steps match. */
  speed: number;
  root: Array<[number, number, number]>;
  rot: Record<string, Array<[number, number, number, number]>>;
};

export type SoldierExtra = {
  bones: string[];
  parent: number[];
  joints: Array<[number, number, number]>;
  anim: { walk: Clip; run: Clip };
};

const X = new Vector3();
const Y = new Vector3();
const Z = new Vector3();
const M = new Matrix4();

/** Rotation whose first axis is `main` and whose second axis leans to `side`. */
export function frame(main: Vector3, side: Vector3, out = new Quaternion()) {
  X.copy(main).normalize();
  Z.crossVectors(X, side).normalize();
  Y.crossVectors(Z, X);
  return out.setFromRotationMatrix(M.makeBasis(X, Y, Z));
}

export type Side = "L" | "R";

type HandInfo = {
  rest: Quaternion;
  across: Vector3;
  palm: Vector3;
  reach: Vector3;
};

const FINGERS = ["F2", "F3", "F4", "F5"];

/** The fixed facts about the soldier's skeleton. */
export class Anatomy {
  readonly names: string[];
  readonly parent: number[];
  readonly joints: Vector3[];
  readonly index = new Map<string, number>();
  readonly hands: Record<Side, HandInfo>;

  constructor(readonly extra: SoldierExtra) {
    this.names = extra.bones;
    this.parent = extra.parent;
    this.joints = extra.joints.map((joint) => new Vector3(...joint));
    this.names.forEach((name, i) => this.index.set(name, i));
    this.hands = { L: this.hand("L"), R: this.hand("R") };
  }

  id(name: string) {
    return this.index.get(name) as number;
  }

  joint(name: string) {
    return this.joints[this.id(name)];
  }

  private hand(side: Side): HandInfo {
    const wrist = this.joint(`Hand${side}`);
    const reach = this.joint(`F31${side}`).clone().sub(wrist).normalize();
    const across = this.joint(`F21${side}`)
      .clone()
      .sub(this.joint(`F51${side}`));
    across.addScaledVector(reach, -across.dot(reach)).normalize();
    const palm = new Vector3().crossVectors(reach, across);
    // The thumb sits on the palm side.
    if (
      palm.dot(
        this.joint(`F13${side}`)
          .clone()
          .sub(this.joint(`F21${side}`)),
      ) < 0
    )
      palm.negate();
    return { rest: frame(reach, across).invert(), across, palm, reach };
  }
}

const q1 = new Quaternion();
const q2 = new Quaternion();
const q3 = new Quaternion();
const v1 = new Vector3();
const v2 = new Vector3();
const v3 = new Vector3();
const v4 = new Vector3();
const v5 = new Vector3();
const v6 = new Vector3();
const AXIS_Y = new Vector3(0, 1, 0);

/** One pose: a rotation and place for every bone, both in the model's own space. */
export class Pose {
  readonly turn: Quaternion[];
  readonly place: Vector3[];

  constructor(readonly anatomy: Anatomy) {
    this.turn = anatomy.joints.map(() => new Quaternion());
    this.place = anatomy.joints.map((joint) => joint.clone());
  }

  bone(name: string) {
    return this.turn[this.anatomy.id(name)];
  }

  at(name: string) {
    return this.place[this.anatomy.id(name)];
  }

  /** Puts every joint from `start` on at the end of its parent. */
  chain(start = 1) {
    const { joints, parent } = this.anatomy;
    for (let i = Math.max(1, start); i < joints.length; i += 1) {
      const p = parent[i];
      this.place[i]
        .copy(joints[i])
        .sub(joints[p])
        .applyQuaternion(this.turn[p])
        .add(this.place[p]);
    }
  }

  /** Makes bones without their own data follow their parent. */
  follow(names: string[]) {
    const { parent } = this.anatomy;
    for (const name of names) {
      const i = this.anatomy.id(name);
      this.turn[i].copy(this.turn[parent[i]]);
    }
  }

  /** Bends two bones so that the third joint reaches `target`. The middle joint points towards `pole`. */
  reach(
    upper: string,
    lower: string,
    end: string,
    target: Vector3,
    pole: Vector3,
    stretch = 0.998,
  ) {
    const { anatomy } = this;
    const a = anatomy.id(upper);
    const b = anatomy.id(lower);
    const c = anatomy.id(end);
    const la = v1.copy(anatomy.joints[b]).sub(anatomy.joints[a]).length();
    const lb = v2.copy(anatomy.joints[c]).sub(anatomy.joints[b]).length();
    const root = this.place[a];
    const line = v3.copy(target).sub(root);
    const distance = Math.min(
      (la + lb) * stretch,
      Math.max(Math.abs(la - lb) * 1.05, line.length()),
    );
    line.normalize();
    const bend = v4
      .copy(pole)
      .addScaledVector(line, -pole.dot(line))
      .normalize();
    const cosine =
      (la * la + distance * distance - lb * lb) / (2 * la * distance);
    const along = la * cosine;
    const out = la * Math.sqrt(Math.max(0, 1 - cosine * cosine));
    const middle = v5
      .copy(root)
      .addScaledVector(line, along)
      .addScaledVector(bend, out);
    const finish = v6.copy(root).addScaledVector(line, distance);
    // Hinge axes at rest and now.
    const u0 = v1.copy(anatomy.joints[b]).sub(anatomy.joints[a]).normalize();
    const w0 = v2.copy(anatomy.joints[c]).sub(anatomy.joints[b]).normalize();
    const hinge0 = new Vector3().crossVectors(u0, w0).normalize();
    const u1 = new Vector3().copy(middle).sub(root).normalize();
    const w1 = new Vector3().copy(finish).sub(middle).normalize();
    const hinge1 = new Vector3().crossVectors(line, bend).normalize().negate();
    const natural = new Vector3().crossVectors(u1, w1);
    if (natural.lengthSq() > 1e-6) hinge1.copy(natural.normalize());
    this.turn[a]
      .copy(frame(u1, hinge1, q1))
      .multiply(frame(u0, hinge0, q2).invert());
    this.turn[b]
      .copy(frame(w1, hinge1, q1))
      .multiply(frame(w0, hinge0, q2).invert());
    this.place[b].copy(middle);
    this.place[c].copy(finish);
  }

  /**
   * Turns a hand: `reach` runs from the wrist to the knuckles, `across` from
   * the little finger to the index finger. Then it closes the fingers.
   */
  hand(
    side: Side,
    reach: Vector3,
    across: Vector3,
    curl: number[],
    thumb: [number, number],
  ) {
    const { anatomy } = this;
    const info = anatomy.hands[side];
    const hand = this.bone(`Hand${side}`);
    hand.copy(frame(reach, across, q1)).multiply(info.rest);
    const axis = v1.copy(info.reach).cross(info.palm).normalize();
    FINGERS.forEach((finger, k) => {
      let total = 0;
      for (let n = 1; n <= 3; n += 1) {
        total += curl[k] * [0.9, 1.15, 0.7][n - 1];
        this.bone(`${finger}${n}${side}`)
          .copy(hand)
          .multiply(q2.setFromAxisAngle(axis, total));
      }
    });
    // The thumb closes over the palm.
    const inward = v2.copy(info.across).negate();
    const swing = v3.copy(info.reach);
    for (let n = 1; n <= 3; n += 1)
      this.bone(`F1${n}${side}`)
        .copy(hand)
        .multiply(
          q2.setFromAxisAngle(
            swing,
            thumb[0] * (side === "L" ? 1 : -1) * (n === 1 ? 0.6 : 1),
          ),
        )
        .multiply(q3.setFromAxisAngle(inward, thumb[1] * n * 0.4));
    // Half of the wrist's roll shows in the forearm.
    const fore = this.bone(`Fore${side}`);
    const bone = v4
      .copy(anatomy.joint(`Hand${side}`))
      .sub(anatomy.joint(`Fore${side}`))
      .normalize();
    q2.copy(fore).invert().multiply(hand);
    const along = q2.x * bone.x + q2.y * bone.y + q2.z * bone.z;
    q3.set(bone.x * along, bone.y * along, bone.z * along, q2.w).normalize();
    if (q3.lengthSq() < 0.5) q3.identity();
    this.bone(`Twist${side}`)
      .copy(fore)
      .multiply(q1.identity().slerp(q3, 0.55));
  }

  /** Writes the skin matrices. */
  write(matrices: Float32Array) {
    const { joints } = this.anatomy;
    for (let i = 0; i < joints.length; i += 1) {
      M.makeRotationFromQuaternion(this.turn[i]);
      const j = joints[i];
      v1.copy(j).applyQuaternion(this.turn[i]);
      M.setPosition(
        this.place[i].x - v1.x,
        this.place[i].y - v1.y,
        this.place[i].z - v1.z,
      );
      M.toArray(matrices, i * 16);
    }
  }

  mix(other: Pose, amount: number) {
    for (let i = 0; i < this.turn.length; i += 1) {
      this.turn[i].slerp(other.turn[i], amount);
      this.place[i].lerp(other.place[i], amount);
    }
  }

  copy(other: Pose) {
    for (let i = 0; i < this.turn.length; i += 1) {
      this.turn[i].copy(other.turn[i]);
      this.place[i].copy(other.place[i]);
    }
  }
}

/** Reads one moment of a looping clip. */
export function sampleClip(
  clip: Clip,
  bone: string,
  phase: number,
  out: Quaternion,
) {
  const frames = clip.rot[bone];
  if (!frames) return out.identity();
  const at = (((phase % 1) + 1) % 1) * frames.length;
  const k = Math.floor(at) % frames.length;
  const next = (k + 1) % frames.length;
  return out
    .fromArray(frames[k])
    .slerp(q3.fromArray(frames[next]), at - Math.floor(at));
}

export function sampleRoot(clip: Clip, phase: number, out: Vector3) {
  const at = (((phase % 1) + 1) % 1) * clip.root.length;
  const k = Math.floor(at) % clip.root.length;
  const next = (k + 1) % clip.root.length;
  return out
    .fromArray(clip.root[k])
    .lerp(v1.fromArray(clip.root[next]), at - Math.floor(at));
}

export { AXIS_Y };

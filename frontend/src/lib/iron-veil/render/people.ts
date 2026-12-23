import {
  Bone,
  type Box3,
  type BufferGeometry,
  Color,
  DetachedBindMode,
  Euler,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Skeleton,
  SkinnedMesh,
  Sphere,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { SoldierRole } from "../level";
import { GUN_FALL } from "../simulation";
import type { Companion, Soldier } from "../state";
import type { WeaponId } from "../weapons";
import { gripPlan, placeHand, PLANS, supportPlan, supportPoint } from "./hold";
import { dress, type SharedUniforms, type TextureShelf } from "./looks";
import type { ModelPack } from "./pack";
import {
  Anatomy,
  Pose,
  sampleClip,
  sampleRoot,
  type SoldierExtra,
} from "./rig";
import { weaponModel } from "./weapons";

type Outfit = {
  parts: string[];
  /** Base cloth, two camo colours, and gear, as hex. */
  cloth: [number, number, number];
  gear: number;
};

const OUTFITS: Record<string, Outfit> = {
  guard: {
    parts: ["head", "uniform", "gloves", "boots", "belt", "cap"],
    cloth: [0x3a4148, 0x343a41, 0x3f464e],
    gear: 0x23262a,
  },
  soldier: {
    parts: ["head", "uniform", "gloves", "boots", "belt", "vest", "helmet"],
    cloth: [0x5d6342, 0x3d4630, 0x76704c],
    gear: 0x4d5239,
  },
  soldierB: {
    parts: [
      "head",
      "balaclava",
      "uniform",
      "gloves",
      "boots",
      "belt",
      "vest",
      "helmet",
    ],
    cloth: [0x5d6342, 0x3d4630, 0x76704c],
    gear: 0x4d5239,
  },
  sniper: {
    parts: ["head", "balaclava", "uniform", "gloves", "boots", "belt", "cap"],
    cloth: [0x565c3a, 0x363e28, 0x6c6644],
    gear: 0x474a33,
  },
  leader: {
    parts: ["head", "uniform", "gloves", "boots", "belt", "vest", "cap"],
    cloth: [0x5d6342, 0x3d4630, 0x76704c],
    gear: 0x3a3d2e,
  },
  commando: {
    parts: [
      "head",
      "balaclava",
      "uniform",
      "gloves",
      "boots",
      "belt",
      "vest",
      "helmet",
      "goggles",
    ],
    cloth: [0x2c3034, 0x202326, 0x383d42],
    gear: 0x1c1e20,
  },
  heavy: {
    parts: [
      "head",
      "balaclava",
      "uniform",
      "gloves",
      "boots",
      "belt",
      "vest",
      "helmet",
      "goggles",
      "pack",
    ],
    cloth: [0x3a3f34, 0x292d26, 0x4a4d3e],
    gear: 0x26282a,
  },
  prisoner: {
    parts: ["head", "uniform", "boots"],
    cloth: [0x7d5b36, 0x7a5834, 0x826039],
    gear: 0x3a3a34,
  },
};

function outfitFor(role: SoldierRole, id: number) {
  return role === "soldier" && id % 2 ? "soldierB" : role;
}

const forward = new Vector3();
const point = new Vector3();
const point2 = new Vector3();
const pole = new Vector3();
const quarter = new Quaternion();
const turn = new Quaternion();
const lean = new Quaternion();
const euler = new Euler();
const UP = new Vector3(0, 1, 0);
const SPINE = ["Spine", "Spine1", "Chest", "Neck", "Head"];
const LEGS = [
  "ThighL",
  "ShinL",
  "FootL",
  "ToeL",
  "ThighR",
  "ShinR",
  "FootR",
  "ToeR",
];
const HAND_BONES = (side: string) => {
  const list: string[] = [];
  for (let f = 1; f <= 5; f += 1)
    for (let n = 1; n <= 3; n += 1) list.push(`F${f}${n}${side}`);
  return list;
};
const FINGERS_L = HAND_BONES("L");
const FINGERS_R = HAND_BONES("R");

export function soldierMaterial(
  shelf: TextureShelf,
  shared: SharedUniforms,
  outfit: Outfit,
  detail: boolean,
) {
  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    envMapIntensity: 0.9,
  });
  const uniforms: Record<string, { value: unknown }> = {
    camoMap: { value: shelf.get("camo", { data: true }) },
    clothA: { value: new Color(outfit.cloth[0]) },
    clothB: { value: new Color(outfit.cloth[1]) },
    clothC: { value: new Color(outfit.cloth[2]) },
  };
  if (detail)
    uniforms.clothNormal = { value: shelf.get("cloth_n", { data: true }) };
  return dress(material, shared, {
    key: `soldier-${detail ? 1 : 0}`,
    uniforms,
    vertexPars:
      "attribute vec2 mat; varying vec2 vMat; varying vec3 vRest; varying vec3 vRestNormal;",
    vertex: "vMat = mat; vRest = position; vRestNormal = normal;",
    pars: `varying vec2 vMat; varying vec3 vRest; varying vec3 vRestNormal;
uniform sampler2D camoMap; uniform sampler2D clothNormal; uniform vec3 clothA; uniform vec3 clothB; uniform vec3 clothC;
vec3 restWeights() { vec3 w = pow(abs(normalize(vRestNormal)), vec3(4.0)); return w / (w.x + w.y + w.z); }`,
    color: `{
  vec3 w = restWeights();
  vec3 p = vRest * 1.55;
  vec3 camo = texture2D(camoMap, p.zy).rgb * w.x + texture2D(camoMap, p.xz + 0.3).rgb * w.y + texture2D(camoMap, p.xy + 0.6).rgb * w.z;
  vec3 paint = mix(mix(clothA, clothB, smoothstep(0.3, 0.7, camo.r)), clothC, smoothstep(0.35, 0.65, camo.g) * 0.8);
  vec3 base = vColor.rgb * vColor.rgb * 1.3;
  float dust = 0.88 + 0.24 * texture2D(camoMap, vRest.xy * 0.41 + vRest.z).r;
  diffuseColor.rgb = base * mix(vec3(1.0), paint, vMat.x) * mix(1.0, dust, 0.6);
}`,
    rough: "roughnessFactor = vMat.y;",
    normal: detail
      ? `{
  vec3 w = restWeights();
  vec3 p = vRest * 2.1;
  vec2 fold = (texture2D(clothNormal, p.zy).xy * w.x + texture2D(clothNormal, p.xz).xy * w.y + texture2D(clothNormal, p.xy).xy * w.z) * 2.0 - 1.0;
  normal = normalize(normal + vec3(fold * (0.25 + 0.55 * vMat.x), 0.0));
}`
      : "",
  });
}

type Look = {
  full: BufferGeometry;
  low: BufferGeometry;
  material: MeshStandardMaterial;
};

/** Clothes and bodies, built once for each kind of soldier. */
export class Wardrobe {
  readonly anatomy: Anatomy;
  private readonly looks = new Map<string, Look>();
  private readonly guns = new Map<string, BufferGeometry>();

  constructor(
    private readonly pack: ModelPack<SoldierExtra>,
    private readonly shelf: TextureShelf,
    private readonly shared: SharedUniforms,
    readonly gunMaterial: MeshStandardMaterial,
    private readonly detail: boolean,
  ) {
    this.anatomy = new Anatomy(pack.extra);
  }

  look(name: string) {
    let look = this.looks.get(name);
    if (look) return look;
    const outfit = OUTFITS[name];
    const merge = (level: number) => {
      const list = outfit.parts.map((part) => {
        const geometry = this.pack.geometry(`${part}_${level}`);
        if (part === "helmet") fit(geometry, 1.03, 1.2, 1.06, -0.052);
        if (part === "cap") fit(geometry, 1.03, 1.05, 1.03, -0.014);
        // Hats and vests take the gear colour of the outfit.
        if (["vest", "helmet", "cap", "belt", "pack"].includes(part))
          tintGear(geometry, outfit.gear, part);
        return geometry;
      });
      const merged = mergeGeometries(list);
      merged.boundingSphere = new Sphere(new Vector3(0, 0.9, 0), 1.5);
      return merged;
    };
    look = {
      full: merge(0),
      low: merge(1),
      material: soldierMaterial(this.shelf, this.shared, outfit, this.detail),
    };
    this.looks.set(name, look);
    return look;
  }

  arms(part: "arms_uniform" | "arms_gloves") {
    const geometry = this.pack.geometry(part);
    if (part === "arms_gloves") {
      // Dark green leather. The colours are stored as square roots.
      const color = geometry.getAttribute("color");
      for (let i = 0; i < color.count; i += 1) {
        const shade = (color.getX(i) + color.getY(i) + color.getZ(i)) / 3;
        color.setXYZ(i, shade * 0.95, shade * 0.95, shade * 0.8);
      }
    }
    return geometry;
  }

  playerMaterial(shared: SharedUniforms) {
    return soldierMaterial(
      this.shelf,
      shared,
      { parts: [], cloth: [0x767e60, 0x565f45, 0x97946f], gear: 0 },
      this.detail,
    );
  }

  gun(id: WeaponId, part: "body" | "magazine" | "slide") {
    const key = `${id}-${part}`;
    let geometry = this.guns.get(key);
    if (!geometry) {
      const kit = weaponModel(id)[part];
      if (!kit) return null;
      geometry = kit.merged();
      this.guns.set(key, geometry);
    }
    return geometry;
  }

  dispose() {
    for (const { full, low, material } of this.looks.values()) {
      full.dispose();
      low.dispose();
      material.dispose();
    }
    for (const geometry of this.guns.values()) geometry.dispose();
  }
}

/** Makes a hat larger around its middle and moves it down on the head. */
function fit(
  geometry: BufferGeometry,
  x: number,
  y: number,
  z: number,
  drop: number,
) {
  geometry.computeBoundingBox();
  const middle = (geometry.boundingBox as Box3).getCenter(new Vector3());
  geometry
    .translate(-middle.x, -middle.y, -middle.z)
    .scale(x, y, z)
    .translate(middle.x, middle.y + drop, middle.z);
}

function tintGear(geometry: BufferGeometry, hex: number, part: string) {
  const color = geometry.getAttribute("color");
  const gear = new Color(hex);
  const average = [0, 0, 0];
  for (let i = 0; i < color.count; i += 1) {
    average[0] += color.getX(i) ** 2;
    average[1] += color.getY(i) ** 2;
    average[2] += color.getZ(i) ** 2;
  }
  const grey = (average[0] + average[1] + average[2]) / (3 * color.count);
  const strength = part === "belt" ? 0.4 : part === "helmet" ? 1.5 : 0.62;
  for (let i = 0; i < color.count; i += 1) {
    const shade =
      (color.getX(i) ** 2 + color.getY(i) ** 2 + color.getZ(i) ** 2) / 3 / grey;
    const mix = (channel: number, own: number) =>
      Math.min(
        1,
        Math.sqrt(
          (channel * Math.min(2, shade) * strength) / 1.3 +
            own * own * (part === "belt" ? 0.6 : 0),
        ),
      );
    color.setXYZ(
      i,
      mix(gear.r, color.getX(i)),
      mix(gear.g, color.getY(i)),
      mix(gear.b, color.getZ(i)),
    );
  }
}

/** A skinned mesh that takes its matrices from a Pose. */
export class PosedMesh {
  readonly mesh: SkinnedMesh;
  readonly skeleton: Skeleton;

  constructor(
    geometry: BufferGeometry,
    material: MeshStandardMaterial,
    count: number,
  ) {
    this.mesh = new SkinnedMesh(geometry, material);
    this.skeleton = new Skeleton(
      Array.from({ length: count }, () => new Bone()),
    );
    // The pose writes the matrices itself.
    this.skeleton.update = () => {
      if (this.skeleton.boneTexture)
        this.skeleton.boneTexture.needsUpdate = true;
    };
    this.mesh.bindMode = DetachedBindMode;
    this.mesh.bind(this.skeleton, new Matrix4());
    this.mesh.boundingSphere = new Sphere(new Vector3(0, 0.9, 0), 1.6);
  }

  write(pose: Pose) {
    pose.write(this.skeleton.boneMatrices as unknown as Float32Array);
  }

  dispose() {
    this.skeleton.dispose();
  }
}

/** One soldier on screen. It reads the simulation and never changes it. */
export class Figure {
  readonly group = new Group();
  private readonly body: PosedMesh;
  private readonly look: Look;
  private readonly pose: Pose;
  private readonly weaponGroup = new Group();
  private magazine: Mesh | null = null;
  private weapon: WeaponId | null = null;
  private phase = Math.random();
  private aim = 0;
  private stride = 0;
  private legs = 0;
  private recoil = 0;
  private idle = Math.random() * 9;
  private near = true;
  private readonly weaponPlace = new Vector3();
  private readonly weaponTurn = new Quaternion();
  /** Where shots leave the weapon, in the world. */
  readonly muzzle = new Vector3();

  constructor(
    private readonly wardrobe: Wardrobe,
    role: SoldierRole | "prisoner",
    id: number,
  ) {
    this.look = wardrobe.look(role === "prisoner" ? role : outfitFor(role, id));
    this.pose = new Pose(wardrobe.anatomy);
    this.body = new PosedMesh(
      this.look.full,
      this.look.material,
      wardrobe.anatomy.joints.length,
    );
    this.body.mesh.castShadow = true;
    this.body.mesh.receiveShadow = true;
    this.group.add(this.body.mesh, this.weaponGroup);
    if (role === "heavy") this.group.scale.setScalar(1.07);
  }

  private equip(id: WeaponId) {
    if (this.weapon === id) return;
    this.weapon = id;
    this.weaponGroup.clear();
    const add = (part: "body" | "magazine" | "slide") => {
      const geometry = this.wardrobe.gun(id, part);
      if (!geometry) return null;
      const mesh = new Mesh(geometry, this.wardrobe.gunMaterial);
      mesh.castShadow = part === "body";
      if (part === "magazine")
        mesh.position.fromArray(weaponModel(id).magazineAt);
      this.weaponGroup.add(mesh);
      return mesh;
    };
    add("body");
    add("slide");
    this.magazine = add("magazine");
  }

  kick() {
    this.recoil = 1;
  }

  /** `detail` is false for people far away or off the screen: they are moved but not posed. */
  update(soldier: Soldier, dt: number, distance: number, visible: boolean) {
    const { group } = this;
    group.position.set(soldier.x, soldier.y, soldier.z);
    group.rotation.y = soldier.yaw;
    group.visible = visible || distance < 14;
    if (!group.visible) return;
    const near = distance < 17;
    if (near !== this.near) {
      this.near = near;
      this.body.mesh.geometry = near ? this.look.full : this.look.low;
    }
    this.equip(soldier.weapon);
    if (soldier.mode === "dead") {
      if (soldier.deadFor < 3 || this.idle >= 0) this.fall(soldier);
      if (soldier.deadFor > 3) this.idle = -1;
      return;
    }
    const alert =
      soldier.mode === "combat" ||
      soldier.mode === "curious" ||
      soldier.mode === "search" ||
      soldier.mode === "investigate";
    const aimed =
      soldier.mode === "combat" && !(soldier.running && soldier.speed > 3);
    this.aim +=
      ((aimed ? 1 : alert ? 0.4 : 0) - this.aim) * Math.min(1, dt * 6);
    this.recoil = Math.max(0, this.recoil - dt * 9);
    this.idle += dt;
    this.stand(
      soldier.speed,
      soldier.moveYaw - soldier.yaw,
      soldier.crouch,
      soldier.pitch,
      soldier.flinch,
      dt,
    );
    this.holdWeapon(soldier, dt);
    this.body.write(this.pose);
  }

  updateCompanion(friend: Companion, dt: number, visible: boolean) {
    this.group.position.set(friend.x, friend.y, friend.z);
    this.group.rotation.y = friend.yaw;
    this.group.visible = visible;
    if (!visible) return;
    this.idle += dt;
    this.weaponGroup.visible = false;
    this.stand(friend.speed, 0, friend.crouch, 0, 0, dt);
    this.relaxArms(friend.speed);
    this.body.write(this.pose);
  }

  /** Legs, hips, and spine. */
  private stand(
    speed: number,
    travel: number,
    crouch: number,
    pitch: number,
    flinch: number,
    dt: number,
  ) {
    const { pose, wardrobe } = this;
    const { walk, run } = wardrobe.anatomy.extra.anim;
    // Stepping backwards plays the walk in reverse.
    let heading = Math.atan2(Math.sin(travel), Math.cos(travel));
    let direction = 1;
    if (Math.abs(heading) > 1.75) {
      heading = Math.atan2(
        Math.sin(heading + Math.PI),
        Math.cos(heading + Math.PI),
      );
      direction = -1;
    }
    const going = speed > 0.15 ? 1 : 0;
    this.legs += (heading * going - this.legs) * Math.min(1, dt * 8);
    this.stride += (going - this.stride) * Math.min(1, dt * 9);
    const running = Math.min(1, Math.max(0, (speed - 2.1) / 1.4));
    const clipSpeed = walk.speed + (run.speed - walk.speed) * running;
    const clipTime = walk.duration + (run.duration - walk.duration) * running;
    if (going) this.phase += (speed / clipSpeed / clipTime) * dt * direction;
    const breath = Math.sin(this.idle * 1.6);
    quarter.setFromAxisAngle(UP, this.legs);
    for (const name of ["Hips", ...SPINE, ...LEGS]) {
      const bone = pose.bone(name);
      sampleClip(walk, name, this.phase, bone);
      if (running > 0)
        bone.slerp(sampleClip(run, name, this.phase, turn), running);
      const spine = SPINE.indexOf(name);
      // Standing still is close to the rest pose.
      bone.slerp(lean.identity(), 1 - this.stride * (spine >= 0 ? 0.55 : 1));
      if (spine < 0) bone.premultiply(quarter);
    }
    sampleRoot(walk, this.phase, point);
    if (running > 0) point.lerp(sampleRoot(run, this.phase, point2), running);
    const drop = crouch * (0.4 - running * 0.08);
    const hips = pose.at("Hips");
    hips.copy(wardrobe.anatomy.joint("Hips"));
    hips.x += point.x * this.stride;
    hips.y +=
      point.y * this.stride + breath * 0.002 - (1 - this.stride) * 0.012;
    hips.z += point.z * this.stride;
    pose.chain();
    // Keep the feet where the clip has them, and bend the knees to reach them.
    const feet = [pose.at("FootL").clone(), pose.at("FootR").clone()];
    if (this.stride < 1) {
      const rest = 1 - this.stride;
      feet[0].x += 0.03 * rest;
      feet[0].z += (0.09 + crouch * 0.12) * rest;
      feet[1].x -= 0.03 * rest;
      feet[1].z -= (0.07 + crouch * 0.2) * rest;
    }
    hips.y -= drop;
    hips.z -= crouch * 0.06;
    // The upper body turns to the target and leans into the weapon.
    const bladed = -0.42 * this.aim;
    const stoop = 0.05 + 0.1 * this.aim + crouch * 0.24 + running * 0.12;
    SPINE.forEach((name, i) => {
      const share = Math.min(1, (i + 1) / 3);
      const head = name === "Head" ? 0.15 : name === "Neck" ? 0.5 : 1;
      euler.set(
        stoop * share * head -
          pitch * share * (name === "Head" ? 1 : 0.8) +
          breath * 0.006 * share -
          Math.min(1, flinch * 3) * 0.22 * share,
        bladed * share * head +
          Math.sin(this.idle * 0.45) *
            0.1 *
            (1 - this.aim) *
            (name === "Head" ? 2 : 0),
        flinch > 0 ? Math.sin(flinch * 30) * 0.06 * share : 0,
        "YXZ",
      );
      pose.bone(name).premultiply(turn.setFromEuler(euler));
    });
    pose.chain();
    for (const [k, side] of (["L", "R"] as const).entries()) {
      const foot = pose.bone(`Foot${side}`).clone();
      const toe = pose.bone(`Toe${side}`).clone();
      pole
        .set(
          side === "L" ? 0.16 + crouch * 0.12 : -0.16 - crouch * 0.12,
          0.1,
          1,
        )
        .applyQuaternion(quarter);
      pose.reach(
        `Thigh${side}`,
        `Shin${side}`,
        `Foot${side}`,
        feet[k],
        pole,
        0.9995,
      );
      pose.bone(`Foot${side}`).copy(foot);
      pose.bone(`Toe${side}`).copy(toe);
    }
    pose.follow(["ClavL", "ClavR"]);
    pose.chain();
  }

  private relaxArms(speed: number) {
    const { pose } = this;
    const chest = pose.bone("Chest");
    const swing =
      Math.sin(this.phase * Math.PI * 2) * Math.min(0.32, speed * 0.12);
    for (const side of ["L", "R"] as const) {
      const s = side === "L" ? 1 : -1;
      point
        .set(s * 0.25, -0.46, 0.08 + swing * s)
        .applyQuaternion(chest)
        .add(pose.at(`Arm${side}`));
      pole.set(s * 0.4, 0, -1);
      pose.reach(`Arm${side}`, `Fore${side}`, `Hand${side}`, point, pole);
      forward.set(0, -1, 0.25);
      point2.set(0, 0.2, 1);
      pose.hand(side, forward, point2, [0.3, 0.35, 0.4, 0.45], [0, 0.1]);
    }
    pose.chain(this.wardrobe.anatomy.id("ClavL"));
  }

  private holdWeapon(soldier: Soldier, dt: number) {
    const { pose, weaponGroup } = this;
    const id = soldier.weapon;
    const model = weaponModel(id);
    const chest = pose.bone("Chest");
    const aim =
      this.aim > 0.5 ? 1 - 2 * (1 - this.aim) ** 2 : 2 * this.aim ** 2;
    // From across the chest, muzzle low, to the shoulder.
    euler.set(
      0.62 * (1 - aim) - soldier.pitch * aim,
      0.85 * (1 - aim),
      -0.35 * (1 - aim),
      "YXZ",
    );
    this.weaponTurn.setFromEuler(euler);
    if (aim < 1) {
      quarter.copy(chest).slerp(lean.identity(), 0.35 + aim * 0.65);
      this.weaponTurn.premultiply(quarter);
    }
    const reload = soldier.reload > 0 ? Math.min(1, soldier.reload * 3) : 0;
    if (reload)
      this.weaponTurn.multiply(
        turn.setFromEuler(
          euler.set(-0.35 * reload, -0.2 * reload, 0.35 * reload),
        ),
      );
    // Butt of the stock against the shoulder
    point
      .set(-0.105, -0.045 + aim * 0.035, 0.115)
      .applyQuaternion(chest)
      .add(
        pose
          .at("ArmR")
          .clone()
          .sub(point2.set(-0.1, 0, 0).applyQuaternion(chest)),
      );
    point.y -= (1 - aim) * 0.1;
    point2.fromArray(model.butt).applyQuaternion(this.weaponTurn);
    this.weaponPlace.copy(point).sub(point2);
    if (aim > 0.02) {
      // The sights come up to the right eye.
      const eye = pose
        .at("Head")
        .clone()
        .add(
          new Vector3(-0.032, 0.062, 0.085).applyQuaternion(pose.bone("Head")),
        );
      const rear = new Vector3(0, model.sight.y, 0)
        .applyQuaternion(this.weaponTurn)
        .add(this.weaponPlace);
      this.weaponPlace.y += (eye.y - rear.y) * aim * 0.9;
      this.weaponPlace.x += (eye.x - rear.x) * aim * 0.75;
    }
    forward.set(0, 0, 1).applyQuaternion(this.weaponTurn);
    this.weaponPlace.addScaledVector(forward, -this.recoil * 0.028);
    if (soldier.throwing > 0) {
      const t = 1 - soldier.throwing / 0.9;
      this.weaponPlace.y -= Math.sin(t * Math.PI) * 0.18;
    }
    weaponGroup.position.copy(this.weaponPlace);
    weaponGroup.quaternion.copy(this.weaponTurn);

    const grip = point.set(0, -0.045, -0.022);
    pole.set(-0.75, -0.75, -0.35).applyQuaternion(chest);
    placeHand(
      pose,
      "R",
      gripPlan(id),
      grip,
      this.weaponPlace,
      this.weaponTurn,
      pole,
      this.recoil > 0.4 ? 1 : 0,
    );
    if (soldier.throwing > 0) this.throwArm(1 - soldier.throwing / 0.9);
    else {
      const support = supportPoint(
        pose,
        id,
        model,
        this.weaponPlace,
        this.weaponTurn,
        new Vector3(),
      );
      if (reload) {
        // Down to the magazine pouch and back.
        const cycle = (Math.sin(this.idle * 3.4) + 1) / 2;
        support.lerp(
          new Vector3()
            .fromArray(model.magazineAt)
            .add(new Vector3(0, -0.1 - cycle * 0.16, 0)),
          reload,
        );
        if (this.magazine) this.magazine.visible = cycle < 0.55;
      } else if (this.magazine) this.magazine.visible = true;
      pole.set(0.7, -0.85, 0.1).applyQuaternion(chest);
      placeHand(
        pose,
        "L",
        reload > 0.5 ? PLANS.MAGAZINE : supportPlan(id),
        support,
        this.weaponPlace,
        this.weaponTurn,
        pole,
      );
    }
    this.finishArms();
    this.muzzle
      .fromArray(model.muzzle)
      .applyQuaternion(this.weaponTurn)
      .add(this.weaponPlace);
    this.group.updateMatrixWorld();
    this.group.localToWorld(this.muzzle);
    void dt;
  }

  /** Joints from the wrists on, after the arms are placed. */
  private finishArms() {
    const { pose } = this;
    const { joints, parent } = pose.anatomy;
    for (const list of [FINGERS_L, FINGERS_R])
      for (const name of list) {
        const i = pose.anatomy.id(name);
        const p = parent[i];
        pose.place[i]
          .copy(joints[i])
          .sub(joints[p])
          .applyQuaternion(pose.turn[p])
          .add(pose.place[p]);
      }
    for (const name of ["TwistL", "TwistR"]) {
      const i = pose.anatomy.id(name);
      const p = parent[i];
      pose.place[i]
        .copy(joints[i])
        .sub(joints[p])
        .applyQuaternion(pose.turn[p])
        .add(pose.place[p]);
    }
  }

  private throwArm(t: number) {
    const { pose } = this;
    const back = Math.min(1, t / 0.55);
    const out = Math.max(0, (t - 0.55) / 0.45);
    point
      .set(0.32, 0.1 + back * 0.22, -0.18 * back + out * 0.75)
      .add(pose.at("ArmL"));
    pole.set(1, -0.4, -0.3);
    pose.reach("ArmL", "ForeL", "HandL", point, pole);
    forward.set(0, 1 - out * 1.2, 0.3 + out);
    point2.set(-1, 0, 0);
    pose.hand(
      "L",
      forward,
      point2,
      out > 0.6 ? [0.1, 0.1, 0.1, 0.1] : [0.6, 0.65, 0.7, 0.7],
      [0, 0.2],
    );
  }

  /** Collapse in one of four ways, then lie still. */
  private fall(soldier: Soldier) {
    const { pose, wardrobe } = this;
    const t = Math.min(1, soldier.deadFor / 0.95);
    const ease = t * t * (3 - 2 * t);
    const drop = Math.min(1, soldier.deadFor / 0.62) ** 2;
    const style = soldier.deathStyle % 4;
    // 0 on the back, 1 on the face, 2 knees first and then the side, 3 back and to the side
    const pitch = [-1.5, 1.48, 1.3, -1.42][style];
    const roll = [0.12, -0.2, 0.75, -0.55][style];
    const { joints } = wardrobe.anatomy;
    const knees =
      style === 2
        ? Math.sin(Math.min(1, t * 1.15) * Math.PI) * 1.0
        : Math.sin(t * Math.PI) * 0.65;
    turn.setFromEuler(
      euler.set(pitch * ease, roll * ease * 0.5, roll * ease * 0.6, "YXZ"),
    );
    pose.bone("Hips").copy(turn);
    const ground = style === 1 ? 0.14 : 0.13;
    pose
      .at("Hips")
      .set(
        0,
        joints[0].y * (1 - drop) + ground * drop,
        (style === 0 || style === 3 ? -0.35 : 0.3) * ease,
      );
    const bend = (
      name: string,
      x: number,
      y: number,
      z: number,
      from: Quaternion,
    ) =>
      pose
        .bone(name)
        .copy(from)
        .multiply(lean.setFromEuler(euler.set(x, y, z, "YXZ")));
    const limp = ease;
    const slump = Math.sin(t * Math.PI) * 0.3;
    const sign = pitch > 0 ? 1 : -1;
    bend("Spine", slump * 0.4, 0, 0.05 * limp, turn);
    bend(
      "Spine1",
      slump * 0.3 + 0.05 * limp * -sign,
      0.1 * limp,
      0,
      pose.bone("Spine"),
    );
    bend("Chest", 0.04 * limp * -sign, 0.1 * limp, 0, pose.bone("Spine1"));
    bend("Neck", 0.12 * limp * -sign, 0.2 * limp, 0, pose.bone("Chest"));
    bend(
      "Head",
      0.1 * limp * -sign,
      (soldier.id % 2 ? 0.7 : -0.6) * limp,
      0.1,
      pose.bone("Neck"),
    );
    const seed = (soldier.id * 0.37) % 1;
    for (const side of ["L", "R"] as const) {
      const s = side === "L" ? 1 : -1;
      const own = side === "L" ? seed : 1 - seed;
      bend(
        `Thigh${side}`,
        -knees * (0.9 + own * 0.3) - 0.35 * own * limp * (sign < 0 ? 1 : 0.3),
        0,
        s * (0.08 + 0.22 * own) * limp,
        turn,
      );
      bend(
        `Shin${side}`,
        knees * 1.6 + 0.7 * own * limp * (sign < 0 ? 1 : 0.25),
        0,
        0,
        pose.bone(`Thigh${side}`),
      );
      bend(
        `Foot${side}`,
        0.45 * limp,
        s * 0.3 * limp,
        0,
        pose.bone(`Shin${side}`),
      );
      pose.bone(`Toe${side}`).copy(pose.bone(`Foot${side}`));
      pose.bone(`Clav${side}`).copy(pose.bone("Chest"));
      bend(
        `Arm${side}`,
        -0.3 * limp * sign * (0.3 + own),
        s * 0.2 * limp,
        s * (0.25 + 0.75 * own) * limp,
        pose.bone("Chest"),
      );
      bend(
        `Fore${side}`,
        0,
        -s * (0.2 + 0.7 * own) * limp,
        0.2 * s * limp,
        pose.bone(`Arm${side}`),
      );
      pose.bone(`Twist${side}`).copy(pose.bone(`Fore${side}`));
      pose.bone(`Hand${side}`).copy(pose.bone(`Fore${side}`));
      for (const name of side === "L" ? FINGERS_L : FINGERS_R)
        pose.bone(name).copy(pose.bone(`Hand${side}`));
    }
    pose.chain();
    // The arms end up on the ground, not under the body.
    for (const side of ["L", "R"] as const) {
      const s = side === "L" ? 1 : -1;
      const own = side === "L" ? seed : 1 - seed;
      const arm = pose.at(`Arm${side}`);
      point.set(
        arm.x + s * (0.24 + 0.2 * own),
        0.05,
        arm.z + (0.15 + own * 0.5) * (own > 0.5 ? 1 : -0.6),
      );
      point.lerpVectors(pose.at(`Hand${side}`).clone(), point, limp);
      pole.set(s, 0.35, -0.2);
      pose.reach(`Arm${side}`, `Fore${side}`, `Hand${side}`, point, pole);
      forward.set(s * 0.7, -0.05, own - 0.4);
      point2.set(-s * (own - 0.4), 0.15, 0.7 * (sign > 0 ? 1 : 1));
      pose.hand(side, forward, point2, [0.35, 0.42, 0.5, 0.55], [0, 0.1]);
    }
    this.finishArms();
    // Nothing may sink into the floor.
    let low = Infinity;
    for (const name of [
      "Head",
      "Chest",
      "Hips",
      "FootL",
      "FootR",
      "ShinL",
      "ShinR",
    ]) {
      const pad =
        name === "Chest" || name === "Hips"
          ? 0.13
          : name === "Head"
            ? 0.09
            : 0.05;
      low = Math.min(low, pose.at(name).y - pad);
    }
    if (low < 0) for (const place of pose.place) place.y -= low * drop;
    this.body.write(pose);
    // The gun falls to the spot where the player can pick it up. From then on,
    // it is drawn as an object on the ground, so a body never shows a second one.
    const fallen = Math.min(1, soldier.deadFor / GUN_FALL);
    this.weaponGroup.visible = fallen < 1;
    const at = soldier.gunAt ?? soldier;
    const dx = at.x - soldier.x;
    const dz = at.z - soldier.z;
    const cos = Math.cos(soldier.yaw);
    const sin = Math.sin(soldier.yaw);
    this.weaponGroup.position.lerpVectors(
      this.weaponPlace,
      point.set(
        dx * cos - dz * sin,
        at.y - soldier.y + 0.03,
        dx * sin + dz * cos,
      ),
      fallen * fallen,
    );
    this.weaponGroup.quaternion
      .copy(this.weaponTurn)
      .slerp(turn.setFromEuler(euler.set(0, 0.8, Math.PI / 2, "YXZ")), fallen);
  }

  dispose() {
    this.body.dispose();
  }
}

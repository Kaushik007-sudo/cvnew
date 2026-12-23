import {
  AdditiveBlending,
  type BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Euler,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from "three";
import type { Player } from "../state";
import { WEAPONS, type WeaponId } from "../weapons";
import type { SharedUniforms } from "./looks";
import { gripPlan, placeHand, PLANS, supportPlan } from "./hold";
import { PosedMesh, type Wardrobe } from "./people";
import { Pose } from "./rig";
import { weaponModel } from "./weapons";

/** Objects on this layer are drawn last, over the world, with their own lens. */
export const HAND_LAYER = 1;

const EYE = new Vector3(0, 1.63, 0.1);
const euler = new Euler();
const place = new Vector3();
const turn = new Quaternion();
const extra = new Quaternion();
const point = new Vector3();
const pole = new Vector3();
const held = new Vector3();

const HIP: Record<WeaponId, [number, number, number]> = {
  vk74: [-0.115, -0.125, 0.25],
  mr4: [-0.11, -0.145, 0.24],
  kestrel: [-0.11, -0.135, 0.27],
  breacher: [-0.115, -0.125, 0.26],
  longbow: [-0.12, -0.15, 0.24],
  p9s: [-0.085, -0.125, 0.42],
  knife: [-0.17, -0.19, 0.4],
  grenade: [-0.17, -0.17, 0.42],
  charge: [-0.05, -0.2, 0.42],
};

const smooth = (low: number, high: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - low) / (high - low)));
  return t * t * (3 - 2 * t);
};
/** Rises between a and b, and falls between c and d. */
const bump = (a: number, b: number, c: number, d: number, t: number) =>
  smooth(a, b, t) * (1 - smooth(c, d, t));

export function flashTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d") as CanvasRenderingContext2D;
  context.translate(64, 64);
  for (let k = 0; k < 9; k += 1) {
    context.save();
    context.rotate((k / 9) * Math.PI * 2 + Math.sin(k * 7) * 0.25);
    const length = 34 + ((k * 37) % 27);
    const gradient = context.createLinearGradient(0, 0, length, 0);
    gradient.addColorStop(0, "rgba(255,226,170,0.9)");
    gradient.addColorStop(0.5, "rgba(255,160,70,0.45)");
    gradient.addColorStop(1, "rgba(255,110,30,0)");
    context.fillStyle = gradient;
    context.beginPath();
    context.moveTo(0, -5);
    context.quadraticCurveTo(length * 0.5, -7, length, 0);
    context.quadraticCurveTo(length * 0.5, 7, 0, 5);
    context.fill();
    context.restore();
  }
  const core = context.createRadialGradient(0, 0, 0, 0, 0, 40);
  core.addColorStop(0, "rgba(255,250,230,1)");
  core.addColorStop(0.25, "rgba(255,205,120,0.8)");
  core.addColorStop(1, "rgba(255,120,40,0)");
  context.fillStyle = core;
  context.fillRect(-64, -64, 128, 128);
  const texture = new CanvasTexture(canvas);
  return texture;
}

/** The player's own arms and weapon. */
export class ViewModel {
  readonly group = new Group();
  private readonly pose: Pose;
  private readonly rest: Pose;
  private readonly sleeves: PosedMesh;
  private readonly gloves: PosedMesh;
  private readonly gun = new Group();
  private readonly parts: { slide: Mesh | null; magazine: Mesh | null } = {
    slide: null,
    magazine: null,
  };
  private readonly flash: Group;
  private readonly flashMaterial: MeshBasicMaterial;
  private readonly glass: Mesh;
  private readonly dot: Mesh;
  private weapon: WeaponId | null = null;
  private flashFor = 0;
  private kick = 0;
  private kickSpeed = 0;
  private slideBack = 0;
  private cycle = 1;
  private swayX = 0;
  private swayY = 0;
  private lastYaw = 0;
  private lastPitch = 0;
  private bob = 0;
  private bobSize = 0;
  private sprint = 0;
  private lower = 0;
  private time = 0;
  private stab = 0;
  private fall = 0;
  readonly muzzle = new Vector3();
  readonly eject = new Vector3();

  constructor(
    private readonly wardrobe: Wardrobe,
    private readonly metal: MeshStandardMaterial,
    shared: SharedUniforms,
  ) {
    metal.color.setScalar(1.2);
    this.pose = new Pose(wardrobe.anatomy);
    this.rest = new Pose(wardrobe.anatomy);
    const count = wardrobe.anatomy.joints.length;
    const material = wardrobe.playerMaterial(shared);
    material.color.multiplyScalar(1.35);
    this.sleeves = new PosedMesh(
      wardrobe.arms("arms_uniform"),
      material,
      count,
    );
    this.gloves = new PosedMesh(wardrobe.arms("arms_gloves"), material, count);
    this.flashMaterial = new MeshBasicMaterial({
      map: flashTexture(),
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      color: new Color(3, 2.5, 1.9),
    });
    this.flash = new Group();
    const plane = new PlaneGeometry(1, 1);
    const front = new Mesh(plane, this.flashMaterial);
    this.flash.add(front);
    for (const angle of [0, Math.PI / 2]) {
      const side = new Mesh(plane, this.flashMaterial);
      side.rotation.set(0, Math.PI / 2, angle, "ZYX");
      side.position.z = 0.28;
      side.scale.set(1.5, 0.55, 1);
      this.flash.add(side);
    }
    this.flash.visible = false;
    this.glass = new Mesh(
      new PlaneGeometry(0.035, 0.035),
      new MeshStandardMaterial({
        color: 0x4a6a7a,
        transparent: true,
        opacity: 0.1,
        roughness: 0.05,
        metalness: 0.4,
        depthWrite: false,
        side: DoubleSide,
      }),
    );
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const context = canvas.getContext("2d") as CanvasRenderingContext2D;
    const glow = context.createRadialGradient(32, 32, 0, 32, 32, 30);
    glow.addColorStop(0, "rgba(255,200,180,1)");
    glow.addColorStop(0.25, "rgba(255,40,20,0.95)");
    glow.addColorStop(0.5, "rgba(255,20,10,0.25)");
    glow.addColorStop(1, "rgba(255,0,0,0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, 64, 64);
    this.dot = new Mesh(
      new PlaneGeometry(0.0042, 0.0042),
      new MeshBasicMaterial({
        map: new CanvasTexture(canvas),
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        side: DoubleSide,
        color: new Color(2.6, 0.35, 0.22),
      }),
    );
    this.group.add(this.sleeves.mesh, this.gloves.mesh, this.gun, this.flash);
    this.sleeves.mesh.frustumCulled = false;
    this.gloves.mesh.frustumCulled = false;
    this.toLayer(this.group);
  }

  private toLayer(object: Object3D) {
    object.traverse((child) => {
      child.layers.set(HAND_LAYER);
      if (child instanceof Mesh) {
        child.receiveShadow = true;
        child.frustumCulled = false;
      }
    });
  }

  private equip(id: WeaponId) {
    if (this.weapon === id) return;
    this.weapon = id;
    this.gun.clear();
    const add = (geometry: BufferGeometry | null) => {
      if (!geometry) return null;
      const mesh = new Mesh(geometry, this.metal);
      this.gun.add(mesh);
      return mesh;
    };
    add(this.wardrobe.gun(id, "body"));
    this.parts.slide = add(this.wardrobe.gun(id, "slide"));
    this.parts.magazine = add(this.wardrobe.gun(id, "magazine"));
    if (id === "mr4") {
      const { y, z } = weaponModel(id).sight;
      this.glass.position.set(0, y, z + 0.02);
      this.dot.position.set(0, y, z + 0.022);
      this.gun.add(this.glass, this.dot);
    }
    this.toLayer(this.gun);
    this.cycle = 1;
    this.slideBack = 0;
  }

  fired() {
    const spec = WEAPONS[this.weapon ?? "p9s"];
    this.kickSpeed += 4.2 + spec.kick * 2.2;
    this.slideBack = 1;
    this.cycle = 0;
    this.flashFor = 0.045;
    const quiet = spec.noise < 30;
    const size = quiet
      ? 0.05
      : spec.id === "breacher" || spec.id === "longbow"
        ? 0.42
        : 0.26;
    this.flash.scale.setScalar(size * (0.8 + Math.random() * 0.5));
    this.flash.rotation.z = Math.random() * 6.28;
    this.flashMaterial.opacity = quiet ? 0.25 : 1;
  }

  stabbed() {
    this.stab = 1;
  }

  landed(strength: number) {
    this.fall = Math.min(1, strength + 0.15);
  }

  update(player: Player, eye: Vector3, dt: number, busy: boolean) {
    const { gun, pose, group } = this;
    this.time += dt;
    const swap =
      player.draw > 0
        ? player.draw / (0.55 / WEAPONS[player.weapon].weight)
        : 0;
    this.equip(player.weapon);
    const id = player.weapon;
    const spec = WEAPONS[id];
    const model = weaponModel(id);
    const aim = player.aim * player.aim * (3 - 2 * player.aim);
    const speed = Math.hypot(player.vx, player.vz);

    // Lag behind fast turns
    let turned = player.yaw - this.lastYaw;
    turned = Math.atan2(Math.sin(turned), Math.cos(turned));
    const nodded = player.pitch - this.lastPitch;
    this.lastYaw = player.yaw;
    this.lastPitch = player.pitch;
    const ease = Math.min(1, dt * 11);
    this.swayX +=
      (Math.max(-0.05, Math.min(0.05, turned * 0.6)) - this.swayX) * ease;
    this.swayY +=
      (Math.max(-0.05, Math.min(0.05, nodded * 0.6)) - this.swayY) * ease;

    const walking =
      player.grounded && speed > 0.4 ? Math.min(1, speed / 3.3) : 0;
    this.bobSize += (walking - this.bobSize) * Math.min(1, dt * 7);
    this.bob += dt * (3.2 + speed * 1.55);
    const sprinting =
      speed > 4.3 && player.grounded && player.reload <= 0 && player.aim < 0.2;
    this.sprint += ((sprinting ? 1 : 0) - this.sprint) * Math.min(1, dt * 7);
    const away =
      busy ||
      player.ladder !== null ||
      player.vault !== null ||
      player.healTime > 0;
    this.lower += ((away ? 1 : 0) - this.lower) * Math.min(1, dt * 9);
    this.fall = Math.max(0, this.fall - dt * 3.4);
    this.stab = Math.max(0, this.stab - dt * 2.4);

    // Spring recoil
    this.kickSpeed +=
      (-this.kick * 260 - this.kickSpeed * 21) * Math.min(0.03, dt);
    this.kick = Math.max(
      -0.05,
      Math.min(0.42, this.kick + this.kickSpeed * Math.min(0.03, dt)),
    );

    const [hx, hy, hz] = HIP[id];
    const close = id === "p9s" ? 0.36 : spec.scope ? 0.075 : 0.2;
    place
      .set(hx, hy, hz)
      .lerp(point.set(0, -model.sight.y, close - model.sight.z), aim);
    const calm = 1 - aim * 0.86;
    const breath =
      Math.sin(this.time * 1.5) * 0.0016 + Math.sin(this.time * 0.7) * 0.001;
    const size = this.bobSize * calm * (1 + this.sprint * 1.6);
    place.x += Math.sin(this.bob) * 0.0085 * size - this.swayX * 0.5 * calm;
    place.y +=
      -Math.abs(Math.cos(this.bob)) * 0.0095 * size +
      breath * calm -
      this.swayY * 0.35 * calm -
      this.fall * 0.045;
    place.z +=
      -this.kick * (0.055 + aim * 0.02) + Math.sin(this.bob * 2) * 0.002 * size;
    euler.set(
      -this.kick * (0.075 + spec.kick * 0.028) * (1 - aim * 0.72) +
        this.swayY * 0.9 * calm +
        this.fall * 0.06,
      -this.swayX * 1.1 * calm + Math.sin(this.bob) * 0.007 * size,
      this.swayX * 1.2 * calm +
        Math.sin(this.bob) * 0.012 * size -
        player.lean * 0.05,
      "YXZ",
    );
    // Hip shots point to the middle of the view.
    euler.y += -0.03 * (1 - aim);
    euler.x += -0.012 * (1 - aim);

    const s = this.sprint * (1 - this.lower);
    const long = id !== "p9s" && id !== "knife" && spec.slot !== 6;
    if (long) {
      place.x += s * 0.05;
      place.y -= s * 0.035;
      place.z -= s * 0.05;
      euler.x += s * 0.28;
      euler.y += s * 0.75;
      euler.z += s * 0.25;
    } else {
      place.y -= s * 0.04;
      euler.x -= s * 0.45;
    }
    const down = Math.max(this.lower, smooth(0, 1, swap));
    place.y -= down * 0.34;
    place.z -= down * 0.06;
    euler.x += down * 0.75;
    turn.setFromEuler(euler);

    // Slide, bolt, and pump
    this.slideBack = Math.max(0, this.slideBack - dt * (spec.rate / 60) * 2.4);
    const manual = id === "breacher" || id === "longbow";
    let slideShare = this.slideBack;
    let boltHand = 0;
    if (manual) {
      this.cycle = Math.min(1, this.cycle + dt / (60 / spec.rate));
      slideShare =
        player.reload > 0 && id === "breacher"
          ? 0
          : bump(0.32, 0.5, 0.58, 0.78, this.cycle);
      boltHand = id === "longbow" ? bump(0.16, 0.32, 0.8, 0.96, this.cycle) : 0;
      if (this.cycle < 1)
        turn.multiply(
          extra.setFromEuler(
            euler.set(
              -0.05 * slideShare,
              0,
              0.1 * (slideShare + boltHand * 0.5),
            ),
          ),
        );
    }

    // Reload, in shares of its whole length
    let supportHand = 0;
    let magazineOut = 0;
    let boltPull = 0;
    held.fromArray(model.support);
    if (player.reload > 0) {
      const t = 1 - player.reload / player.reloadLength;
      if (spec.shells) {
        supportHand = 1;
        const tilt = 1;
        turn.multiply(
          extra.setFromEuler(euler.set(-0.16 * tilt, 0.12, -0.42 * tilt)),
        );
        place.y += 0.03;
        held.set(
          0.0,
          -0.02 -
            bump(-1, -0.5, 0.25, 0.5, t) * 0.0 -
            (1 - smooth(0.1, 0.62, t)) * 0.17,
          0.02 + smooth(0.62, 0.85, t) * 0.05,
        );
      } else {
        const state = player.weapons[id];
        const empty = (state?.magazine ?? 1) === 0;
        const end = empty ? 0.74 : 0.86;
        const tilt = bump(0, 0.14, end + 0.02, 1, t);
        turn.multiply(
          extra.setFromEuler(euler.set(-0.22 * tilt, 0.16 * tilt, -0.4 * tilt)),
        );
        place.y += tilt * (id === "p9s" ? 0.05 : 0.035);
        place.x += tilt * 0.02;
        // The hand meets the magazine, takes it out of view, and brings a new one.
        const meet =
          smooth(0.04, 0.16, t) * (1 - smooth(end - 0.06, end + 0.08, t));
        magazineOut = bump(0.18, 0.36, 0.42, 0.62, t);
        supportHand = meet;
        const [mx, my, mz] = model.magazineAt;
        const drop = magazineOut;
        held.lerp(
          point.set(mx, my - 0.1 - drop * 0.34, mz + 0.02 + drop * -0.12),
          meet,
        );
        if (t > 0.6 && t < 0.68)
          place.y += Math.sin(((t - 0.6) / 0.08) * Math.PI) * 0.012;
        if (empty) {
          const pull = bump(0.76, 0.84, 0.92, 0.98, t);
          boltPull = bump(0.82, 0.87, 0.89, 0.91, t);
          held.lerp(
            point
              .fromArray(model.handle)
              .add(new Vector3(0, 0, -model.slideTravel * boltPull)),
            pull,
          );
          supportHand = Math.max(supportHand, pull);
          if (t < 0.88) slideShare = id === "p9s" ? 1 : slideShare;
        }
      }
    } else if (id === "breacher") held.z -= slideShare * model.slideTravel;
    if (this.parts.slide) {
      const travel = Math.max(slideShare, boltPull) * model.slideTravel;
      this.parts.slide.position.z = id === "breacher" ? -travel : -travel;
    }
    if (this.parts.magazine) {
      const [mx, my, mz] = model.magazineAt;
      this.parts.magazine.position.set(
        mx,
        my - magazineOut * 0.34,
        mz - magazineOut * 0.12,
      );
      this.parts.magazine.rotation.x = magazineOut * 0.5;
      this.parts.magazine.visible = magazineOut < 0.96;
    }

    if (id === "knife") {
      const cut =
        this.stab > 0 ? Math.sin((1 - this.stab) ** 0.6 * Math.PI) : 0;
      place.x += cut * 0.13;
      place.y += cut * 0.09;
      place.z += cut * 0.24;
      turn.multiply(
        extra.setFromEuler(euler.set(-0.25 * cut, 0.35 - cut * 0.4, 0.5 * cut)),
      );
    }
    if (id === "grenade" && player.throwing > 0) {
      const t = 1 - player.throwing / 0.42;
      const back = bump(0, 0.45, 0.55, 0.8, t);
      const out = smooth(0.55, 1, t);
      place.y += back * 0.2 - out * 0.05;
      place.z += -back * 0.16 + out * 0.34;
      turn.multiply(
        extra.setFromEuler(euler.set(-0.9 * back + 0.6 * out, 0, 0)),
      );
    }

    gun.position.copy(place);
    gun.quaternion.copy(turn);

    // Arms hang from fixed shoulders just under the view.
    pose.copy(this.rest);
    for (const spot of pose.place) {
      spot.sub(EYE);
      spot.y -= 0.045 + down * 0.12;
      spot.z -= 0.05 - aim * 0.02;
    }
    pole.set(-0.55, -1, -0.15);
    const right =
      id === "knife" || spec.slot === 6
        ? point.set(0, 0, 0)
        : point.set(0, -0.045, -0.022);
    if (boltHand > 0) {
      right.lerp(
        new Vector3()
          .fromArray(model.handle)
          .add(new Vector3(0, 0, -slideShare * model.slideTravel)),
        boltHand,
      );
    }
    placeHand(
      pose,
      "R",
      boltHand > 0.5 ? PLANS.PINCH : gripPlan(id),
      right.clone(),
      place,
      turn,
      pole,
      player.triggerHeld ? 1 : 0,
    );
    pole.set(0.75, -1, -0.1);
    const oneHand = id === "knife" || spec.slot === 6;
    if (oneHand) {
      const free = new Vector3(0.22, -0.34 - this.bobSize * 0.02, 0.24);
      placeHand(
        pose,
        "L",
        PLANS.BALL,
        free,
        new Vector3(),
        new Quaternion(),
        pole,
      );
    } else {
      const plan =
        supportHand > 0.5 && !(id === "breacher")
          ? PLANS.MAGAZINE
          : supportPlan(id);
      placeHand(pose, "L", plan, held.clone(), place, turn, pole);
    }
    const { joints, parent, names } = pose.anatomy;
    for (let i = 0; i < names.length; i += 1)
      if (/^(F\d|Twist)/.test(names[i])) {
        const p = parent[i];
        pose.place[i]
          .copy(joints[i])
          .sub(joints[p])
          .applyQuaternion(pose.turn[p])
          .add(pose.place[p]);
      }
    this.sleeves.write(pose);
    this.gloves.write(pose);

    group.position.copy(eye);
    group.rotation.set(-player.pitch, player.yaw, -player.lean * 0.12, "YXZ");
    // A scope fills the view, so the weapon itself is hidden.
    group.visible = !(spec.scope && aim > 0.9);

    this.flashFor -= dt;
    this.flash.visible = this.flashFor > 0;
    this.flash.position
      .fromArray(model.muzzle)
      .applyQuaternion(turn)
      .add(place);
    this.flash.quaternion.copy(turn);
    this.dot.visible = aim > 0.4;
    group.updateMatrixWorld();
    this.muzzle.copy(this.flash.position);
    group.localToWorld(this.muzzle);
    this.eject.fromArray(model.eject).applyQuaternion(turn).add(place);
    group.localToWorld(this.eject);
  }

  dispose() {
    this.sleeves.dispose();
    this.gloves.dispose();
    (this.sleeves.mesh.material as MeshStandardMaterial).dispose();
    this.sleeves.mesh.geometry.dispose();
    this.gloves.mesh.geometry.dispose();
    this.metal.dispose();
    this.flashMaterial.map?.dispose();
    this.flashMaterial.dispose();
  }
}

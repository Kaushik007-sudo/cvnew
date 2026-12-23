import {
  Color,
  DirectionalLight,
  type InstancedMesh,
  Mesh,
  type Object3D,
  Scene,
  Vector3,
  type WebGLRenderer,
} from "three";
import type { ModelPack } from "./render/pack";
import {
  createRocks,
  Forest,
  type NatureExtra,
  undergrowthMaterials,
} from "./render/forest";
import {
  createGround,
  createWater,
  GroundPaint,
  Undergrowth,
} from "./render/ground";
import { LightVolume } from "./render/light-volume";
import {
  LookBook,
  sharedUniforms,
  type SharedUniforms,
  TextureShelf,
  bindVolume,
} from "./render/looks";
import { drawProps } from "./render/props";
import { Sky } from "./render/sky";
import { Structures } from "./render/structures";
import type { Simulation } from "./simulation";
import type { MissionDefinition } from "./state";

export type QualityPlan = {
  /** Highest device pixel ratio. */
  pixels: number;
  shadowSize: number;
  /** Half the width of the sharp shadow area. */
  shadowReach: number;
  /** Frames between shadow updates. */
  shadowEvery: number;
  grassReach: number;
  grassSpacing: number;
  trees: number;
  detail: boolean;
  rain: number;
  beams: boolean;
  antialias: boolean;
};

export const QUALITY: Record<"low" | "medium" | "high", QualityPlan> = {
  low: {
    pixels: 1,
    shadowSize: 1024,
    shadowReach: 30,
    shadowEvery: 3,
    grassReach: 13,
    grassSpacing: 1.05,
    trees: 17,
    detail: false,
    rain: 1600,
    beams: false,
    antialias: false,
  },
  medium: {
    pixels: 1.25,
    shadowSize: 1536,
    shadowReach: 38,
    shadowEvery: 2,
    grassReach: 19,
    grassSpacing: 0.9,
    trees: 27,
    detail: true,
    rain: 3500,
    beams: true,
    antialias: true,
  },
  high: {
    pixels: 1.75,
    shadowSize: 2048,
    shadowReach: 45,
    shadowEvery: 1,
    grassReach: 25,
    grassSpacing: 0.82,
    trees: 40,
    detail: true,
    rain: 6000,
    beams: true,
    antialias: true,
  },
};

const view = new Vector3();
const side = new Vector3();
const up = new Vector3();

/** Everything in a mission that does not depend on who is playing: land, buildings, sky, and light. */
export class Stage {
  readonly scene = new Scene();
  readonly shared: SharedUniforms;
  readonly shelf: TextureShelf;
  readonly looks: LookBook;
  readonly structures: Structures;
  readonly sun: DirectionalLight;
  private readonly sunDirection: Vector3;
  private readonly sky: Sky;
  private readonly volume: LightVolume;
  private readonly paint: GroundPaint;
  private readonly forest: Forest;
  private readonly grass: Undergrowth;
  private shadowAge = 99;
  private flash = 0;

  private constructor(
    readonly mission: MissionDefinition,
    sim: Simulation,
    private readonly renderer: WebGLRenderer,
    private readonly nature: ModelPack<NatureExtra>,
    readonly plan: QualityPlan,
  ) {
    const { env } = mission;
    const { level, world } = sim;
    const { azimuth, height } = env.sun;
    this.sunDirection = new Vector3(
      Math.sin(azimuth) * Math.cos(height),
      Math.sin(height),
      Math.cos(azimuth) * Math.cos(height),
    );
    this.shared = sharedUniforms(env, this.sunDirection);
    this.shared.shadowReach.value = plan.shadowReach;
    this.shelf = new TextureShelf(
      Math.min(plan.detail ? 8 : 2, renderer.capabilities.getMaxAnisotropy()),
    );
    this.looks = new LookBook(this.shelf, this.shared, plan.detail);
    this.sky = new Sky(
      env,
      this.sunDirection,
      this.shared.fogTint.value,
      this.shared.fogSun.value,
    );
    this.scene.add(this.sky.mesh);
    this.scene.environmentIntensity = env.ambient;
    this.refreshEnvironment();

    this.volume = new LightVolume(level, world, this.sunDirection);
    bindVolume(this.shared, this.volume);
    this.paint = new GroundPaint(level);
    const tint = new Color(env.ground?.tint ?? 0xffffff);
    this.scene.add(
      createGround(world.terrain, this.paint, this.shelf, this.shared, {
        detail: plan.detail,
        tint,
      }),
    );
    const water = createWater(level, this.shared);
    if (water) this.scene.add(water);
    this.forest = new Forest(
      level,
      world.terrain,
      nature,
      this.shelf,
      this.shared,
      plan.trees,
    );
    this.scene.add(this.forest.group);
    this.scene.add(
      createRocks(
        level,
        world.terrain,
        nature,
        this.shelf,
        this.shared,
        plan.detail,
      ),
    );
    const plants = undergrowthMaterials(this.shelf, this.shared, tint);
    this.grass = new Undergrowth(
      [
        ...["grassA", "grassB", "grassC"].map((name) => ({
          geometry: nature.geometry(name),
          material: plants.grass,
          size: 1.5,
        })),
        { geometry: nature.geometry("fern"), material: plants.fern, size: 1.5 },
      ],
      world.terrain,
      this.paint,
      (x, z, y) => world.overlaps(x, y + 0.02, z, 0.1, 0.7),
      plan.grassReach,
      // Snow buries most of the low plants.
      plan.grassSpacing * (env.ground?.snow ? 1.9 : 1),
      level.terrain.water,
    );
    this.scene.add(this.grass.group);
    this.structures = new Structures(level, this.looks, (kit, owned) =>
      drawProps(level, kit, owned),
    );
    this.scene.add(this.structures.group);

    this.sun = new DirectionalLight(env.sun.color, env.sun.power);
    this.sun.castShadow = true;
    const { shadow } = this.sun;
    shadow.mapSize.set(plan.shadowSize, plan.shadowSize);
    Object.assign(shadow.camera, {
      left: -plan.shadowReach,
      right: plan.shadowReach,
      top: plan.shadowReach,
      bottom: -plan.shadowReach,
      near: 1,
      far: 260,
    });
    shadow.normalBias = 0.06;
    shadow.bias = -0.0004;
    shadow.autoUpdate = false;
    // Layer 1 is the player's own hands.
    this.sun.layers.enable(1);
    this.scene.add(this.sun, this.sun.target);
  }

  static async create(
    mission: MissionDefinition,
    sim: Simulation,
    renderer: WebGLRenderer,
    nature: ModelPack<NatureExtra>,
    plan: QualityPlan,
    progress: (share: number) => void,
    pause: () => Promise<void>,
  ) {
    const stage = new Stage(mission, sim, renderer, nature, plan);
    await pause();
    await stage.volume.bake(progress, pause);
    await stage.shelf.ready();
    return stage;
  }

  /** Also needed after the browser took the graphics card away. */
  refreshEnvironment() {
    this.scene.environment = this.sky.createEnvironment(this.renderer);
  }

  thunder(strength: number) {
    this.flash = strength;
  }

  /** Follows the camera with grass, trees, and shadows. */
  update(eye: Vector3, forward: Vector3, dt: number) {
    this.shared.time.value += dt;
    this.sky.material.uniforms.time.value = this.shared.time.value;
    this.flash = Math.max(0, this.flash - dt * 2.6);
    const flicker = this.flash * (0.6 + 0.4 * Math.sin(this.flash * 40));
    this.sky.material.uniforms.flash.value = flicker;
    this.shared.boost.value = Math.max(this.shared.boost.value, 0);
    this.scene.environmentIntensity =
      this.mission.env.ambient * (1 + flicker * 3);
    const open = Math.min(1, this.volume.skyAt(eye.x, eye.y, eye.z) * 2.5);
    this.shared.openAir.value +=
      (open - this.shared.openAir.value) * Math.min(1, dt * 3);
    this.sky.mesh.position.copy(eye);
    this.forest.update(eye.x, eye.z);
    this.grass.update(eye.x, eye.z);
    this.shadowAge += 1;
    if (this.shadowAge < this.plan.shadowEvery) return;
    this.shadowAge = 0;
    const { shadowReach, shadowSize } = this.plan;
    view
      .set(forward.x, 0, forward.z)
      .normalize()
      .multiplyScalar(shadowReach * 0.66)
      .add(eye);
    // The area moves in whole shadow pixels, so edges do not crawl.
    side.set(this.sunDirection.z, 0, -this.sunDirection.x).normalize();
    up.crossVectors(this.sunDirection, side).normalize();
    const pixel = (shadowReach * 2) / shadowSize;
    const a = Math.round(view.dot(side) / pixel) * pixel;
    const b = Math.round(view.dot(up) / pixel) * pixel;
    const c = view.dot(this.sunDirection);
    view
      .set(0, 0, 0)
      .addScaledVector(side, a)
      .addScaledVector(up, b)
      .addScaledVector(this.sunDirection, c);
    this.shared.shadowCentre.value.copy(view);
    this.sun.target.position.copy(view);
    this.sun.position.copy(view).addScaledVector(this.sunDirection, 130);
    this.sun.shadow.needsUpdate = true;
  }

  dispose() {
    this.scene.traverse((child: Object3D) => {
      if (!(child instanceof Mesh)) return;
      child.geometry.dispose();
      for (const material of Array.isArray(child.material)
        ? child.material
        : [child.material])
        material.dispose();
      if ("isInstancedMesh" in child)
        (child as unknown as InstancedMesh).dispose();
    });
    this.sun.shadow.map?.dispose();
    this.structures.dispose();
    this.looks.dispose();
    this.shelf.dispose();
    this.sky.dispose();
    this.volume.dispose();
    this.paint.texture.dispose();
  }
}

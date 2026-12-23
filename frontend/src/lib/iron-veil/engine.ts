import {
  ACESFilmicToneMapping,
  Frustum,
  Matrix4,
  PCFShadowMap,
  PerspectiveCamera,
  Sphere,
  Vector3,
  WebGLRenderer,
} from "three";
import { PROP_SHAPES } from "./prop-shapes";
import { type AudioVolumes, IronAudio, voiceLine } from "./audio";
import { type Action, Controls } from "./input";
import {
  currentSpread,
  cycleFireMode,
  eyeOf,
  selectWeapon,
  setStance,
  startReload,
  viewDirection,
} from "./player";
import { Effects, Precipitation } from "./render/effects";
import { Fixtures } from "./render/fixtures";
import type { NatureExtra } from "./render/forest";
import { gunMaterial } from "./render/gun-material";
import { loadPack, type ModelPack } from "./render/pack";
import { Figure, Wardrobe } from "./render/people";
import type { SoldierExtra } from "./render/rig";
import { HAND_LAYER, ViewModel } from "./render/viewmodel";
import type { GameSettings, QualityId } from "./settings";
import { Simulation, type Snapshot } from "./simulation";
import { QUALITY, type QualityPlan, Stage } from "./stage";
import type { MissionDefinition, MissionResult, SimEvent } from "./state";
import { WEAPONS, type DifficultyId, type WeaponId } from "./weapons";

/** Lens for the hands and the weapon, at rest and while aiming. */
const HAND_FOV = 52;
const HAND_FOV_AIMED = 30;

export type EnginePhase =
  "loading" | "menu" | "playing" | "paused" | "map" | "finished";

export type Marker = {
  id: string;
  x: number;
  y: number;
  distance: number;
  optional: boolean;
  behind: boolean;
};
export type Threat = { angle: number; level: number; hot: boolean };

/** What the head-up display draws every frame. */
export type HudFrame = {
  sim: Simulation;
  spread: number;
  aim: number;
  scoped: boolean;
  markers: Marker[];
  threats: Threat[];
  fov: number;
  width: number;
  height: number;
  dt: number;
};

export type EngineEvents = {
  onPhase: (phase: EnginePhase) => void;
  onProgress: (share: number) => void;
  onHud: (frame: HudFrame) => void;
  onEvent: (event: SimEvent) => void;
  onSubtitle: (speaker: string, text: string) => void;
  onAction: (action: Action) => void;
  onFinish: (result: MissionResult) => void;
  onCheckpoint: (snapshot: Snapshot) => void;
  onContextLost: (lost: boolean) => void;
};

const STEP = 1 / 50;
const BASE = "/games/iron-veil/";

/** Picks a starting quality. The resolution then follows the measured speed. */
export function guessQuality(): Exclude<QualityId, "auto"> {
  const cores = navigator.hardwareConcurrency || 4;
  const memory =
    (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  if (window.matchMedia("(pointer: coarse)").matches)
    return cores >= 8 && memory >= 6 ? "medium" : "low";
  if (cores <= 4 || memory <= 4) return "medium";
  return "high";
}

/** Draws a mission, plays its sound, and passes the controls to the simulation. */
export class IronVeilEngine {
  readonly audio = new IronAudio();
  readonly controls: Controls;
  phase: EnginePhase = "loading";
  sim: Simulation | null = null;
  private readonly renderer: WebGLRenderer;
  private readonly camera = new PerspectiveCamera(68, 1, 0.06, 1500);
  private readonly handCamera = new PerspectiveCamera(HAND_FOV, 1, 0.01, 12);
  private stage: Stage | null = null;
  private packs: Promise<
    [ModelPack<SoldierExtra>, ModelPack<NatureExtra>]
  > | null = null;
  private wardrobe: Wardrobe | null = null;
  private hands: ViewModel | null = null;
  private effects: Effects | null = null;
  private fixtures: Fixtures | null = null;
  private rain: Precipitation | null = null;
  private readonly figures = new Map<number, Figure>();
  private friend: Figure | null = null;
  private settings: GameSettings;
  private plan: QualityPlan = QUALITY.medium;
  private width = 1;
  private height = 1;
  private scale = 1;
  private frameTime = 1 / 60;
  private slowFor = 0;
  private fastFor = 0;
  private clock = 0;
  private last = 0;
  private spare = 0;
  private request = 0;
  private ticket = 0;
  private shake = 0;
  private fall = 0;
  private menuTime = 0;
  private roof = -1e4;
  private roofIn = 0;
  private tension = 0;
  private disposed = false;
  private readonly wrecks: Array<{
    x: number;
    y: number;
    z: number;
    left: number;
  }> = [];
  private readonly eye = new Vector3();
  private readonly forward = new Vector3();
  private readonly probe = new Vector3();
  private readonly frustum = new Frustum();
  private readonly matrix = new Matrix4();
  private readonly sphere = new Sphere(new Vector3(), 1.4);
  private readonly later: Array<{ at: number; run: () => void }> = [];

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly events: EngineEvents,
    settings: GameSettings,
  ) {
    this.settings = settings;
    const quality =
      settings.quality === "auto" ? guessQuality() : settings.quality;
    this.plan = QUALITY[quality];
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: this.plan.antialias,
      powerPreference: "high-performance",
    });
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.autoClear = false;
    this.handCamera.layers.set(HAND_LAYER);
    this.controls = new Controls(canvas, {
      look: (dx, dy) => this.look(dx, dy),
      action: (action) => this.act(action),
      released: () => {
        if (this.phase === "playing") this.pause();
      },
    });
    this.applySettings(settings);
    canvas.addEventListener("webglcontextlost", this.onLost);
    canvas.addEventListener("webglcontextrestored", this.onRestored);
    document.addEventListener("visibilitychange", this.onHidden);
  }

  private readonly onLost = (event: Event) => {
    event.preventDefault();
    this.pause();
    this.events.onContextLost(true);
  };
  private readonly onRestored = () => {
    this.stage?.refreshEnvironment();
    this.events.onContextLost(false);
  };
  private readonly onHidden = () => {
    if (document.hidden) this.pause();
  };

  applySettings(settings: GameSettings) {
    this.settings = settings;
    this.controls.toggleAim = settings.toggleAim;
    const volumes: AudioVolumes = {
      master: settings.volume,
      music: settings.music,
      speech: settings.speech,
    };
    this.audio.setVolumes(volumes);
  }

  resize(width: number, height: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.applySize();
  }

  private applySize() {
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, this.plan.pixels) * this.scale,
    );
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.handCamera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.handCamera.updateProjectionMatrix();
  }

  /** Loads the land and buildings of a mission and shows them behind the menu. */
  async load(mission: MissionDefinition) {
    const ticket = (this.ticket += 1);
    cancelAnimationFrame(this.request);
    this.setPhase("loading");
    this.events.onProgress(0.02);
    const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
    const stale = () => this.disposed || ticket !== this.ticket;
    this.packs ??= Promise.all([
      loadPack<SoldierExtra>(`${BASE}soldier.bin.gz`),
      loadPack<NatureExtra>(`${BASE}nature.bin.gz`),
    ]);
    let packs;
    try {
      packs = await this.packs;
    } catch (error) {
      this.packs = null;
      throw error;
    }
    const [people, nature] = packs;
    if (stale()) return false;
    this.clearPlay();
    this.stage?.dispose();
    this.stage = null;
    this.events.onProgress(0.2);
    await pause();
    const sim = new Simulation(mission, this.settings.difficulty);
    this.events.onProgress(0.32);
    await pause();
    if (stale()) return false;
    const stage = await Stage.create(
      mission,
      sim,
      this.renderer,
      nature,
      this.plan,
      (share) => this.events.onProgress(0.42 + share * 0.4),
      pause,
    );
    if (stale()) {
      stage.dispose();
      return false;
    }
    this.stage = stage;
    this.renderer.toneMappingExposure = mission.env.exposure;
    this.wardrobe = new Wardrobe(
      people,
      stage.shelf,
      stage.shared,
      gunMaterial(stage.shared),
      this.plan.detail,
    );
    // Hands and weapon get a little more light than the world, so they stay readable in the dark.
    const close = { ...stage.shared, boost: { value: 0.16 } };
    this.hands = new ViewModel(this.wardrobe, gunMaterial(close), close);
    stage.scene.add(this.hands.group);
    if (
      mission.env.weather === "rain" ||
      mission.env.weather === "storm" ||
      mission.env.weather === "snow"
    ) {
      this.rain = new Precipitation(mission.env, this.plan.rain);
      stage.scene.add(this.rain.mesh);
    }
    this.attach(sim);
    await stage.shelf.ready();
    this.events.onProgress(0.9);
    await pause();
    if (stale()) return false;
    await this.warmUp();
    if (stale()) return false;
    this.events.onProgress(1);
    this.showMenu();
    this.last = performance.now();
    this.request = requestAnimationFrame(this.frame);
    return true;
  }

  /** Compiles every shader now, so the first shot or explosion does not stutter. */
  private async warmUp() {
    const { stage, renderer, camera, hands, fixtures } = this;
    if (!stage || !hands || !fixtures || !this.sim) return;
    fixtures.warmUp();
    hands.group.visible = true;
    const hidden: Array<{ visible: boolean }> = [];
    stage.scene.traverse((child) => {
      if (child.visible) return;
      child.visible = true;
      hidden.push(child);
    });
    camera.layers.enable(HAND_LAYER);
    await renderer.compileAsync(stage.scene, camera).catch(() => undefined);
    camera.layers.disable(HAND_LAYER);
    for (const child of hidden) child.visible = false;
  }

  /** Connects a new run of the mission to the scene. */
  private attach(sim: Simulation) {
    const { stage, wardrobe } = this;
    if (!stage || !wardrobe) return;
    this.clearRun();
    stage.structures.reset();
    this.sim = sim;
    this.effects = new Effects(stage.shared, sim.env);
    this.fixtures = new Fixtures(sim, stage.looks, wardrobe, this.plan.beams);
    stage.scene.add(this.effects.group, this.fixtures.group);
    for (const owner of sim.removed) stage.structures.remove(owner);
    if (sim.companion) {
      this.friend = new Figure(wardrobe, "prisoner", 0);
      stage.scene.add(this.friend.group);
    }
    this.syncFigures();
    this.spare = 0;
    this.fall = 0;
    this.shake = 0;
    this.later.length = 0;
    this.wrecks.length = 0;
  }

  private syncFigures() {
    const { sim, stage, wardrobe } = this;
    if (!sim || !stage || !wardrobe) return;
    for (const soldier of sim.soldiers) {
      if (this.figures.has(soldier.id)) continue;
      const figure = new Figure(wardrobe, soldier.role, soldier.id);
      this.figures.set(soldier.id, figure);
      stage.scene.add(figure.group);
    }
  }

  private clearRun() {
    for (const figure of this.figures.values()) {
      figure.group.removeFromParent();
      figure.dispose();
    }
    this.figures.clear();
    this.friend?.group.removeFromParent();
    this.friend?.dispose();
    this.friend = null;
    this.fixtures?.group.removeFromParent();
    this.fixtures?.dispose();
    this.fixtures = null;
    this.effects?.group.removeFromParent();
    this.effects?.dispose();
    this.effects = null;
  }

  private clearPlay() {
    this.clearRun();
    this.sim = null;
    this.hands?.group.removeFromParent();
    this.hands?.dispose();
    this.hands = null;
    this.rain?.dispose();
    this.rain = null;
    this.wardrobe?.dispose();
    this.wardrobe = null;
  }

  private setPhase(phase: EnginePhase) {
    if (this.phase === phase) return;
    this.phase = phase;
    this.controls.active = phase === "playing";
    this.audio.setPaused(phase !== "playing" && phase !== "map");
    this.events.onPhase(phase);
  }

  get missionId() {
    return this.stage?.mission.id ?? null;
  }

  /** Starts the loaded mission, from a checkpoint if there is one. */
  begin(
    difficulty: DifficultyId,
    options: { snapshot?: Snapshot | null; extra?: WeaponId | null } = {},
  ) {
    const { stage } = this;
    if (!stage) return;
    this.audio.start();
    const { snapshot, extra } = options;
    const sim = new Simulation(
      stage.mission,
      snapshot?.difficulty ?? difficulty,
      { extraWeapons: extra ? [extra] : [] },
    );
    if (snapshot && snapshot.missionId === stage.mission.id)
      sim.restore(snapshot);
    this.attach(sim);
    this.play();
    if (!snapshot && sim.lastSnapshot)
      this.events.onCheckpoint(sim.lastSnapshot);
  }

  /** Back to the last checkpoint after a failure. */
  retry() {
    const snapshot = this.sim?.lastSnapshot;
    this.begin(this.settings.difficulty, { snapshot });
  }

  private play() {
    this.controls.reset();
    this.setPhase("playing");
    this.controls.lock();
    this.last = performance.now();
  }

  resume() {
    if (this.phase !== "paused" && this.phase !== "map") return;
    this.audio.start();
    this.play();
  }

  pause() {
    if (this.phase !== "playing" && this.phase !== "map") return;
    this.controls.reset();
    this.setPhase("paused");
    this.controls.unlock();
  }

  toggleMap() {
    if (this.phase === "map") this.resume();
    else if (this.phase === "playing") {
      this.controls.reset();
      this.setPhase("map");
      this.controls.unlock();
    }
  }

  /** Leaves the mission and lets the camera drift over the base. */
  showMenu() {
    const { stage } = this;
    this.audio.stopSpeech();
    this.controls.unlock();
    if (!stage) return;
    const used =
      this.sim && (this.sim.time > 0.01 || this.sim.removed.size > 0);
    if (used)
      this.attach(new Simulation(stage.mission, this.settings.difficulty));
    if (this.sim) {
      this.sim.player.alive = false;
      this.sim.player.y = -400;
      this.sim.events.length = 0;
    }
    this.menuTime = 0;
    this.setPhase("menu");
  }

  /** Turns the view by a distance in pixels. */
  look(dx: number, dy: number) {
    const { sim } = this;
    if (this.phase !== "playing" || !sim?.player.alive) return;
    const { player } = sim;
    const zoom =
      1 + (WEAPONS[player.weapon].aimFov / this.settings.fov - 1) * player.aim;
    const speed = 0.0021 * this.settings.sensitivity * zoom;
    player.yaw -= dx * speed;
    player.pitch = Math.max(
      -1.5,
      Math.min(
        1.5,
        player.pitch - dy * speed * (this.settings.invertY ? -1 : 1),
      ),
    );
  }

  /** Runs one key or button press. */
  act(action: Action) {
    const { sim } = this;
    if (action === "map") {
      this.toggleMap();
      return;
    }
    if (this.phase !== "playing" || !sim) return;
    if (action === "pause") {
      this.pause();
      return;
    }
    const { player } = sim;
    if (!player.alive) return;
    this.events.onAction(action);
    const owned = (Object.keys(player.weapons) as WeaponId[]).sort(
      (a, b) => WEAPONS[a].slot - WEAPONS[b].slot || a.localeCompare(b),
    );
    switch (action) {
      case "crouch":
        setStance(sim, player.stance === "crouch" ? "stand" : "crouch");
        return;
      case "prone":
        setStance(sim, player.stance === "prone" ? "crouch" : "prone");
        return;
      case "reload":
        startReload(sim);
        return;
      case "mode":
        cycleFireMode(sim);
        return;
      case "grenade":
        if (player.weapons.grenade)
          selectWeapon(
            sim,
            player.weapon === "grenade" ? player.previousWeapon : "grenade",
          );
        else sim.message("No grenades");
        return;
      case "detonate":
        if (!sim.detonate()) sim.message("No charges are set");
        else this.audio.play("beep");
        return;
      case "nightVision":
        player.nightVision = !player.nightVision;
        this.audio.play("beep-ui");
        return;
      case "last":
        selectWeapon(sim, player.previousWeapon);
        return;
      case "next":
      case "previous": {
        const at = owned.indexOf(player.weapon);
        selectWeapon(
          sim,
          owned[
            (at + (action === "next" ? 1 : -1) + owned.length) % owned.length
          ],
        );
        return;
      }
      case "objectives":
        return;
      default: {
        const slot = Number(action.slice(4));
        const list = owned.filter((id) => WEAPONS[id].slot === slot);
        if (list.length)
          selectWeapon(
            sim,
            list[(list.indexOf(player.weapon) + 1) % list.length],
          );
      }
    }
  }

  // --- one frame --------------------------------------------------------------

  private readonly frame = (now: number) => {
    if (this.disposed) return;
    this.request = requestAnimationFrame(this.frame);
    const elapsed = (now - this.last) / 1000;
    this.last = now;
    if (elapsed <= 0) return;
    this.advance(Math.min(0.1, elapsed));
    this.watchSpeed(elapsed);
  };

  /** Moves everything by `dt` seconds and draws it. */
  advance(dt: number) {
    const { sim, stage, phase } = this;
    if (!sim || !stage) return;
    if (phase === "loading") return;
    this.clock += dt;
    if (phase === "playing") {
      const input = this.controls.read(dt);
      this.spare = Math.min(0.12, this.spare + dt);
      while (this.spare > 0) {
        const step = Math.min(STEP, this.spare);
        this.spare -= step;
        sim.update(input, step);
      }
      this.handleEvents(sim);
    } else if (phase === "menu") {
      sim.update(
        {
          forward: 0,
          right: 0,
          sprint: false,
          jump: false,
          fire: false,
          aim: false,
          use: false,
          heal: false,
          lean: 0,
        },
        Math.min(dt, 0.05),
      );
      sim.events.length = 0;
    }
    const moving = phase === "playing" || phase === "menu";
    if (phase === "menu") this.menuCamera(dt);
    else this.playerCamera(dt);
    this.draw(moving ? dt : 0);
    if (phase === "playing") this.report(sim, dt);
  }

  private menuCamera(dt: number) {
    const { camera, stage } = this;
    if (!stage) return;
    const { shots } = stage.mission;
    this.menuTime += dt;
    const length = 14;
    const shot = shots[Math.floor(this.menuTime / length) % shots.length];
    const t = (this.menuTime % length) / length;
    this.eye.fromArray(shot.from).lerp(this.probe.fromArray(shot.to), t);
    camera.position.copy(this.eye);
    camera.up.set(0, 1, 0);
    camera.lookAt(this.probe.fromArray(shot.look));
    camera.getWorldDirection(this.forward);
    this.setLens(46);
    this.audio.listen(
      this.eye,
      Math.atan2(this.forward.x, this.forward.z),
      () => false,
    );
  }

  private setLens(fov: number) {
    if (Math.abs(this.camera.fov - fov) < 0.01) return;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  private playerCamera(dt: number) {
    const { sim, camera, settings } = this;
    if (!sim) return;
    const { player } = sim;
    const eye = eyeOf(player);
    this.fall +=
      ((player.alive ? 0 : 1) - this.fall) *
      Math.min(1, dt * (player.alive ? 20 : 3.2));
    this.shake = Math.max(0, this.shake - dt * 1.7);
    const s = this.shake ** 2;
    const wave = (k: number) => Math.sin(this.clock * (31 + k * 7) + k * 2);
    this.eye.set(
      eye.x,
      eye.y - this.fall * Math.max(0, player.height - 0.4),
      eye.z,
    );
    camera.position.copy(this.eye);
    camera.rotation.set(
      player.pitch + wave(1) * s * 0.03 - this.fall * 0.1,
      player.yaw + Math.PI + wave(2) * s * 0.03,
      -player.lean * 0.1 + wave(3) * s * 0.04 + this.fall * 1.15,
      "YXZ",
    );
    const spec = WEAPONS[player.weapon];
    const aim = player.aim * player.aim * (3 - 2 * player.aim);
    const zoom = spec.scope
      ? aim > 0.9
        ? spec.aimFov
        : settings.fov - aim * 12
      : settings.fov +
        (Math.min(spec.aimFov, settings.fov) - settings.fov) * aim;
    const run =
      Math.hypot(player.vx, player.vz) > 4.6 && player.grounded ? 3.5 : 0;
    this.setLens(
      camera.fov +
        (zoom + run - camera.fov) *
          Math.min(1, dt * (spec.scope && aim > 0.9 ? 60 : 14)),
    );
    camera.getWorldDirection(this.forward);
    const { world } = sim;
    this.audio.listen(
      this.eye,
      player.yaw,
      (at) =>
        !world.clear(this.eye.x, this.eye.y, this.eye.z, at.x, at.y, at.z),
    );
  }

  private draw(dt: number) {
    const { stage, sim, renderer, camera, hands, effects, fixtures } = this;
    if (!stage || !sim || !effects || !fixtures || !hands) return;
    for (let i = this.later.length - 1; i >= 0; i -= 1)
      if (this.later[i].at <= this.clock) this.later.splice(i, 1)[0].run();
    this.syncFigures();
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(
      this.matrix.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ),
    );
    const inView = (x: number, y: number, z: number) => {
      this.sphere.center.set(x, y + 0.9, z);
      return this.frustum.intersectsSphere(this.sphere);
    };
    for (const soldier of sim.soldiers) {
      const figure = this.figures.get(soldier.id);
      if (!figure) continue;
      const distance = Math.hypot(
        soldier.x - this.eye.x,
        soldier.y - this.eye.y,
        soldier.z - this.eye.z,
      );
      const seen = distance < 170 && inView(soldier.x, soldier.y, soldier.z);
      figure.update(soldier, dt, distance * (camera.fov / 68), seen);
    }
    if (sim.companion) {
      if (!this.friend && this.wardrobe) {
        this.friend = new Figure(this.wardrobe, "prisoner", 0);
        stage.scene.add(this.friend.group);
      }
      this.friend?.updateCompanion(sim.companion, dt, true);
    } else if (this.friend) this.friend.group.visible = false;
    fixtures.update(dt, this.phase === "menu" ? this.eye : sim.player);
    for (const wreck of this.wrecks)
      if (wreck.left > 0) {
        wreck.left -= dt;
        effects.burn(wreck, dt);
      }
    const flame = sim.level.lights.find((light) => light.flame);
    if (flame) {
      stage.shared.flame.value.set(flame.x, flame.y, flame.z, flame.range);
      if (Math.hypot(flame.x - this.eye.x, flame.z - this.eye.z) < 60)
        effects.campfire({ x: flame.x, y: flame.y - 0.8, z: flame.z }, dt);
    }
    if (sim.helicopter && sim.helicopter.y - sim.helicopter.landing.y < 9)
      effects.dust(sim.helicopter.landing, dt, 9);
    effects.update(dt);
    const playing = this.phase !== "menu";
    if (playing) hands.update(sim.player, this.eye, dt, !sim.player.alive);
    hands.group.visible &&= playing && sim.player.alive;
    if (this.rain) {
      this.roofIn -= dt;
      if (this.roofIn <= 0) {
        this.roofIn = 0.25;
        const roof = sim.world.ceilingAt(
          this.eye.x,
          this.eye.z,
          0.1,
          this.eye.y,
        );
        this.roof = roof < this.eye.y + 30 ? roof : -1e4;
      }
      this.rain.update(this.clock, this.roof);
    }
    stage.shared.boost.value = playing && sim.player.nightVision ? 1 : 0;
    // The lamps die with a short flicker.
    const power = stage.shared.lampPower;
    power.value += ((sim.powerOff ? 0 : 1) - power.value) * Math.min(1, dt * 9);
    stage.update(this.eye, this.forward, dt);
    renderer.clear();
    renderer.render(stage.scene, camera);
    if (hands.group.visible) {
      renderer.clearDepth();
      this.handCamera.position.copy(camera.position);
      this.handCamera.quaternion.copy(camera.quaternion);
      const { player } = sim;
      const spec = WEAPONS[player.weapon];
      // The sights come closer too, but less than the view behind them.
      const near = spec.scope ? HAND_FOV : HAND_FOV_AIMED;
      const aim = player.aim * player.aim * (3 - 2 * player.aim);
      this.handCamera.fov = HAND_FOV + (near - HAND_FOV) * aim;
      this.handCamera.updateProjectionMatrix();
      renderer.render(stage.scene, this.handCamera);
    }
    this.updateSound(sim, dt);
  }

  private updateSound(sim: Simulation, dt: number) {
    const { player } = sim;
    const fighting = sim.soldiers.some(
      (soldier) => soldier.mode === "combat" && soldier.unseenFor < 8,
    );
    const wary = Math.max(
      0,
      ...sim.soldiers.map((soldier) =>
        soldier.mode === "dead" ? 0 : soldier.awareness,
      ),
    );
    const goal =
      this.phase === "menu"
        ? 0.3
        : fighting
          ? 1
          : sim.alarm.active
            ? 0.72
            : Math.max(0.12, wary * 0.6);
    this.tension = goal;
    const nearest = (list: Array<{ x: number; y: number; z: number }>) => {
      let best: { x: number; y: number; z: number } | null = null;
      let close = 60;
      for (const item of list) {
        const distance = Math.hypot(item.x - this.eye.x, item.z - this.eye.z);
        if (distance < close) {
          close = distance;
          best = item;
        }
      }
      return best;
    };
    let water: { x: number; y: number; z: number } | null = null;
    const pool = sim.level.terrain.water;
    if (pool) {
      let close = 45;
      for (let k = 0; k < 24; k += 1) {
        const angle = (k / 8) * 2 * Math.PI;
        const reach = [6, 18, 38][Math.floor(k / 8)];
        const x = this.eye.x + Math.cos(angle) * reach;
        const z = this.eye.z + Math.sin(angle) * reach;
        if (
          reach < close &&
          pool.inside(x, z) &&
          sim.world.terrain.heightAt(x, z) < pool.level
        ) {
          close = reach;
          water = { x, y: pool.level, z };
        }
      }
    }
    this.audio.update(dt, {
      indoors:
        !sim.onTerrain &&
        sim.world.ceilingAt(this.eye.x, this.eye.z, 0.1, this.eye.y) <
          this.eye.y + 9,
      weather: sim.env.weather,
      daylight: sim.env.daylight,
      water,
      hum: nearest(
        sim.level.props.filter(
          (prop) =>
            (prop.kind === "generator" || prop.kind === "transformer") &&
            !sim.removed.has(prop.id ?? ""),
        ),
      ),
      alarm:
        sim.alarm.active && this.phase !== "menu"
          ? (nearest(
              sim.level.interactives.filter((entry) => entry.kind === "alarm"),
            ) ?? { x: 0, y: 6, z: 0 })
          : null,
      helicopter: sim.helicopter,
      health: player.alive && this.phase !== "menu" ? player.health : 100,
      tension: this.tension,
    });
  }

  /** The hands have a lens of their own. This is where their muzzle shows in the world. */
  private muzzleInView(at: Vector3) {
    const { camera, handCamera } = this;
    const lens = (fov: number) => Math.tan((fov * Math.PI) / 360);
    const share = lens(camera.fov) / lens(handCamera.fov);
    camera.updateMatrixWorld();
    const point = camera.worldToLocal(at.clone());
    point.x *= share;
    point.y *= share;
    return camera.localToWorld(point);
  }

  private handleEvents(sim: Simulation) {
    const { effects, audio, hands, stage, events } = this;
    if (!effects || !hands || !stage) return;
    const { player } = sim;
    for (const event of sim.events) {
      events.onEvent(event);
      switch (event.type) {
        case "shot": {
          const spec = WEAPONS[event.weapon];
          const quiet = spec.noise < 30;
          if (event.owner === -1) {
            audio.shot(event.weapon, null);
            hands.fired();
            effects.muzzle(
              this.muzzleInView(hands.muzzle),
              event.dir,
              quiet ? 0.2 : 1,
              true,
            );
            const manual =
              event.weapon === "breacher" || event.weapon === "longbow";
            if (manual)
              audio.play(event.weapon === "breacher" ? "pump" : "bolt", {
                gain: 0.45,
                delay: (60 / spec.rate) * 0.35,
              });
            const right = this.probe
              .set(-Math.cos(player.yaw), 0.25, Math.sin(player.yaw))
              .clone();
            this.later.push({
              at: this.clock + (manual ? (60 / spec.rate) * 0.5 : 0),
              run: () => effects.shell(hands.eject.clone(), right, player.y),
            });
            if (Math.random() < 0.6)
              audio.play("casing", {
                gain: 0.1,
                delay: 0.45,
                rate: 0.9 + Math.random() * 0.2,
              });
          } else {
            const figure = this.figures.get(event.owner);
            figure?.kick();
            audio.shot(event.weapon, event.at);
            const from = figure?.group.visible ? figure.muzzle : event.at;
            effects.muzzle(from, event.dir, quiet ? 0.35 : 1, false);
          }
          break;
        }
        case "reload":
          if (event.owner === -1)
            audio.reload(
              event.weapon,
              event.length,
              Boolean(WEAPONS[event.weapon].shells),
              (player.weapons[event.weapon]?.magazine ?? 1) === 0,
            );
          else
            audio.play("mag-in", {
              at: event.at,
              gain: 0.5,
              delay: event.length * 0.5,
              reach: 5,
            });
          break;
        case "shell":
          audio.play("shell-in", { gain: 0.5 });
          break;
        case "dryFire":
          audio.play("dry", { gain: 0.5 });
          break;
        case "draw":
          audio.play("draw", { gain: 0.35 });
          break;
        case "impact":
          effects.impact(event.at, event.normal, event.surface);
          audio.impact(event.surface, event.at);
          break;
        case "blood":
          effects.blood(event.at, event.dir);
          audio.play("flesh", { at: event.at, gain: 0.7, reach: 8 });
          break;
        case "whiz":
          audio.play("whiz", {
            at: event.at,
            gain: 0.6,
            rate: 0.85 + Math.random() * 0.3,
            reach: 4,
          });
          break;
        case "tracer":
          effects.tracer(event.from, event.to);
          break;
        case "step":
          audio.step(
            event.surface,
            event.loud,
            event.owner === -1 ? null : event.at,
          );
          break;
        case "land":
          hands.landed(event.loud);
          audio.step(player.surface, 0.8 + event.loud, null);
          break;
        case "explosion": {
          effects.explosion(event.at, event.size);
          const distance = Math.hypot(
            event.at.x - player.x,
            event.at.y - player.y,
            event.at.z - player.z,
          );
          this.shake = Math.min(
            1.2,
            this.shake + (event.size * 9) / (4 + distance),
          );
          audio.play("explosion", {
            at: event.at,
            gain: 1.5,
            reach: 45 * event.size,
            echo: 0.6,
            rate: 1.1 - event.size * 0.12,
          });
          break;
        }
        case "glass":
          effects.glass(event.at);
          stage.structures.remove(event.owner);
          effects.clearMarks(event.owner);
          audio.play("glass", {
            at: event.at,
            gain: 0.8,
            reach: 12,
            echo: 0.2,
          });
          break;
        case "removed": {
          stage.structures.remove(event.owner);
          const prop = sim.level.props.find(
            (entry) => entry.id === event.owner,
          );
          if (prop)
            this.wrecks.push({
              x: prop.x,
              y: prop.y,
              z: prop.z,
              left: (PROP_SHAPES[prop.kind].health ?? 0) > 1e8 ? 150 : 35,
            });
          else audio.play("mag-out", { gain: 0.6 });
          break;
        }
        case "door":
          audio.play(event.kind === "wood" ? "door" : "door-steel", {
            at: event.at,
            gain: 0.55,
            reach: 7,
          });
          break;
        case "locked":
          audio.play("handle", { at: event.at, gain: 0.6 });
          break;
        case "voice": {
          const text = voiceLine(event.line);
          const calm =
            event.line === "chat" ||
            event.line === "curious" ||
            event.line === "allclear";
          audio.shout(text, event.at, event.soldier, calm);
          const distance = Math.hypot(
            event.at.x - player.x,
            event.at.y - player.y,
            event.at.z - player.z,
          );
          if (distance < (calm ? 16 : 45)) events.onSubtitle("Guard", text);
          break;
        }
        case "radio":
          events.onSubtitle(event.from, event.text);
          audio.speak(event.text);
          break;
        case "hitMarker":
          audio.play("hit", {
            gain: event.kill ? 0.5 : 0.28,
            rate: event.head ? 1.4 : 1,
          });
          break;
        case "hurt":
          this.shake = Math.min(1, this.shake + 0.22 + event.amount * 0.012);
          audio.play("flesh", { gain: 0.6 });
          if (Math.random() < 0.6)
            audio.play("grunt", { gain: 0.4, rate: 0.9 + Math.random() * 0.2 });
          break;
        case "death":
          audio.play("body", {
            at: event.at,
            gain: 0.9,
            reach: 9,
            delay: 0.25,
          });
          break;
        case "melee":
          hands.stabbed();
          audio.play("swish", { gain: 0.5 });
          if (event.hit) audio.play("flesh", { gain: 0.6, delay: 0.09 });
          break;
        case "throw":
          audio.play("bolt", { gain: 0.25 });
          audio.play("swish", { gain: 0.4, delay: 0.25 });
          break;
        case "bounce":
          audio.play("bounce", { at: event.at, gain: 0.6, reach: 8 });
          break;
        case "pickup":
          audio.play("pickup", { gain: 0.6 });
          break;
        case "heal":
          audio.play("heal", { gain: 0.5 });
          break;
        case "beep":
          audio.play("beep-ui", { gain: 0.5 });
          break;
        case "objective":
          audio.play(event.state === "failed" ? "bad" : "good", { gain: 0.7 });
          break;
        case "alarm":
          if (event.on) audio.play("bad", { gain: 0.7 });
          break;
        case "thunder":
          stage.thunder(event.strength);
          audio.play("thunder", {
            gain: event.strength,
            delay: 0.8 + Math.random() * 2,
          });
          break;
        case "splash":
          effects.splash(event.at);
          audio.play("splash", { at: event.at, gain: 0.5, reach: 8 });
          break;
        case "checkpoint":
          if (sim.lastSnapshot) events.onCheckpoint(sim.lastSnapshot);
          break;
        case "finished":
          this.setPhase("finished");
          this.controls.unlock();
          audio.play(event.result.won ? "good" : "bad");
          events.onFinish(event.result);
          break;
        default:
      }
    }
    sim.events.length = 0;
  }

  /** Tells the head-up display what to show. */
  private report(sim: Simulation, dt: number) {
    const { player } = sim;
    const markers: Marker[] = [];
    const next = sim.objectives.find(
      (entry) => entry.state === "open" && entry.shown && !entry.optional,
    );
    for (const objective of sim.objectives) {
      // One goal at a time keeps the view clear. Optional goals only show up close.
      if (
        objective.state !== "open" ||
        !objective.shown ||
        !objective.target ||
        (!objective.optional && objective !== next)
      )
        continue;
      const target =
        typeof objective.target === "string"
          ? sim.interactives.find((entry) => entry.id === objective.target)
          : objective.target;
      if (!target) continue;
      this.probe.set(target.x, target.y + 0.5, target.z);
      const distance = this.probe.distanceTo(this.eye);
      this.probe.project(this.camera);
      const behind = this.probe.z > 1;
      markers.push({
        id: objective.id,
        x: (this.probe.x * 0.5 + 0.5) * this.width,
        y: (0.5 - this.probe.y * 0.5) * this.height,
        distance,
        optional: Boolean(objective.optional),
        behind,
      });
    }
    const threats: Threat[] = [];
    for (const soldier of sim.soldiers) {
      if (
        soldier.mode === "dead" ||
        (soldier.awareness < 0.08 && soldier.mode !== "combat")
      )
        continue;
      const dx = soldier.x - player.x;
      const dz = soldier.z - player.z;
      if (Math.hypot(dx, dz) > 90) continue;
      threats.push({
        angle: player.yaw - Math.atan2(dx, dz),
        level: Math.min(1, soldier.awareness),
        hot: soldier.mode === "combat",
      });
    }
    this.events.onHud({
      sim,
      markers,
      threats,
      dt,
      spread: currentSpread(player),
      aim: player.aim,
      scoped: Boolean(WEAPONS[player.weapon].scope) && player.aim > 0.9,
      fov: this.camera.fov,
      width: this.width,
      height: this.height,
    });
  }

  /** Lowers the resolution when frames take too long, and raises it again later. */
  private watchSpeed(elapsed: number) {
    if (elapsed > 0.4 || this.phase === "loading") return;
    this.frameTime += (elapsed - this.frameTime) * 0.06;
    this.slowFor = this.frameTime > 1 / 47 ? this.slowFor + elapsed : 0;
    this.fastFor = this.frameTime < 1 / 57 ? this.fastFor + elapsed : 0;
    if (this.slowFor > 1 && this.scale > 0.5) {
      this.scale = Math.max(
        0.5,
        this.scale - (this.frameTime > 1 / 32 ? 0.2 : 0.1),
      );
      this.slowFor = 0;
      this.applySize();
    } else if (this.fastFor > 9 && this.scale < 1) {
      this.scale = Math.min(1, this.scale + 0.08);
      this.fastFor = 0;
      this.applySize();
    }
  }

  /** For tests and screenshots. */
  get info() {
    return {
      calls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      scale: this.scale,
    };
  }

  /** Where the player looks, for the map. */
  get heading() {
    const { sim } = this;
    return sim ? viewDirection(sim.player.yaw, 0) : { x: 0, y: 0, z: 1 };
  }

  dispose() {
    this.disposed = true;
    this.ticket += 1;
    cancelAnimationFrame(this.request);
    this.canvas.removeEventListener("webglcontextlost", this.onLost);
    this.canvas.removeEventListener("webglcontextrestored", this.onRestored);
    document.removeEventListener("visibilitychange", this.onHidden);
    this.controls.dispose();
    this.audio.dispose();
    this.clearPlay();
    this.stage?.dispose();
    this.stage = null;
    this.renderer.dispose();
  }
}

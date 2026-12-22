import {
  ACESFilmicToneMapping,
  BoxGeometry,
  Color,
  HalfFloatType,
  Mesh,
  MeshBasicMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  SpotLight,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
  type Texture,
} from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { GameAudio } from "./audio";
import { getCar, getTrack, RIVALS } from "./config";
import type { RaceOutcome } from "./progress";
import { createCarModel, type CarModel } from "./render/car-model";
import { createWeather, ParticlePool, SkidMarks } from "./render/effects";
import { createContactTexture, createGlowTexture } from "./render/textures";
import {
  buildWorld,
  createSky,
  disposeScene,
  type World,
} from "./render/world";
import {
  RaceSimulation,
  type DriverInput,
  type RacerState,
} from "./simulation";
import { buildTrackPath, type TrackPath } from "./track-path";

export type EnginePhase =
  "menu" | "countdown" | "racing" | "paused" | "finished";

export type HudFrame = {
  speedKmh: number;
  speedShare: number;
  gear: string;
  nitro: number;
  nitroActive: boolean;
  position: number;
  racers: number;
  lap: number;
  laps: number;
  time: number;
  lapTime: number;
  wrongWay: boolean;
  drifting: boolean;
  driftScore: number;
  cars: Array<{ x: number; z: number }>;
};

export type EngineCallbacks = {
  onPhase: (phase: EnginePhase) => void;
  /** 3, 2, 1, 0 (go), then null. */
  onCountdown: (value: number | null) => void;
  onLap: (lap: number, lapMs: number) => void;
  onFinish: (outcome: RaceOutcome) => void;
  /** Every rendered frame while racing. The same object is reused. */
  onHud: (frame: HudFrame) => void;
  onContextLost: (lost: boolean) => void;
};

type Quality = {
  pixelRatio: number;
  bloom: boolean;
  shadows: number;
};

/** From lightest to richest. The engine steps down when frames run late. */
const QUALITY_LEVELS: Quality[] = [
  { pixelRatio: 0.7, bloom: false, shadows: 0 },
  { pixelRatio: 1, bloom: false, shadows: 0 },
  { pixelRatio: 1.25, bloom: false, shadows: 1024 },
  { pixelRatio: 1.25, bloom: true, shadows: 1024 },
  { pixelRatio: 1.75, bloom: true, shadows: 2048 },
];
const QUALITY_KEY = "redline-reign-quality";
const COUNTDOWN_SECONDS = 3.6;
const GEAR_SPEEDS = [14, 27, 41, 56, 72];
const CAMERA_VIEWS = [
  { back: 6.4, up: 2.3, look: 1.15 },
  { back: 9.4, up: 3.6, look: 1.1 },
  { back: -0.6, up: 1.18, look: 1.05 },
];

function initialQuality() {
  const highest = QUALITY_LEVELS.length - 1;
  try {
    const saved = window.localStorage.getItem(QUALITY_KEY);
    if (saved !== null && /^\d$/.test(saved))
      return Math.min(highest, Number(saved));
  } catch {
    // Storage is blocked: fall through to a guess.
  }
  const touch = window.matchMedia("(pointer: coarse)").matches;
  if (touch) return 2;
  return (navigator.hardwareConcurrency || 4) >= 8 ? highest : highest - 1;
}

/** Owns the canvas: rendering, camera, effects, sound, and the race loop. */
export class RedlineEngine {
  private readonly input: DriverInput = {
    throttle: 0,
    brake: 0,
    steer: 0,
    handbrake: false,
    nitro: false,
  };
  readonly audio = new GameAudio();

  private readonly renderer: WebGLRenderer;
  private readonly camera = new PerspectiveCamera(62, 1, 0.3, 4000);
  private readonly glow: Texture;
  private readonly contact: Texture;
  private readonly smoke: ParticlePool;
  private readonly sparks: ParticlePool;
  private readonly skids = new SkidMarks(420);
  private readonly headlight = new SpotLight(0xe4efff, 0, 95, 0.52, 0.65, 1.1);
  private readonly smokeColor = new Color();
  private readonly sparkColor = new Color(0xffb347);
  private readonly cameraTarget = new Vector3();
  private readonly cameraGoal = new Vector3();
  private readonly lookGoal = new Vector3();
  private readonly hud: HudFrame = {
    speedKmh: 0,
    speedShare: 0,
    gear: "N",
    nitro: 0,
    nitroActive: false,
    position: 1,
    racers: 1,
    lap: 1,
    laps: 1,
    time: 0,
    lapTime: 0,
    wrongWay: false,
    drifting: false,
    driftScore: 0,
    cars: [],
  };

  private composer: EffectComposer | null = null;
  private world: World | null = null;
  private environmentMap: WebGLRenderTarget | null = null;
  private weather: ReturnType<typeof createWeather> | null = null;
  private path: TrackPath | null = null;
  private simulation: RaceSimulation | null = null;
  private playerModel: CarModel | null = null;
  private rivalModels: CarModel[] = [];
  private travelled: number[] = [];

  private trackId = "";
  private carId = "";
  private phase: EnginePhase = "menu";
  private pausedFrom: EnginePhase = "racing";
  private countdown = 0;
  private lastCount = -1;
  private frame = 0;
  private lastFrameAt = 0;
  private clock = 0;
  private quality: number;
  private slowFrames = 0;
  private sampledFrames = 0;
  private sampledTime = 0;
  private cameraView = 0;
  private shake = 0;
  private lean = 0;
  private squat = 0;
  private scrapeUntil = 0;
  private skidTravel = 0;
  private finishedAt = 0;
  private width = 1;
  private height = 1;
  private contextLost = false;
  private disposed = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly callbacks: EngineCallbacks,
  ) {
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.quality = initialQuality();
    this.glow = createGlowTexture();
    this.contact = createContactTexture();
    this.smoke = new ParticlePool(140, this.glow, false);
    this.sparks = new ParticlePool(90, this.glow, true);
    canvas.addEventListener("webglcontextlost", this.handleContextLost);
    canvas.addEventListener("webglcontextrestored", this.handleContextRestored);
    document.addEventListener("visibilitychange", this.handleVisibility);
    this.frame = requestAnimationFrame(this.tick);
  }

  // --- Setup ---------------------------------------------------------------

  /** Loads a level. Call from the menu; replaces whatever was loaded. */
  load(trackId: string, carId: string) {
    if (this.disposed) return;
    if (trackId !== this.trackId) this.loadTrack(trackId);
    if (carId !== this.carId || !this.playerModel) this.loadPlayerCar(carId);
    this.resetRace();
  }

  private loadTrack(trackId: string) {
    this.unloadTrack();
    const track = getTrack(trackId);
    this.trackId = track.id;
    this.path = buildTrackPath(track);
    this.world = buildWorld(this.path, track, this.glow);
    const { scene } = this.world;
    const environment = track.environment;

    this.renderer.toneMappingExposure = environment.exposure;
    this.environmentMap = this.createReflections();
    scene.environment = this.environmentMap.texture;
    scene.environmentIntensity = environment.night ? 0.75 : 0.6;
    scene.add(
      this.smoke.points,
      this.sparks.points,
      this.skids.mesh,
      this.headlight,
      this.headlight.target,
    );
    this.smokeColor.setHex(environment.night ? 0x6d7280 : 0xc9ccd2);
    this.headlight.intensity = environment.night ? 60 : 0;
    if (environment.weather !== "none")
      this.weather = createWeather(environment.weather, scene);

    this.rivalModels = RIVALS.map((rival) => {
      const model = createCarModel({
        shape: rival.shape,
        color: rival.color,
        detailed: false,
        night: environment.night,
        glow: this.glow,
        contact: this.contact,
      });
      scene.add(model.group);
      return model;
    });
    this.playerModel = null;
    this.applyQuality();
  }

  /** Reflection map: the level's sky plus soft light panels for car paint. */
  private createReflections() {
    const { environment } = getTrack(this.trackId);
    const room = new Scene();
    const sky = createSky(environment);
    sky.scale.setScalar(20);
    room.add(sky);
    const panel = (
      color: number,
      strength: number,
      position: [number, number, number],
      size: [number, number, number],
    ) => {
      const mesh = new Mesh(
        new BoxGeometry(...size),
        new MeshBasicMaterial({
          color: new Color(color).multiplyScalar(strength),
        }),
      );
      mesh.position.set(...position);
      room.add(mesh);
    };
    panel(environment.verge, 0.5, [0, -8, 0], [120, 1, 120]);
    if (environment.night) {
      const [a, b] = environment.accents;
      panel(a, 5, [18, 3, 6], [0.5, 1.6, 34]);
      panel(b, 5, [-18, 3, -6], [0.5, 1.6, 34]);
      panel(0xffffff, 6, [0, 15, 8], [5, 0.4, 5]);
      panel(0xffffff, 6, [0, 15, -10], [5, 0.4, 5]);
    } else {
      panel(0xffffff, 2.4, [0, 24, 0], [16, 0.4, 26]);
    }
    const generator = new PMREMGenerator(this.renderer);
    const target = generator.fromScene(room, 0.02, 0.1, 400);
    generator.dispose();
    disposeScene(room, []);
    return target;
  }

  private loadPlayerCar(carId: string) {
    const scene = this.world?.scene;
    if (!scene) return;
    if (this.playerModel) {
      scene.remove(this.playerModel.group);
      disposeScene(this.playerModel.group, [this.glow, this.contact]);
    }
    const car = getCar(carId);
    this.carId = car.id;
    this.playerModel = createCarModel({
      shape: car.shape,
      color: car.color,
      detailed: true,
      night: getTrack(this.trackId).environment.night,
      glow: this.glow,
      contact: this.contact,
    });
    scene.add(this.playerModel.group);
  }

  private resetRace() {
    if (!this.path) return;
    this.simulation = new RaceSimulation(
      this.path,
      getTrack(this.trackId),
      getCar(this.carId),
    );
    this.travelled = this.simulation.racers.map(() => 0);
    this.smoke.clear();
    this.sparks.clear();
    this.skids.clear();
    this.shake = 0;
    this.lean = 0;
    this.squat = 0;
    this.scrapeUntil = 0;
    this.finishedAt = 0;
    Object.assign(this.input, {
      throttle: 0,
      brake: 0,
      steer: 0,
      handbrake: false,
      nitro: false,
    });
  }

  private unloadTrack() {
    if (this.world) {
      const { scene } = this.world;
      // These outlive the level, so take them out before freeing it.
      scene.remove(
        this.smoke.points,
        this.sparks.points,
        this.skids.mesh,
        this.headlight,
        this.headlight.target,
      );
      this.world.sun.shadow.map?.dispose();
      disposeScene(scene, [this.glow, this.contact]);
    }
    this.environmentMap?.dispose();
    this.disposeComposer();
    this.world = null;
    this.environmentMap = null;
    this.weather = null;
    this.playerModel = null;
    this.rivalModels = [];
    this.simulation = null;
    this.trackId = "";
  }

  // --- Controls ------------------------------------------------------------

  startRace() {
    if (!this.simulation || this.disposed) return;
    this.resetRace();
    this.audio.start();
    this.audio.startMusic();
    this.countdown = COUNTDOWN_SECONDS;
    this.lastCount = -1;
    this.setPhase("countdown");
    this.placeCamera(1, true);
  }

  pause() {
    if (this.phase !== "racing" && this.phase !== "countdown") return;
    this.pausedFrom = this.phase;
    this.audio.silence();
    this.audio.stopMusic();
    this.setPhase("paused");
  }

  resume() {
    if (this.phase !== "paused" || this.contextLost) return;
    this.audio.start();
    this.audio.startMusic();
    this.setPhase(this.pausedFrom);
  }

  showMenu() {
    this.audio.silence();
    this.audio.stopMusic();
    this.callbacks.onCountdown(null);
    this.resetRace();
    this.setPhase("menu");
  }

  setInput(input: DriverInput) {
    Object.assign(this.input, input);
  }

  cycleCamera() {
    this.cameraView = (this.cameraView + 1) % CAMERA_VIEWS.length;
  }

  resetPlayer() {
    if (this.phase !== "racing" || !this.simulation) return;
    this.simulation.resetPlayer();
    this.placeCamera(1, true);
  }

  /** Track outline for the minimap. */
  getOutline() {
    if (!this.path) return [];
    const points: Array<{ x: number; z: number }> = [];
    for (let i = 0; i < this.path.count; i += 6)
      points.push({ x: this.path.x[i], z: this.path.z[i] });
    return points;
  }

  resize(width: number, height: number) {
    this.width = Math.max(1, Math.round(width));
    this.height = Math.max(1, Math.round(height));
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.applySize();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.canvas.removeEventListener("webglcontextlost", this.handleContextLost);
    this.canvas.removeEventListener(
      "webglcontextrestored",
      this.handleContextRestored,
    );
    document.removeEventListener("visibilitychange", this.handleVisibility);
    this.audio.dispose();
    this.unloadTrack();
    for (const object of [
      this.smoke.points,
      this.sparks.points,
      this.skids.mesh,
    ])
      disposeScene(object, []);
    this.glow.dispose();
    this.contact.dispose();
    this.renderer.dispose();
  }

  private setPhase(phase: EnginePhase) {
    this.phase = phase;
    this.lastFrameAt = 0;
    this.callbacks.onPhase(phase);
  }

  private readonly handleVisibility = () => {
    if (document.hidden) {
      this.pause();
      this.audio.suspend();
    }
  };

  private readonly handleContextLost = (event: Event) => {
    event.preventDefault();
    this.contextLost = true;
    this.pause();
    this.callbacks.onContextLost(true);
  };

  private readonly handleContextRestored = () => {
    this.contextLost = false;
    if (this.world) {
      // The reflection map lived only on the GPU, so draw it again.
      this.environmentMap?.dispose();
      this.environmentMap = this.createReflections();
      this.world.scene.environment = this.environmentMap.texture;
      this.stepQualityDown();
    }
    this.callbacks.onContextLost(false);
  };

  // --- Quality -------------------------------------------------------------

  private applyQuality() {
    const quality = QUALITY_LEVELS[this.quality];
    this.renderer.shadowMap.enabled = quality.shadows > 0;
    if (this.world) {
      const { sun } = this.world;
      sun.castShadow = quality.shadows > 0;
      if (quality.shadows && sun.shadow.mapSize.x !== quality.shadows) {
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
        sun.shadow.mapSize.setScalar(quality.shadows);
      }
    }
    this.disposeComposer();
    if (quality.bloom && this.world) {
      const target = new WebGLRenderTarget(1, 1, {
        type: HalfFloatType,
        samples: 4,
      });
      this.composer = new EffectComposer(this.renderer, target);
      this.composer.addPass(new RenderPass(this.world.scene, this.camera));
      const { night } = getTrack(this.trackId).environment;
      this.composer.addPass(
        new UnrealBloomPass(
          new Vector2(1, 1),
          night ? 0.42 : 0.16,
          0.5,
          night ? 0.82 : 0.98,
        ),
      );
      this.composer.addPass(new OutputPass());
    }
    this.applySize();
  }

  private applySize() {
    const ratio = Math.min(
      window.devicePixelRatio || 1,
      QUALITY_LEVELS[this.quality].pixelRatio,
    );
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(this.width, this.height, false);
    this.composer?.setPixelRatio(ratio);
    this.composer?.setSize(this.width, this.height);
    const scale = (this.height * ratio) / (2 * Math.tan(Math.PI / 6));
    this.smoke.setViewportHeight(scale);
    this.sparks.setViewportHeight(scale);
  }

  private disposeComposer() {
    this.composer?.passes.forEach((pass) => pass.dispose());
    this.composer?.dispose();
    this.composer = null;
  }

  private stepQualityDown() {
    if (this.quality === 0) return;
    this.quality -= 1;
    this.applyQuality();
    try {
      window.localStorage.setItem(QUALITY_KEY, String(this.quality));
    } catch {
      // The choice just will not be remembered.
    }
  }

  /** Lowers detail when more than a third of recent frames miss 45 fps. */
  private watchFrameRate(delta: number) {
    // A single long gap is the browser being busy, not slow graphics.
    if (delta > 1) return;
    this.sampledFrames += 1;
    this.sampledTime += delta;
    if (delta > 1 / 45) this.slowFrames += 1;
    if (this.sampledTime < 2) return;
    if (this.slowFrames > this.sampledFrames * 0.34) this.stepQualityDown();
    this.sampledFrames = 0;
    this.sampledTime = 0;
    this.slowFrames = 0;
  }

  // --- Frame loop ----------------------------------------------------------

  private readonly tick = (now: number) => {
    if (this.disposed) return;
    this.frame = requestAnimationFrame(this.tick);
    if (this.contextLost || !this.world || !this.simulation) return;

    const delta = this.lastFrameAt ? (now - this.lastFrameAt) / 1000 : 1 / 60;
    this.lastFrameAt = now;
    if (this.phase === "paused") return;
    if (this.phase === "racing") this.watchFrameRate(delta);
    this.advance(Math.min(delta, 0.1));
    this.draw();
  };

  private advance(dt: number) {
    const simulation = this.simulation;
    if (!simulation || !this.world) return;
    this.clock += dt;

    if (this.phase === "countdown") this.advanceCountdown(dt);
    if (this.phase === "racing" || this.phase === "finished") {
      const input =
        this.phase === "racing" ? this.input : simulation.autopilotInput();
      // Small fixed-size slices keep the physics stable at any frame rate.
      const slices = Math.max(1, Math.ceil(dt / (1 / 90)));
      for (let i = 0; i < slices; i += 1) {
        simulation.step(dt / slices, input);
        this.handleEvents(simulation);
      }
      this.emitTyreEffects(simulation, dt);
      if (this.phase === "racing") this.checkFinish(simulation);
    }

    this.updateModels(simulation, dt);
    this.placeCamera(dt, false);
    this.smoke.update(dt);
    this.sparks.update(dt);
    this.world.update(this.clock);
    this.weather?.(
      this.clock,
      this.camera,
      simulation.player.vx,
      simulation.player.vz,
    );
    if (this.phase !== "menu") this.publishHud(simulation);
    if (this.phase === "racing" || this.phase === "finished") {
      const { player } = simulation;
      const quiet =
        this.phase === "finished" && this.clock > this.finishedAt + 3;
      if (quiet) this.audio.silence();
      else
        this.audio.update({
          speed: player.speed,
          throttle: this.input.throttle,
          skid: player.drifting ? Math.min(1, Math.abs(player.slip) / 12) : 0,
          nitro: player.nitroActive,
          scraping: this.clock < this.scrapeUntil,
        });
    }
  }

  private advanceCountdown(dt: number) {
    this.countdown -= dt;
    const count = Math.max(0, Math.ceil(this.countdown - 0.6));
    if (count !== this.lastCount && count <= 3) {
      this.lastCount = count;
      this.callbacks.onCountdown(count);
      this.audio.beep(count === 0 ? 81 : 69, count === 0 ? 0.5 : 0.18);
      if (count === 0) {
        this.setPhase("racing");
        window.setTimeout(() => {
          if (!this.disposed && this.phase !== "countdown")
            this.callbacks.onCountdown(null);
        }, 900);
      }
    }
  }

  private handleEvents(simulation: RaceSimulation) {
    const { events, player } = simulation;
    if (events.wallHit > 0.6) {
      this.scrapeUntil = this.clock + 0.12;
      this.shake = Math.max(this.shake, Math.min(0.6, events.wallHit * 0.035));
      if (events.wallHit > 4) this.audio.crash(events.wallHit);
      this.emitSparks(
        player,
        events.wallSide,
        Math.min(12, 2 + events.wallHit),
      );
    }
    if (events.carHit > 1.5) {
      this.shake = Math.max(this.shake, Math.min(0.5, events.carHit * 0.04));
      this.audio.crash(events.carHit);
      this.emitSparks(player, 0, 5);
    }
    if (events.lapCompleted && simulation.lapTimes.length)
      this.callbacks.onLap(
        simulation.lapTimes.length,
        Math.round(simulation.lapTimes[simulation.lapTimes.length - 1] * 1000),
      );
  }

  private checkFinish(simulation: RaceSimulation) {
    const { player } = simulation;
    if (player.finishTime === null) return;
    const position = simulation.position;
    this.finishedAt = this.clock;
    this.audio.stopMusic();
    this.audio.fanfare(position <= 3);
    this.setPhase("finished");
    this.callbacks.onFinish({
      trackId: this.trackId,
      position,
      timeMs: Math.round(player.finishTime * 1000),
      bestLapMs: Math.round(Math.min(...simulation.lapTimes) * 1000),
      driftScore: Math.round(simulation.driftScore),
    });
  }

  private emitSparks(player: RacerState, side: number, count: number) {
    const cos = Math.cos(player.heading);
    const sin = Math.sin(player.heading);
    for (let i = 0; i < count; i += 1) {
      const along = (Math.random() - 0.3) * 3.4;
      const speed = player.speed * (0.5 + Math.random() * 0.4);
      this.sparks.emit({
        x: player.x - cos * side + sin * along,
        y: player.y + 0.35 + Math.random() * 0.4,
        z: player.z + sin * side + cos * along,
        vx: sin * speed + cos * side * 3 + (Math.random() - 0.5) * 6,
        vy: 1 + Math.random() * 4,
        vz: cos * speed - sin * side * 3 + (Math.random() - 0.5) * 6,
        life: 0.25 + Math.random() * 0.4,
        size: 0.16,
        growth: 0,
        gravity: 14,
        alpha: 1,
        color: this.sparkColor,
      });
    }
  }

  private emitTyreEffects(simulation: RaceSimulation, dt: number) {
    const { player } = simulation;
    const sliding = player.drifting && Math.abs(player.slip) > 2.5;
    const locked = player.braking && player.speed > 22;
    if (!sliding && !locked) return;
    const cos = Math.cos(player.heading);
    const sin = Math.sin(player.heading);
    const travel = Math.hypot(player.vx, player.vz) * dt;
    this.skidTravel += travel;
    const mark = this.skidTravel > 0.7;
    const direction = Math.atan2(player.vx, player.vz);
    const { wet, weather } = getTrack(this.trackId).environment;
    for (const side of [-0.84, 0.84]) {
      const x = player.x - cos * side - sin * 1.35;
      const z = player.z + sin * side - cos * 1.35;
      if (mark && !wet)
        this.skids.add(
          x,
          player.y,
          z,
          direction,
          player.pitch,
          this.skidTravel + 0.15,
        );
      if (Math.random() < (sliding ? 0.75 : 0.25))
        this.smoke.emit({
          x,
          y: player.y + 0.25,
          z,
          vx: player.vx * 0.12 + (Math.random() - 0.5) * 1.6,
          vy: 0.8 + Math.random() * 0.8,
          vz: player.vz * 0.12 + (Math.random() - 0.5) * 1.6,
          life: 0.7 + Math.random() * 0.6,
          size: 0.9,
          growth: 3.2,
          gravity: 0,
          alpha: weather === "none" ? 0.34 : 0.24,
          color: this.smokeColor,
        });
    }
    if (mark) this.skidTravel = 0;
  }

  private updateModels(simulation: RaceSimulation, dt: number) {
    const { player } = simulation;
    const blend = 1 - Math.exp(-7 * dt);
    this.lean +=
      (player.steer * Math.min(1, Math.abs(player.speed) / 40) * 0.055 -
        this.lean) *
      blend;
    const pitch =
      player.braking && player.speed > 5
        ? 0.028
        : player.nitroActive
          ? -0.03
          : -0.006;
    this.squat += (pitch - this.squat) * blend;

    simulation.racers.forEach((racer, index) => {
      const model =
        index === 0 ? this.playerModel : this.rivalModels[index - 1];
      if (!model) return;
      this.travelled[index] += racer.speed * dt;
      // The road surface is slightly crowned above the centre line.
      model.group.position.set(racer.x, racer.y + 0.03, racer.z);
      model.group.rotation.set(
        -racer.pitch,
        racer.heading,
        racer.roll * -1,
        "YXZ",
      );
      const toCameraX = this.camera.position.x - racer.x;
      const toCameraZ = this.camera.position.z - racer.z;
      const ahead =
        toCameraX * Math.sin(racer.heading) +
        toCameraZ * Math.cos(racer.heading);
      model.update({
        frontVisible: ahead > 5,
        steer: this.phase === "menu" ? 0.5 : racer.steer,
        travelled: this.travelled[index],
        braking: racer.braking,
        nitro: racer.nitroActive,
        lean: index === 0 ? this.lean : racer.steer * 0.04,
        squat: index === 0 ? this.squat : racer.braking ? 0.02 : 0,
        time: this.clock,
      });
      model.group.visible =
        !(index === 0 && this.cameraView === 2 && this.phase === "racing") &&
        !(index > 0 && this.phase === "menu");
    });
  }

  private placeCamera(dt: number, snap: boolean) {
    const simulation = this.simulation;
    const world = this.world;
    if (!simulation || !world) return;
    const { player } = simulation;
    const { camera, cameraGoal, lookGoal, cameraTarget } = this;
    const showcase =
      this.phase === "menu" ||
      (this.phase === "finished" && this.clock > this.finishedAt + 0.8);

    if (showcase) {
      const angle =
        player.heading +
        (this.phase === "menu"
          ? 0.75 + Math.sin(this.clock * 0.14) * 0.9
          : this.clock * 0.35);
      const portrait = camera.aspect < 1;
      const distance = portrait ? 11.5 : 6.6;
      cameraGoal.set(
        player.x + Math.sin(angle) * distance,
        player.y + (this.phase === "menu" ? 1.35 : 2.4),
        player.z + Math.cos(angle) * distance,
      );
      lookGoal.set(player.x, player.y + (portrait ? -1.1 : 0.55), player.z);
      camera.position.copy(cameraGoal);
      cameraTarget.copy(lookGoal);
      camera.fov = 46;
    } else {
      const view = CAMERA_VIEWS[this.cameraView];
      const pace = Math.min(1.2, Math.max(0, player.speed) / 80);
      // Swing towards the direction of travel so drifts stay in view.
      const travel =
        player.speed > 8 ? Math.atan2(player.slip, player.speed) * 0.55 : 0;
      const heading = player.heading - travel;
      const back = view.back > 0 ? view.back + pace * 1.1 : view.back;
      cameraGoal.set(
        player.x - Math.sin(heading) * back,
        player.y + view.up + Math.sin(player.pitch) * -back * 0.8,
        player.z - Math.cos(heading) * back,
      );
      lookGoal.set(
        player.x + Math.sin(heading) * 9,
        player.y + view.look + Math.sin(player.pitch) * 7,
        player.z + Math.cos(heading) * 9,
      );
      if (snap || view.back < 0) {
        camera.position.copy(cameraGoal);
        cameraTarget.copy(lookGoal);
      } else {
        // Follow speed first, then ease the remaining offset.
        camera.position.x += player.vx * dt;
        camera.position.z += player.vz * dt;
        cameraTarget.x += player.vx * dt;
        cameraTarget.z += player.vz * dt;
        camera.position.lerp(cameraGoal, 1 - Math.exp(-7.5 * dt));
        cameraTarget.lerp(lookGoal, 1 - Math.exp(-11 * dt));
      }
      const wanted = 60 + pace * 14 + (player.nitroActive ? 9 : 0);
      camera.fov += (wanted - camera.fov) * (snap ? 1 : 1 - Math.exp(-4 * dt));

      this.shake *= Math.exp(-6 * dt);
      const rumble =
        this.shake + (player.nitroActive ? 0.03 : 0) + pace ** 4 * 0.008;
      camera.position.x += (Math.random() - 0.5) * rumble;
      camera.position.y += (Math.random() - 0.5) * rumble;
    }
    camera.updateProjectionMatrix();
    camera.lookAt(cameraTarget);

    world.sky.position.copy(camera.position);
    const [sx, sy, sz] = getTrack(this.trackId).environment.sunDirection;
    const reach = 120 / Math.hypot(sx, sy, sz);
    // Centre the shadow a little ahead, where the driver is looking.
    const aheadX = player.x + Math.sin(player.heading) * (showcase ? 0 : 14);
    const aheadZ = player.z + Math.cos(player.heading) * (showcase ? 0 : 14);
    world.sun.target.position.set(aheadX, player.y, aheadZ);
    world.sun.position.set(
      aheadX + sx * reach,
      player.y + sy * reach,
      aheadZ + sz * reach,
    );
    if (this.headlight.intensity > 0) {
      this.headlight.position.set(
        player.x + Math.sin(player.heading) * 1.6,
        player.y + 1.1,
        player.z + Math.cos(player.heading) * 1.6,
      );
      this.headlight.target.position.set(
        player.x + Math.sin(player.heading) * 26,
        player.y - 0.4,
        player.z + Math.cos(player.heading) * 26,
      );
    }
  }

  private publishHud(simulation: RaceSimulation) {
    const { player } = simulation;
    const { hud } = this;
    const pace = Math.abs(player.speed);
    hud.speedKmh = Math.round(pace * 3.6);
    hud.speedShare = Math.min(1, pace / 105);
    let gear = 1;
    while (gear < 6 && pace > GEAR_SPEEDS[gear - 1]) gear += 1;
    hud.gear = player.speed < -0.5 ? "R" : pace < 0.5 ? "N" : String(gear);
    hud.nitro = player.nitro;
    hud.nitroActive = player.nitroActive;
    hud.position = simulation.position;
    hud.racers = simulation.racers.length;
    hud.lap = simulation.lap;
    hud.laps = simulation.track.laps;
    hud.time = player.finishTime ?? simulation.time;
    hud.lapTime = simulation.lapTime;
    hud.wrongWay = simulation.wrongWay;
    hud.drifting = player.drifting && Math.abs(player.slip) > 3;
    hud.driftScore = Math.round(simulation.driftScore);
    hud.cars = simulation.racers;
    this.callbacks.onHud(hud);
  }

  private draw() {
    if (!this.world) return;
    if (this.composer) this.composer.render();
    else this.renderer.render(this.world.scene, this.camera);
  }
}

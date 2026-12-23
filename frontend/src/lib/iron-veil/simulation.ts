import { alertSoldier, angleTo, setMode, updateSoldier, eyeHeight } from "./ai";
import { seeded } from "./builder";
import type { LevelData, Solid, Vec3 } from "./level";
import { NavGrid, type NavPoint } from "./nav";
import {
  createPlayer,
  eyeOf,
  findLadder,
  mountLadder,
  hasRounds,
  selectWeapon,
  updatePlayer,
  updateWeapon,
  viewDirection,
} from "./player";
import { PROP_SHAPES } from "./prop-shapes";
import type {
  Bullet,
  CameraState,
  Companion,
  DoorState,
  DroppedWeapon,
  Environment,
  Grenade,
  Helicopter,
  InteractiveState,
  MissionDefinition,
  MissionResult,
  MissionStats,
  ObjectiveState,
  PlacedCharge,
  Player,
  PlayerInput,
  SearchlightState,
  SimEvent,
  Soldier,
  VoiceLine,
} from "./state";
import {
  DIFFICULTIES,
  ROLES,
  WEAPONS,
  type Difficulty,
  type DifficultyId,
  type WeaponId,
} from "./weapons";
import { CollisionWorld, type SurfaceKind } from "./world";

/** Rounds fired by soldiers do less, so that the player survives a mistake. */
const ENEMY_DAMAGE = 0.38;
const USE_REACH = 2.1;
/** Seconds until the gun of a fallen soldier lies on the ground. */
export const GUN_FALL = 0.45;

export type UseTarget =
  | {
      kind: "interactive";
      label: string;
      hold: number;
      entry: InteractiveState;
    }
  | { kind: "door"; label: string; hold: number; door: DoorState }
  | { kind: "ladder"; label: string; hold: number; index: number }
  | { kind: "weapon"; label: string; hold: number; drop: DroppedWeapon }
  | { kind: "body"; label: string; hold: number; soldier: Soldier };

export type Snapshot = {
  missionId: string;
  difficulty: DifficultyId;
  checkpoint: string;
  player: Player;
  soldiers: Soldier[];
  interactives: Array<[id: string, used: boolean, enabled: boolean]>;
  doors: Array<[id: string, open: boolean, sealed: boolean]>;
  removed: string[];
  objectives: ObjectiveState[];
  flags: Record<string, number>;
  stats: MissionStats;
  camerasOff: boolean;
  deadCameras: string[];
  dropped: DroppedWeapon[];
  companion: Companion | null;
  alarmCount: number;
  spawnedBackup: number;
};

/** The whole game without drawing or sound, so it also runs in tests. */
export class Simulation {
  readonly level: LevelData;
  readonly world: CollisionWorld;
  readonly nav: NavGrid;
  readonly env: Environment;
  readonly difficulty: Difficulty;
  /** Time of the last shot of each soldier. */
  readonly shotAt = new Map<number, number>();
  readonly random: () => number;
  player: Player;
  soldiers: Soldier[] = [];
  doors: DoorState[];
  cameras: CameraState[];
  searchlights: SearchlightState[];
  interactives: InteractiveState[];
  bullets: Bullet[] = [];
  grenades: Grenade[] = [];
  charges: PlacedCharge[] = [];
  dropped: DroppedWeapon[] = [];
  helicopter: Helicopter | null = null;
  companion: Companion | null = null;
  objectives: ObjectiveState[];
  flags: Record<string, number> = {};
  events: SimEvent[] = [];
  removed = new Set<string>();
  time = 0;
  alarm = {
    active: false,
    time: 0,
    count: 0,
    backupIn: -1,
    spawned: 0,
    at: null as NavPoint | null,
  };
  camerasOff = false;
  onTerrain = true;
  /** Below 1 when bushes and long grass hide the player. */
  concealment = 1;
  use: UseTarget | null = null;
  useProgress = 0;
  finished: MissionResult | null = null;
  stats: MissionStats = {
    time: 0,
    shots: 0,
    hits: 0,
    headshots: 0,
    kills: 0,
    knifeKills: 0,
    alarms: 0,
    spotted: 0,
    damageTaken: 0,
  };
  lastSnapshot: Snapshot | null = null;
  private pathTickets = 0;
  private useHeld = false;
  private lightIn = 0;
  private nextSoldier = 1;
  private readonly timers: Array<{ at: number; run: () => void }> = [];
  private readonly owners = new Map<string, Solid[]>();
  private readonly health = new Map<string, number>();
  private thunderIn = 9;

  constructor(
    readonly mission: MissionDefinition,
    difficulty: DifficultyId,
    options: { extraWeapons?: WeaponId[]; seed?: number } = {},
  ) {
    this.difficulty = DIFFICULTIES[difficulty];
    this.random = seeded(options.seed ?? Math.floor(Math.random() * 1e9));
    this.level = mission.build();
    this.env = mission.env;
    for (const solid of this.level.solids) {
      if (!solid.owner) continue;
      const list = this.owners.get(solid.owner);
      if (list) list.push(solid);
      else this.owners.set(solid.owner, [solid]);
    }
    this.world = new CollisionWorld(this.level);
    const reach = this.level.terrain.half;
    this.nav = new NavGrid(
      this.world,
      { x0: -reach, z0: -reach, x1: reach, z1: reach },
      (x, z) => {
        const { water } = this.level.terrain;
        return Boolean(
          water?.inside(x, z) &&
          this.world.terrain.heightAt(x, z) < water.level - 0.6,
        );
      },
    );
    for (const prop of this.level.props) {
      const { health } = PROP_SHAPES[prop.kind];
      if (prop.id && health) this.health.set(prop.id, health);
    }
    const { start } = this.level;
    this.player = createPlayer(
      start,
      this.world.supportAt(start.x, start.z, 0.2, 500).y,
    );
    this.equip(options.extraWeapons ?? []);
    this.player.armor = mission.armor;
    this.player.medkits = this.difficulty.medkits;
    this.doors = this.level.doors.map((door) => ({
      ...door,
      open: false,
      swing: 0,
      direction: 1,
      closeIn: 0,
    }));
    this.cameras = this.level.cameras.map((camera, index) => ({
      ...camera,
      angle: camera.yaw,
      time: index * 1.7,
      alive: true,
      charge: 0,
      seesPlayer: false,
    }));
    this.searchlights = this.level.searchlights.map((lamp, index) => ({
      ...lamp,
      angle: lamp.yaw,
      time: index * 2.3,
      alive: true,
      tracking: false,
      target: { x: lamp.x, y: 0, z: lamp.z },
    }));
    this.interactives = this.level.interactives.map((entry) => ({
      ...entry,
      used: false,
      enabled: !entry.locked,
    }));
    this.objectives = mission.objectives.map((entry) => ({
      ...entry,
      state: "open",
      shown: !entry.hidden,
    }));
    const rank = { easy: 0, normal: 1, hard: 2 }[difficulty];
    for (const spawn of this.level.soldiers)
      if ((spawn.minDifficulty ?? 0) <= rank) this.addSoldier(spawn);
    mission.start?.(this);
    this.checkpoint("Insertion", true);
  }

  private equip(extra: WeaponId[]) {
    const give = (id: WeaponId, rounds: number) => {
      const spec = WEAPONS[id];
      const magazine = Math.min(spec.magazine, rounds);
      this.player.weapons[id] = {
        magazine,
        reserve: Math.min(
          spec.reserve,
          Math.round(
            (rounds - magazine) * (0.5 + this.difficulty.supplies * 0.5),
          ),
        ),
        mode: spec.modes[0],
      };
    };
    for (const { weapon, rounds } of this.mission.loadout) give(weapon, rounds);
    for (const id of extra)
      if (!this.player.weapons[id]) give(id, WEAPONS[id].magazine * 3);
    const first = this.mission.loadout.find(
      (entry) =>
        WEAPONS[entry.weapon].slot === 3 || WEAPONS[entry.weapon].slot === 2,
    );
    if (first) this.player.weapon = first.weapon;
  }

  // --- helpers that mission scripts use -------------------------------------

  emit(event: SimEvent) {
    this.events.push(event);
  }

  later(seconds: number, run: () => void) {
    this.timers.push({ at: this.time + seconds, run });
  }

  message(text: string, tone: "info" | "good" | "bad" = "info") {
    this.emit({ type: "message", text, tone });
  }

  radio(text: string, from = "Anchor") {
    this.emit({ type: "radio", text, from });
  }

  objective(id: string) {
    const found = this.objectives.find((entry) => entry.id === id);
    if (!found) throw new Error(`No objective named ${id}`);
    return found;
  }

  isDone(id: string) {
    return this.objective(id).state === "done";
  }

  complete(id: string) {
    const objective = this.objective(id);
    if (objective.state !== "open") return;
    objective.state = "done";
    objective.shown = true;
    this.emit({ type: "objective", id, state: "done" });
  }

  failObjective(id: string) {
    const objective = this.objective(id);
    if (objective.state !== "open") return;
    objective.state = "failed";
    this.emit({ type: "objective", id, state: "failed" });
  }

  reveal(id: string) {
    const objective = this.objective(id);
    if (objective.shown) return;
    objective.shown = true;
    this.emit({ type: "objective", id, state: "new" });
  }

  enable(id: string, enabled = true) {
    const entry = this.interactives.find((item) => item.id === id);
    if (entry) entry.enabled = enabled;
  }

  inZone(id: string, who: Vec3 = this.player) {
    const zone = this.level.zones.find((entry) => entry.id === id);
    return Boolean(
      zone &&
      who.x > zone.x0 &&
      who.x < zone.x1 &&
      who.z > zone.z0 &&
      who.z < zone.z1 &&
      who.y > (zone.y0 ?? -Infinity) &&
      who.y < (zone.y1 ?? Infinity),
    );
  }

  finish(won: boolean, reason: string) {
    if (this.finished) return;
    if (won)
      for (const objective of this.objectives)
        if (objective.optional && objective.state === "open")
          objective.state = "failed";
    this.stats.time = this.time;
    this.finished = {
      won,
      reason,
      stats: { ...this.stats },
      objectives: this.objectives.map((entry) => ({
        id: entry.id,
        text: entry.text,
        optional: Boolean(entry.optional),
        done: entry.state === "done",
      })),
    };
    this.emit({ type: "finished", result: this.finished });
  }

  callHelicopter(x: number, z: number) {
    const y = this.world.supportAt(x, z, 0.5, 500).y;
    const angle = 0.7;
    this.helicopter = {
      x: x + Math.sin(angle) * 260,
      y: y + 70,
      z: z + Math.cos(angle) * 260,
      yaw: angle + Math.PI,
      state: "inbound",
      time: 0,
      landing: { x, y, z },
    };
  }

  addSoldier(spawn: import("./level").SoldierSpawn) {
    const role = ROLES[spawn.role];
    const y =
      spawn.y ??
      this.world.supportAt(
        spawn.x,
        spawn.z,
        0.2,
        this.world.terrain.heightAt(spawn.x, spawn.z) + 0.6,
      ).y;
    const weapon = (spawn.weapon as WeaponId | undefined) ?? role.weapon;
    const soldier: Soldier = {
      id: this.nextSoldier,
      role: spawn.role,
      spawn: { ...spawn, y },
      tag: spawn.tag,
      x: spawn.x,
      y,
      z: spawn.z,
      yaw: spawn.yaw,
      pitch: 0,
      speed: 0,
      moveYaw: spawn.yaw,
      crouch: 0,
      wantCrouch: false,
      health: role.health * this.difficulty.soldierHealth,
      weapon,
      ammo: WEAPONS[weapon].magazine,
      reload: 0,
      mode: "post",
      modeTime: this.random() * 5,
      tactic: "hold",
      tacticTime: 0,
      awareness: 0,
      seesPlayer: false,
      seenFor: 0,
      unseenFor: 0,
      nextLook: this.random() * 0.12,
      lastKnown: null,
      path: [],
      pathAt: 0,
      goal: null,
      running: false,
      stuck: 0,
      repath: this.random() * 0.4,
      patrolAt: 0,
      wait: 0,
      scan: this.random() * 9,
      burst: 0,
      shotIn: 0,
      react: 0,
      flinch: 0,
      hitYaw: 0,
      shoutIn: 0,
      grenadeIn: 8,
      throwing: 0,
      alarmId: null,
      searchPoints: [],
      deadFor: 0,
      deathStyle: 0,
      found: false,
      carries: spawn.carries,
      looted: false,
      wary: false,
    };
    this.nextSoldier += 1;
    this.soldiers.push(soldier);
    return soldier;
  }

  checkpoint(name: string, quiet = false) {
    const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
    this.stats.time = this.time;
    this.lastSnapshot = copy({
      missionId: this.mission.id,
      difficulty: this.difficulty.id,
      checkpoint: name,
      player: { ...this.player, vault: null, ladder: null },
      soldiers: this.soldiers.map((soldier) => ({
        ...soldier,
        path: [],
        goal: null,
        searchPoints: [],
      })),
      interactives: this.interactives.map(
        (entry): [string, boolean, boolean] => [
          entry.id,
          entry.used,
          entry.enabled,
        ],
      ),
      doors: this.doors.map((door): [string, boolean, boolean] => [
        door.id,
        door.open,
        Boolean(door.sealed),
      ]),
      removed: [...this.removed],
      objectives: this.objectives,
      flags: this.flags,
      stats: this.stats,
      camerasOff: this.camerasOff,
      deadCameras: this.cameras
        .filter((camera) => !camera.alive)
        .map((camera) => camera.id),
      dropped: this.dropped,
      companion: this.companion,
      alarmCount: this.alarm.count,
      spawnedBackup: this.alarm.spawned,
    } satisfies Snapshot);
    if (!quiet) this.emit({ type: "checkpoint", name });
  }

  restore(snapshot: Snapshot) {
    const saved = JSON.parse(JSON.stringify(snapshot)) as Snapshot;
    this.player = saved.player;
    this.player.alive = true;
    this.player.health = Math.max(55, this.player.health);
    this.player.lastHurt = -99;
    // Soldiers go back to their posts, so a retry never starts in the middle of a fight.
    this.soldiers = saved.soldiers.map((soldier) =>
      soldier.mode === "dead"
        ? { ...soldier, deadFor: 60 }
        : {
            ...soldier,
            mode: "post",
            awareness: 0,
            seesPlayer: false,
            lastKnown: null,
            crouch: 0,
            wantCrouch: false,
            throwing: 0,
            repath: 0,
          },
    );
    this.nextSoldier =
      Math.max(0, ...this.soldiers.map((soldier) => soldier.id)) + 1;
    for (const [id, used, enabled] of saved.interactives) {
      const entry = this.interactives.find((item) => item.id === id);
      if (entry) Object.assign(entry, { used, enabled });
    }
    for (const [id, open, sealed] of saved.doors) {
      const door = this.doors.find((item) => item.id === id);
      if (door) {
        door.sealed = sealed;
        this.setDoor(door, open, 1, true);
        door.swing = open ? 1 : 0;
      }
    }
    for (const owner of saved.removed) this.remove(owner, true);
    this.objectives = saved.objectives;
    this.flags = saved.flags;
    this.stats = saved.stats;
    this.camerasOff = saved.camerasOff;
    for (const camera of this.cameras)
      camera.alive = !saved.deadCameras.includes(camera.id);
    this.dropped = saved.dropped;
    this.companion = saved.companion;
    this.alarm = {
      active: false,
      time: 0,
      count: saved.alarmCount,
      backupIn: -1,
      spawned: saved.spawnedBackup,
      at: null,
    };
    this.bullets = [];
    this.grenades = [];
    this.charges = [];
    this.helicopter = null;
    this.timers.length = 0;
    this.finished = null;
    this.time = saved.stats.time;
    this.events = [];
    this.lastSnapshot = snapshot;
  }

  // --- frame ----------------------------------------------------------------

  update(input: PlayerInput, dt: number) {
    if (this.finished?.won) return;
    this.time += dt;
    this.pathTickets = 2;
    for (let i = this.timers.length - 1; i >= 0; i -= 1)
      if (this.timers[i].at <= this.time) {
        const [timer] = this.timers.splice(i, 1);
        timer.run();
      }
    if (this.player.alive) {
      this.updateHealth(input, dt);
      updatePlayer(this, input, dt);
      updateWeapon(this, input, dt);
      this.updateUse(input, dt);
      this.collect();
      this.updateCover(dt);
    }
    for (const soldier of this.soldiers) updateSoldier(this, soldier, dt);
    this.updateDoors(dt);
    this.updateDevices(dt);
    this.updateBullets(dt);
    this.updateGrenades(dt);
    this.updateAlarm(dt);
    this.updateHelicopter(dt);
    this.updateCompanion(dt);
    if (this.env.weather === "storm") {
      this.thunderIn -= dt;
      if (this.thunderIn <= 0) {
        this.thunderIn = 9 + this.random() * 16;
        this.emit({ type: "thunder", strength: 0.5 + this.random() * 0.5 });
      }
    }
    if (!this.finished) this.mission.tick?.(this, dt);
  }

  takePathTicket() {
    if (this.pathTickets <= 0) return false;
    this.pathTickets -= 1;
    return true;
  }

  groundSurface(x: number, z: number): SurfaceKind {
    let surface: SurfaceKind = "ground";
    for (const stroke of this.level.paint) {
      if (stroke.kind === "rect") {
        if (x > stroke.x0 && x < stroke.x1 && z > stroke.z0 && z < stroke.z1)
          surface = stroke.layer === "soil" ? "ground" : stroke.layer;
        continue;
      }
      for (let k = 0; k < stroke.points.length - 1; k += 1) {
        const [ax, az] = stroke.points[k];
        const [bx, bz] = stroke.points[k + 1];
        const length = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
        const t = Math.min(
          1,
          Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / length),
        );
        if (
          Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t) <
          stroke.width / 2
        )
          surface = stroke.layer === "soil" ? "ground" : stroke.layer;
      }
    }
    return surface;
  }

  /** How bright and how hidden the player is. Checked a few times a second. */
  private updateCover(dt: number) {
    this.lightIn -= dt;
    if (this.lightIn > 0) return;
    this.lightIn = 0.2;
    const { player } = this;
    const y = player.y + player.height * 0.7;
    const roofed = this.world.ceilingAt(player.x, player.z, 0.1, y) < y + 8;
    let light = this.env.daylight * (roofed ? 0.55 : 1);
    for (const lamp of this.level.lights) {
      if (this.powerOff && !lamp.flame) continue;
      const distance = Math.hypot(
        lamp.x - player.x,
        lamp.y - y,
        lamp.z - player.z,
      );
      if (distance > lamp.range || light >= 1) continue;
      if (
        !this.world.clear(lamp.x, lamp.y - 0.1, lamp.z, player.x, y, player.z)
      )
        continue;
      light += (lamp.power / (4 + distance * distance)) * 0.9;
    }
    for (const beam of this.searchlights)
      if (
        beam.alive &&
        !this.powerOff &&
        Math.hypot(beam.target.x - player.x, beam.target.z - player.z) < 3.4
      )
        light = 1;
    player.light = Math.min(1, light);
    const wild =
      this.onTerrain &&
      !roofed &&
      this.groundSurface(player.x, player.z) === "ground";
    this.concealment = wild
      ? { stand: 0.9, crouch: 0.62, prone: 0.4 }[player.stance]
      : 1;
  }

  private updateHealth(input: PlayerInput, dt: number) {
    const { player } = this;
    if (
      input.heal &&
      player.medkits > 0 &&
      player.health < 100 &&
      player.ladder === null
    ) {
      player.healTime += dt;
      if (player.healTime >= 2.4) {
        player.healTime = 0;
        player.medkits -= 1;
        player.health = Math.min(100, player.health + 60);
        this.emit({ type: "heal" });
      }
    } else player.healTime = 0;
    if (
      player.health < this.difficulty.recoverTo &&
      this.time - player.lastHurt > 6
    )
      player.health = Math.min(
        this.difficulty.recoverTo,
        player.health + dt * this.difficulty.recovery,
      );
  }

  /** Keeps the number of soldiers who shoot at the same time within the difficulty. */
  mayShoot(soldier: Soldier) {
    let busy = 0;
    for (const other of this.soldiers)
      if (
        other !== soldier &&
        other.mode === "combat" &&
        this.time - (this.shotAt.get(other.id) ?? -9) < 1
      )
        busy += 1;
    return busy < this.difficulty.attackers;
  }

  hurtPlayer(amount: number, fromYaw: number, ignoreArmor = false) {
    const { player } = this;
    if (!player.alive || this.finished) return;
    let damage = amount * this.difficulty.damage;
    if (!ignoreArmor && player.armor > 0) {
      const stopped = Math.min(player.armor, damage * 0.6);
      player.armor -= stopped;
      damage -= stopped;
    }
    player.health -= damage;
    player.healTime = 0;
    player.lastHurt = this.time;
    this.stats.damageTaken += damage;
    this.emit({ type: "hurt", amount: damage, yaw: fromYaw });
    if (player.health > 0) return;
    player.health = 0;
    player.alive = false;
    this.emit({ type: "death", at: { x: player.x, y: player.y, z: player.z } });
    this.later(2.6, () => this.finish(false, "You were killed in action."));
  }

  // --- sound and voices -------------------------------------------------------

  /** Lets soldiers hear something. Walls soak up part of the reach. */
  noise(x: number, y: number, z: number, reach: number, owner: number) {
    if (owner !== -1 || reach <= 0) return;
    const damp = { clear: 1, mist: 1, rain: 0.7, storm: 0.5, snow: 0.9 }[
      this.env.weather
    ];
    const radius = reach * damp;
    const danger = reach > 60;
    for (const soldier of this.soldiers) {
      if (soldier.mode === "dead") continue;
      const distance = Math.hypot(
        soldier.x - x,
        soldier.z - z,
        (soldier.y - y) * 1.6,
      );
      if (distance > radius) continue;
      const open = this.world.clear(
        x,
        y + 1.2,
        z,
        soldier.x,
        soldier.y + 1.5,
        soldier.z,
      );
      if (!open && distance > radius * 0.6) continue;
      // A far-off sound only gives a rough direction.
      const blur = distance * 0.16;
      alertSoldier(
        this,
        soldier,
        {
          x: x + (this.random() - 0.5) * blur,
          y,
          z: z + (this.random() - 0.5) * blur,
        },
        danger ? "danger" : "noise",
      );
    }
  }

  say(soldier: Soldier, line: VoiceLine) {
    this.emit({
      type: "voice",
      at: { x: soldier.x, y: soldier.y + 1.6, z: soldier.z },
      line,
      soldier: soldier.id,
    });
  }

  spotted(soldier: Soldier) {
    void soldier;
    this.stats.spotted += 1;
  }

  // --- alarm and backup -------------------------------------------------------

  raiseAlarm(at: NavPoint) {
    if (this.alarm.active) {
      this.alarm.time = 0;
      return;
    }
    this.alarm.active = true;
    this.alarm.time = 0;
    this.alarm.count += 1;
    this.alarm.at = { ...at };
    this.alarm.backupIn = this.alarm.spawned < this.difficulty.backup ? 11 : -1;
    this.stats.alarms += 1;
    this.emit({ type: "alarm", on: true });
    for (const soldier of this.soldiers) {
      soldier.wary = true;
      if (Math.hypot(soldier.x - at.x, soldier.z - at.z) < 90)
        alertSoldier(this, soldier, at, "danger");
    }
  }

  silenceAlarm() {
    if (!this.alarm.active) return;
    this.alarm.active = false;
    this.alarm.backupIn = -1;
    this.emit({ type: "alarm", on: false });
  }

  private updateAlarm(dt: number) {
    const { alarm } = this;
    if (!alarm.active) return;
    alarm.time += dt;
    if (this.soldiers.some((soldier) => soldier.mode === "combat"))
      alarm.time = Math.min(alarm.time, 30);
    if (alarm.time > 65) {
      this.silenceAlarm();
      return;
    }
    if (alarm.backupIn < 0) return;
    alarm.backupIn -= dt;
    if (alarm.backupIn > 0) return;
    const spots = this.level.reinforcements
      .filter(
        (spot) =>
          Math.hypot(spot.x - this.player.x, spot.z - this.player.z) > 26,
      )
      .sort(
        (a, b) =>
          Math.hypot(a.x - this.player.x, a.z - this.player.z) -
          Math.hypot(b.x - this.player.x, b.z - this.player.z),
      );
    const spot = spots[0];
    if (!spot) return;
    const count = Math.min(this.difficulty.backup - alarm.spawned, 4);
    for (let k = 0; k < count; k += 1) {
      const soldier = this.addSoldier({
        role:
          k === 0
            ? "leader"
            : this.mission.number > 4 && k === 1
              ? "commando"
              : "soldier",
        x: spot.x + (k % 2) * 1.6,
        z: spot.z + Math.floor(k / 2) * 1.6,
        yaw: 0,
        tag: "backup",
      });
      soldier.awareness = 0.6;
      soldier.wary = true;
      soldier.lastKnown = { ...(alarm.at ?? this.player), time: this.time };
      setMode(soldier, "search");
    }
    alarm.spawned += count;
    alarm.backupIn = -1;
    this.message("Enemy backup has arrived", "bad");
  }

  // --- doors and interaction --------------------------------------------------

  setDoor(door: DoorState, open: boolean, direction: 1 | -1, quiet = false) {
    if (door.open === open) return;
    door.open = open;
    door.closeIn = 0;
    if (open) door.direction = direction;
    for (const solid of this.owners.get(door.id) ?? []) solid.off = open;
    if (quiet) return;
    this.emit({
      type: "door",
      at: { x: door.x, y: door.y + 1, z: door.z },
      kind: door.kind,
      open,
    });
  }

  openDoor(id: string) {
    const door = this.doors.find((entry) => entry.id === `door-${id}`);
    if (!door) throw new Error(`No door named ${id}`);
    door.sealed = false;
    this.setDoor(door, true, 1);
  }

  private doorCentre(door: DoorState) {
    const half = (door.sign * door.width) / 2;
    return {
      x: door.axis === "x" ? door.x + half : door.x,
      y: door.y + 1.1,
      z: door.axis === "z" ? door.z + half : door.z,
    };
  }

  private swingAwayFrom(
    door: DoorState,
    who: { x: number; z: number },
  ): 1 | -1 {
    const side = door.axis === "x" ? who.z - door.z : who.x - door.x;
    return side > 0 ? 1 : -1;
  }

  openDoorsFor(soldier: Vec3, dx: number, dz: number) {
    for (const door of this.doors) {
      if (door.open || door.sealed || Math.abs(door.y - soldier.y) > 1.5)
        continue;
      const centre = this.doorCentre(door);
      const ox = centre.x - soldier.x;
      const oz = centre.z - soldier.z;
      if (Math.hypot(ox, oz) > 1.1 + door.width / 2 || ox * dx + oz * dz < 0)
        continue;
      this.setDoor(door, true, this.swingAwayFrom(door, soldier));
      door.closeIn = 3.2;
    }
  }

  private updateDoors(dt: number) {
    for (const door of this.doors) {
      const target = door.open ? 1 : 0;
      const speed =
        door.kind === "gate" || door.kind === "blast"
          ? 0.5
          : door.kind === "barrier"
            ? 0.9
            : 3.2;
      door.swing += Math.max(
        -dt * speed,
        Math.min(dt * speed, target - door.swing),
      );
      if (!door.open || door.closeIn <= 0) continue;
      door.closeIn -= dt;
      if (door.closeIn > 0) continue;
      const centre = this.doorCentre(door);
      const near = (who: Vec3) =>
        Math.hypot(who.x - centre.x, who.z - centre.z) <
          door.width * 0.6 + 0.5 && Math.abs(who.y + 1.1 - centre.y) < 2;
      if (
        near(this.player) ||
        (this.companion && near(this.companion)) ||
        this.soldiers.some((soldier) => near(soldier))
      )
        door.closeIn = 0.8;
      else this.setDoor(door, false, 1);
    }
  }

  /** The spot on a shut door that the player looks at. */
  private doorInView(door: DoorState, eye: Vec3, view: Vec3): Vec3 | null {
    const flat = Math.hypot(view.x, view.z);
    if (flat < 0.2) return null;
    const [across, step] =
      door.axis === "x"
        ? [door.z - eye.z, view.z / flat]
        : [door.x - eye.x, view.x / flat];
    const distance = across / step;
    if (!(distance > 0 && distance < 4)) return null;
    const side =
      door.axis === "x"
        ? eye.x + (view.x / flat) * distance - door.x
        : eye.z + (view.z / flat) * distance - door.z;
    if (side * door.sign < -0.3 || side * door.sign > door.width + 0.3)
      return null;
    const y = eye.y + (view.y / flat) * distance;
    if (y < door.y - 0.2 || y > door.y + door.height + 0.4) return null;
    return {
      x: eye.x + (view.x / flat) * distance,
      y,
      z: eye.z + (view.z / flat) * distance,
    };
  }

  /** Walls stop hands. The last bit is free, because things sit inside their prop. */
  private inReach(eye: Vec3, at: Vec3) {
    const distance = Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z);
    if (distance > 5) return false;
    const share = Math.max(0, 1 - 0.55 / Math.max(0.56, distance));
    return this.world.clear(
      eye.x,
      eye.y,
      eye.z,
      eye.x + (at.x - eye.x) * share,
      eye.y + (at.y - eye.y) * share,
      eye.z + (at.z - eye.z) * share,
      "block",
    );
  }

  private findUse(): UseTarget | null {
    const { player } = this;
    if (player.ladder !== null) return null;
    const eye = eyeOf(player);
    const view = viewDirection(player.yaw, player.pitch);
    let best: UseTarget | null = null;
    let bestScore = 0.74;
    const consider = (
      at: Vec3,
      reach: number,
      make: () => UseTarget,
      wide = 0,
    ) => {
      const dx = at.x - eye.x;
      const dy = at.y - eye.y;
      const dz = at.z - eye.z;
      const distance = Math.hypot(dx, dy, dz);
      if (distance > reach || distance < 0.01) return;
      const facing =
        (dx * view.x + dy * view.y + dz * view.z) / distance +
        wide -
        distance * 0.04;
      if (facing <= bestScore) return;
      bestScore = facing;
      best = make();
    };
    for (const entry of this.interactives)
      if (entry.enabled && !entry.used && this.inReach(eye, entry))
        consider(
          entry,
          USE_REACH + (entry.kind === "vehicle" ? 2.5 : 0.1),
          () => ({
            kind: "interactive",
            label: entry.label,
            hold: entry.hold,
            entry,
          }),
          0.05,
        );
    for (const door of this.doors)
      consider(
        door.open
          ? { x: door.x, y: door.y + 1.1, z: door.z }
          : (this.doorInView(door, eye, view) ?? this.doorCentre(door)),
        USE_REACH + (door.width > 2 ? 1.2 : 0),
        () => ({
          kind: "door",
          label: door.open
            ? "Close door"
            : door.sealed
              ? "Locked"
              : door.key && !player.keys.includes(door.key)
                ? `Needs ${door.key}`
                : "Open door",
          hold: 0,
          door,
        }),
        -0.06,
      );
    for (const drop of this.dropped)
      if (this.gains(drop))
        consider(
          drop,
          USE_REACH + 0.6,
          () => ({
            kind: "weapon",
            label: player.weapons[drop.weapon]
              ? `Take ${WEAPONS[drop.weapon].name} ammo`
              : `Take ${WEAPONS[drop.weapon].name}`,
            hold: 0,
            drop,
          }),
          -0.02,
        );
    for (const soldier of this.soldiers)
      if (soldier.mode === "dead" && soldier.carries && !soldier.looted)
        consider(
          { x: soldier.x, y: soldier.y + 0.2, z: soldier.z },
          USE_REACH,
          () => ({
            kind: "body",
            label: `Take ${soldier.carries}`,
            hold: 0.6,
            soldier,
          }),
          0.08,
        );
    if (!best) {
      const index = findLadder(this);
      if (index >= 0)
        return { kind: "ladder", label: "Climb ladder", hold: 0, index };
    }
    return best;
  }

  private updateUse(input: PlayerInput, dt: number) {
    const target = this.findUse();
    const same =
      target?.kind === this.use?.kind && target?.label === this.use?.label;
    this.use = target;
    if (!same) this.useProgress = 0;
    const pressed = input.use && !this.useHeld;
    if (!input.use) this.useHeld = false;
    if (!target || !input.use) {
      this.useProgress = Math.max(0, this.useProgress - dt * 2);
      return;
    }
    if (target.hold > 0) {
      if (this.useHeld && this.useProgress === 0) return;
      this.useProgress += dt / target.hold;
      if (this.useProgress < 1) return;
      this.useProgress = 0;
      this.useHeld = true;
      this.trigger(target);
    } else if (pressed) {
      this.useHeld = true;
      this.trigger(target);
    }
  }

  private trigger(target: UseTarget) {
    const { player } = this;
    switch (target.kind) {
      case "ladder":
        mountLadder(this, target.index);
        return;
      case "door": {
        const { door } = target;
        if (
          !door.open &&
          (door.sealed || (door.key && !player.keys.includes(door.key)))
        ) {
          this.emit({
            type: "locked",
            at: { x: door.x, y: door.y + 1, z: door.z },
          });
          this.message(
            door.sealed
              ? "This door is controlled from somewhere else"
              : `Locked. You need the ${door.key}`,
            "bad",
          );
          return;
        }
        this.setDoor(door, !door.open, this.swingAwayFrom(door, player));
        this.noise(door.x, door.y, door.z, door.kind === "wood" ? 5 : 8, -1);
        return;
      }
      case "weapon":
        this.takeWeapon(target.drop);
        return;
      case "body":
        target.soldier.looted = true;
        if (target.soldier.carries) this.giveKey(target.soldier.carries);
        return;
      case "interactive":
        this.useInteractive(target.entry);
    }
  }

  giveKey(name: string) {
    if (this.player.keys.includes(name)) return;
    this.player.keys.push(name);
    this.emit({ type: "pickup", label: name });
  }

  private useInteractive(entry: InteractiveState) {
    const { player } = this;
    const supply = this.difficulty.supplies;
    switch (entry.kind) {
      case "ammo": {
        let taken = false;
        for (const [id, state] of Object.entries(player.weapons)) {
          const spec = WEAPONS[id as WeaponId];
          if (!state || !spec.reserve || spec.slot === 6) continue;
          const add = Math.round(spec.magazine * 2 * supply);
          if (state.reserve >= spec.reserve) continue;
          state.reserve = Math.min(spec.reserve, state.reserve + add);
          taken = true;
        }
        if (!taken) {
          this.message("Ammo is already full");
          return;
        }
        entry.used = true;
        this.emit({ type: "pickup", label: "Ammunition" });
        break;
      }
      case "medkit":
        if (player.medkits >= this.medkitLimit) {
          this.message("You cannot carry more medkits");
          return;
        }
        player.medkits += 1;
        entry.used = true;
        this.emit({ type: "pickup", label: "Medkit" });
        break;
      case "armor":
        if (player.armor >= 100) {
          this.message("Your armour is already full");
          return;
        }
        player.armor = Math.min(100, player.armor + 60);
        entry.used = true;
        this.emit({ type: "pickup", label: "Body armour" });
        break;
      case "grenades":
      case "charges": {
        const id: WeaponId = entry.kind === "grenades" ? "grenade" : "charge";
        const spec = WEAPONS[id];
        const state = (player.weapons[id] ??= {
          magazine: 0,
          reserve: 0,
          mode: "semi",
        });
        const count = Math.max(1, Math.round(2 * supply));
        const total = Math.min(
          spec.reserve + 1,
          state.magazine + state.reserve + count,
        );
        state.magazine = 1;
        state.reserve = total - 1;
        entry.used = true;
        this.emit({ type: "pickup", label: `${spec.name} ×${count}` });
        break;
      }
      case "weapon":
        entry.used = true;
        this.takeWeapon({
          x: entry.x,
          y: entry.y,
          z: entry.z,
          yaw: 0,
          weapon: entry.item as WeaponId,
          rounds: WEAPONS[entry.item as WeaponId].magazine * 3,
          taken: false,
        });
        break;
      case "keycard":
        entry.used = true;
        this.giveKey(entry.item ?? "key card");
        break;
      case "alarm":
        if (this.alarm.active) {
          this.silenceAlarm();
          this.message("Alarm switched off", "good");
        } else {
          entry.used = true;
          this.message("Alarm panel disabled", "good");
        }
        break;
      case "fenceCut":
        entry.used = true;
        if (entry.item) this.remove(entry.item);
        this.noise(entry.x, entry.y, entry.z, 5, -1);
        break;
      case "documents":
      case "evidence":
        entry.used = true;
        this.emit({ type: "pickup", label: entry.item ?? "Documents" });
        break;
      case "plantCharge":
        entry.used = true;
        this.charges.push({
          x: entry.x,
          y: entry.y,
          z: entry.z,
          nx: Math.sin(entry.yaw),
          ny: 0,
          nz: Math.cos(entry.yaw),
          timer: null,
          tag: entry.id,
        });
        this.emit({ type: "beep" });
        break;
      default:
        entry.used = true;
        this.emit({ type: "beep" });
    }
    this.mission.used?.(this, entry);
  }

  /** True if the player would gain something from a gun on the ground. */
  gains(drop: DroppedWeapon) {
    if (drop.taken) return false;
    return (
      !this.player.weapons[drop.weapon] ||
      this.ammoFrom(drop).some((entry) => entry.rounds > 0)
    );
  }

  /**
   * Bullets in a gun on the ground. Its owner also carried some bullets that fit
   * the player's other rifles and pistol, so no gun stays empty for long.
   */
  private ammoFrom(drop: DroppedWeapon) {
    const list: { id: WeaponId; rounds: number }[] = [];
    for (const [key, state] of Object.entries(this.player.weapons)) {
      const id = key as WeaponId;
      const spec = WEAPONS[id];
      const share =
        id === drop.weapon
          ? drop.rounds
          : spec.slot === 3 || spec.slot === 2
            ? Math.round(spec.magazine * 0.5 * this.difficulty.supplies)
            : 0;
      if (state && share)
        list.push({
          id,
          rounds: Math.min(share, spec.reserve - state.reserve),
        });
    }
    return list;
  }

  private takeWeapon(drop: DroppedWeapon) {
    const { player } = this;
    const spec = WEAPONS[drop.weapon];
    const isNew = !player.weapons[drop.weapon];
    if (!isNew && !this.gains(drop)) {
      this.message("Ammo is already full");
      return;
    }
    const empty = !hasRounds(player, player.weapon);
    const parts: string[] = [];
    // The gun that was on the ground comes first in the message.
    const ammo = this.ammoFrom(drop).sort(
      (a, b) => Number(b.id === drop.weapon) - Number(a.id === drop.weapon),
    );
    for (const { id, rounds } of ammo) {
      const state = player.weapons[id];
      if (!state || rounds <= 0) continue;
      state.reserve += rounds;
      parts.push(`${WEAPONS[id].name} +${rounds}`);
    }
    drop.taken = true;
    if (isNew) {
      const magazine = Math.min(spec.magazine, drop.rounds);
      player.weapons[drop.weapon] = {
        magazine,
        reserve: Math.min(spec.reserve, drop.rounds - magazine),
        mode: spec.modes[0],
      };
      parts.unshift(`${spec.name} taken, key ${spec.slot}`);
      if (empty) selectWeapon(this, drop.weapon);
    }
    this.emit({ type: "pickup", label: parts.join(" · ") });
  }

  /** Picks up useful things when the player walks over them. */
  private collect() {
    const { player } = this;
    if (!player.alive || player.ladder !== null || player.vault !== null)
      return;
    const eye = eyeOf(player);
    const near = (at: Vec3, reach: number) =>
      Math.hypot(at.x - player.x, at.z - player.z) < reach &&
      at.y > player.y - 0.7 &&
      at.y < player.y + 1.9 &&
      this.inReach(eye, at);
    for (const drop of this.dropped)
      if (
        this.time >= (drop.landsAt ?? 0) &&
        near(drop, 1.5) &&
        this.gains(drop)
      )
        this.takeWeapon(drop);
    for (const entry of this.interactives)
      if (
        entry.enabled &&
        !entry.used &&
        this.needs(entry.kind) &&
        near(entry, 1.7)
      )
        this.useInteractive(entry);
  }

  private get medkitLimit() {
    return Math.max(4, this.difficulty.medkits + 2);
  }

  /** Supplies stay where they are until the player has a real use for them. */
  private needs(kind: InteractiveState["kind"]) {
    const { player } = this;
    switch (kind) {
      case "ammo":
        return Object.entries(player.weapons).some(([id, state]) => {
          const spec = WEAPONS[id as WeaponId];
          return (
            state &&
            spec.reserve > 0 &&
            spec.slot !== 6 &&
            state.reserve < spec.reserve * 0.7
          );
        });
      case "medkit":
        return player.medkits < this.medkitLimit;
      case "armor":
        return player.armor <= 60;
      case "grenades":
      case "charges": {
        const id: WeaponId = kind === "grenades" ? "grenade" : "charge";
        const state = player.weapons[id];
        return !state || state.magazine + state.reserve <= WEAPONS[id].reserve;
      }
      default:
        return false;
    }
  }

  /** Takes a fence panel, pane, or prop out of the world. */
  remove(owner: string, quiet = false) {
    if (this.removed.has(owner)) return;
    this.removed.add(owner);
    for (const solid of this.owners.get(owner) ?? []) solid.off = true;
    if (!quiet) this.emit({ type: "removed", owner });
  }

  // --- cameras and searchlights -------------------------------------------------

  /** Seconds until something blows up, or 0. Mission scripts count it down. */
  get countdown() {
    return this.flags.countdown ?? 0;
  }

  /** All lamps, cameras, and searchlights are dead. Kept in the flags, so checkpoints remember it. */
  get powerOff() {
    return this.flags.powerOff === 1;
  }

  disableCameras() {
    this.camerasOff = true;
  }

  private updateDevices(dt: number) {
    const { player, world } = this;
    for (const camera of this.cameras) {
      camera.seesPlayer = false;
      if (!camera.alive || this.camerasOff || this.powerOff) {
        camera.charge = 0;
        continue;
      }
      camera.time += dt;
      const dx = player.x - camera.x;
      const dz = player.z - camera.z;
      const distance = Math.hypot(dx, dz);
      const eye = eyeOf(player);
      if (
        player.alive &&
        distance < camera.range &&
        Math.abs(angleTo(camera.angle, Math.atan2(dx, dz))) < 0.5 &&
        player.light > 0.2 &&
        world.clear(camera.x, camera.y, camera.z, eye.x, eye.y, eye.z)
      ) {
        camera.seesPlayer = true;
        const stance = { stand: 1, crouch: 0.75, prone: 0.5 }[player.stance];
        camera.charge +=
          dt *
          this.difficulty.detection *
          stance *
          (1.25 - distance / camera.range) *
          0.75;
        if (camera.charge >= 1) {
          camera.charge = 1;
          if (!this.alarm.active)
            this.raiseAlarm({ x: player.x, y: player.y, z: player.z });
          else this.alarm.at = { x: player.x, y: player.y, z: player.z };
        }
      } else {
        camera.charge = Math.max(0, camera.charge - dt * 0.35);
        const aim = camera.yaw + Math.sin(camera.time * 0.42) * camera.sweep;
        camera.angle += angleTo(camera.angle, aim) * Math.min(1, dt * 2);
      }
    }
    for (const lamp of this.searchlights) {
      if (!lamp.alive || this.powerOff) continue;
      lamp.time += dt;
      const near = Math.hypot(
        lamp.target.x - player.x,
        lamp.target.z - player.z,
      );
      const chasing =
        player.alive &&
        near < (lamp.tracking ? 7 : 3) &&
        world.clear(lamp.x, lamp.y, lamp.z, player.x, player.y + 1, player.z);
      lamp.tracking =
        chasing && (this.alarm.active || player.stance !== "prone");
      const angle = lamp.yaw + Math.sin(lamp.time * 0.24) * lamp.sweep;
      const reach = lamp.reach * (0.55 + 0.3 * Math.sin(lamp.time * 0.37));
      const tx = lamp.tracking ? player.x : lamp.x + Math.sin(angle) * reach;
      const tz = lamp.tracking ? player.z : lamp.z + Math.cos(angle) * reach;
      const pull = Math.min(1, dt * (lamp.tracking ? 2.2 : 1.1));
      lamp.target.x += (tx - lamp.target.x) * pull;
      lamp.target.z += (tz - lamp.target.z) * pull;
      lamp.target.y = world.terrain.heightAt(lamp.target.x, lamp.target.z);
      if (lamp.tracking && this.env.daylight < 0.6)
        for (const soldier of this.soldiers)
          if (
            soldier.spawn.fixed &&
            Math.hypot(soldier.x - lamp.x, soldier.z - lamp.z) < 4 &&
            soldier.mode !== "dead"
          )
            soldier.awareness = Math.min(
              1,
              soldier.awareness + dt * 0.5 * this.difficulty.detection,
            );
    }
  }

  // --- weapons --------------------------------------------------------------------

  private scatter(yaw: number, pitch: number, degrees: number) {
    const spread = (degrees * Math.PI) / 180;
    const angle = this.random() * Math.PI * 2;
    const reach = Math.sqrt(this.random()) * spread;
    return viewDirection(
      yaw + (Math.cos(angle) * reach) / Math.max(0.3, Math.cos(pitch)),
      pitch + Math.sin(angle) * reach,
    );
  }

  fireFromPlayer(spreadDegrees: number) {
    const { player } = this;
    const spec = WEAPONS[player.weapon];
    const eye = eyeOf(player);
    this.stats.shots += 1;
    for (let k = 0; k < spec.pellets; k += 1) {
      const dir = this.scatter(player.yaw, player.pitch, spreadDegrees);
      this.bullets.push({
        x: eye.x,
        y: eye.y,
        z: eye.z,
        dx: dir.x,
        dy: dir.y,
        dz: dir.z,
        speed: spec.speed,
        damage: spec.damage,
        range: spec.range,
        travelled: 0,
        owner: -1,
        tracer: k === 0 && this.random() < 0.34,
        passed: 0,
        whizzed: true,
      });
    }
    this.emit({
      type: "shot",
      weapon: spec.id,
      owner: -1,
      at: eye,
      dir: viewDirection(player.yaw, player.pitch),
    });
    this.hitDevice(eye, viewDirection(player.yaw, player.pitch));
    this.noise(player.x, player.y + 1.4, player.z, spec.noise, -1);
  }

  fireFromSoldier(soldier: Soldier, spreadDegrees: number) {
    const spec = WEAPONS[soldier.weapon];
    const { player } = this;
    const target = soldier.seesPlayer
      ? player
      : (soldier.lastKnown as NavPoint);
    const height = soldier.seesPlayer ? player.height * 0.62 : 0.9;
    const y = soldier.y + eyeHeight(soldier) - 0.16;
    const x = soldier.x + Math.sin(soldier.yaw) * 0.55;
    const z = soldier.z + Math.cos(soldier.yaw) * 0.55;
    const flat = Math.hypot(target.x - soldier.x, target.z - soldier.z);
    const yaw = Math.atan2(target.x - x, target.z - z);
    const pitch = Math.atan2(target.y + height - y, flat);
    for (let k = 0; k < spec.pellets; k += 1) {
      const dir = this.scatter(
        yaw,
        pitch,
        spreadDegrees + (spec.pellets > 1 ? spec.hip : 0),
      );
      this.bullets.push({
        x,
        y,
        z,
        dx: dir.x,
        dy: dir.y,
        dz: dir.z,
        speed: spec.speed,
        damage: spec.damage * ENEMY_DAMAGE,
        range: spec.range,
        travelled: 0,
        owner: soldier.id,
        tracer: k === 0 && this.random() < 0.5,
        passed: 0,
        whizzed: false,
      });
    }
    this.emit({
      type: "shot",
      weapon: spec.id,
      owner: soldier.id,
      at: { x, y, z },
      dir: viewDirection(yaw, pitch),
    });
  }

  private updateBullets(dt: number) {
    for (let i = this.bullets.length - 1; i >= 0; i -= 1)
      if (!this.stepBullet(this.bullets[i], dt)) this.bullets.splice(i, 1);
  }

  /** Moves a bullet one frame. Returns false when it is spent. */
  private stepBullet(bullet: Bullet, dt: number) {
    let left = bullet.speed * dt;
    bullet.dy -= (9.8 / bullet.speed) * dt;
    const from = { x: bullet.x, y: bullet.y, z: bullet.z };
    let alive = true;
    while (left > 0 && alive) {
      const hit = this.world.raycast(
        bullet.x,
        bullet.y,
        bullet.z,
        bullet.dx,
        bullet.dy,
        bullet.dz,
        left,
        "bullets",
      );
      const reach = hit ? hit.distance : left;
      const person = this.hitPerson(bullet, reach);
      if (person !== null) {
        this.advance(bullet, person);
        alive = false;
        break;
      }
      this.advance(bullet, reach);
      if (!hit) break;
      left -= reach;
      const at = { x: bullet.x, y: bullet.y, z: bullet.z };
      const { solid } = hit;
      const surface = solid ? solid.mat : this.groundSurface(at.x, at.z);
      if (solid?.owner)
        this.damageOwner(solid.owner, bullet.damage, at, bullet.owner);
      if (solid?.mat !== "glass")
        this.emit({
          type: "impact",
          at,
          normal: { x: hit.nx, y: hit.ny, z: hit.nz },
          surface,
        });
      if (bullet.owner === -1 && WEAPONS[this.player.weapon].noise < 60)
        this.noise(at.x, at.y, at.z, 6, -1);
      const pierce = solid?.pierce ?? 0;
      bullet.passed += 1;
      if (!solid || pierce <= 0 || bullet.passed > 4) alive = false;
      else {
        // Come out on the far side of a thin wall or crate.
        const inside = Math.min(
          this.exit(bullet.x, bullet.dx, solid.x0, solid.x1),
          this.exit(bullet.y, bullet.dy, solid.y0, solid.y1),
          this.exit(bullet.z, bullet.dz, solid.z0, solid.z1),
        );
        bullet.damage *= pierce;
        this.advance(bullet, inside + 0.01);
        if (bullet.damage < 4) alive = false;
      }
    }
    if (bullet.travelled > 900) alive = false;
    if (bullet.tracer && bullet.travelled > 4)
      this.emit({
        type: "tracer",
        from,
        to: { x: bullet.x, y: bullet.y, z: bullet.z },
      });
    return alive;
  }

  private exit(position: number, direction: number, low: number, high: number) {
    if (Math.abs(direction) < 1e-6) return Infinity;
    return Math.max(0, ((direction > 0 ? high : low) - position) / direction);
  }

  private advance(bullet: Bullet, distance: number) {
    bullet.x += bullet.dx * distance;
    bullet.y += bullet.dy * distance;
    bullet.z += bullet.dz * distance;
    bullet.travelled += distance;
  }

  private damageAt(bullet: Bullet) {
    const past = Math.max(0, bullet.travelled - bullet.range);
    return bullet.damage * Math.max(0.35, 1 - past / (bullet.range * 2.5));
  }

  /** Distance to a person in the way, after applying the damage, or null. */
  private hitPerson(bullet: Bullet, reach: number) {
    const flat = Math.hypot(bullet.dx, bullet.dz);
    const closest = (x: number, z: number) => {
      if (flat < 1e-4)
        return { t: 0, gap: Math.hypot(x - bullet.x, z - bullet.z) };
      const t =
        ((x - bullet.x) * bullet.dx + (z - bullet.z) * bullet.dz) /
        (flat * flat);
      return {
        t,
        gap: Math.hypot(
          bullet.x + bullet.dx * t - x,
          bullet.z + bullet.dz * t - z,
        ),
      };
    };
    if (bullet.owner !== -1) {
      const { player } = this;
      const lying = player.stance === "prone";
      const { t, gap } = closest(player.x, player.z);
      if (!player.alive) return null;
      const height = bullet.y + bullet.dy * t - player.y;
      if (
        t > 0 &&
        t < reach &&
        gap < (lying ? 0.4 : 0.27) &&
        height > 0 &&
        height < player.height + 0.05
      ) {
        const head = !lying && height > player.height - 0.25;
        this.hurtPlayer(
          Math.min(
            this.damageAt(bullet) * (head ? 1.7 : 1),
            this.difficulty.maxHit / this.difficulty.damage,
          ),
          Math.atan2(-bullet.dx, -bullet.dz),
        );
        return t;
      }
      if (!bullet.whizzed && t > 0 && t < reach && gap < 2.4) {
        bullet.whizzed = true;
        this.emit({
          type: "whiz",
          at: {
            x: bullet.x + bullet.dx * t,
            y: bullet.y + bullet.dy * t,
            z: bullet.z + bullet.dz * t,
          },
        });
      }
      return null;
    }
    let best = reach;
    let victim: Soldier | null = null;
    let zone: "head" | "body" | "limb" = "body";
    for (const soldier of this.soldiers) {
      if (soldier.mode === "dead") continue;
      const { t, gap } = closest(soldier.x, soldier.z);
      if (t < 0 || t > best + 0.3 || gap > 0.42) continue;
      const height = bullet.y + bullet.dy * t - soldier.y;
      const top = 1.8 - soldier.crouch * 0.55;
      let found: "head" | "body" | "limb" | null = null;
      if (height > top - 0.27 && height < top + 0.02 && gap < 0.15)
        found = "head";
      else if (height > top - 0.95 && height <= top - 0.24 && gap < 0.24)
        found = "body";
      else if (height > top - 0.95 && height <= top - 0.3 && gap < 0.38)
        found = "limb";
      else if (height > 0 && height <= top - 0.95 && gap < 0.22) found = "limb";
      if (!found || t > best) continue;
      best = t;
      victim = soldier;
      zone = found;
    }
    if (!victim) return null;
    const at = {
      x: bullet.x + bullet.dx * best,
      y: bullet.y + bullet.dy * best,
      z: bullet.z + bullet.dz * best,
    };
    const role = ROLES[victim.role];
    let damage = this.damageAt(bullet);
    if (zone === "head")
      damage *= role.helmet ? (bullet.damage < 30 ? 2.4 : 3.4) : 5;
    else if (zone === "limb") damage *= 0.62;
    else damage *= 1 - role.armor;
    // An unaware target gets no chance to brace.
    if (victim.mode === "post" || victim.mode === "curious") damage *= 1.35;
    this.stats.hits += 1;
    if (zone === "head") this.stats.headshots += 1;
    this.emit({
      type: "blood",
      at,
      dir: { x: bullet.dx, y: bullet.dy, z: bullet.dz },
    });
    this.hurtSoldier(
      victim,
      damage,
      Math.atan2(-bullet.dx, -bullet.dz),
      zone === "head",
    );
    return best;
  }

  hurtSoldier(soldier: Soldier, damage: number, fromYaw: number, head = false) {
    if (soldier.mode === "dead") return;
    soldier.health -= damage;
    soldier.hitYaw = angleTo(soldier.yaw, fromYaw);
    if (soldier.health <= 0) {
      this.killSoldier(soldier, head);
      return;
    }
    soldier.flinch = Math.min(0.7, 0.28 + damage / 130);
    soldier.burst = 0;
    this.emit({ type: "hitMarker", kill: false, head });
    if (soldier.shoutIn <= 0) {
      soldier.shoutIn = 2.5;
      this.say(soldier, "hurt");
    }
    const { player } = this;
    // The shot gives away a rough direction, not the exact place.
    const distance = Math.hypot(player.x - soldier.x, player.z - soldier.z);
    const blur = distance * 0.12;
    alertSoldier(
      this,
      soldier,
      {
        x: player.x + (this.random() - 0.5) * blur,
        y: player.y,
        z: player.z + (this.random() - 0.5) * blur,
      },
      "danger",
    );
    soldier.tacticTime = Math.min(soldier.tacticTime, 0.2);
  }

  private killSoldier(soldier: Soldier, head: boolean) {
    setMode(soldier, "dead");
    soldier.health = 0;
    soldier.deadFor = 0;
    soldier.deathStyle = head
      ? 2
      : Math.abs(soldier.hitYaw) > 1.6
        ? 1
        : this.random() < 0.5
          ? 0
          : 3;
    soldier.awareness = 0;
    this.stats.kills += 1;
    this.emit({ type: "hitMarker", kill: true, head });
    const place = this.placeForGun(soldier);
    soldier.gunAt = place;
    this.dropped.push({
      ...place,
      landsAt: this.time + GUN_FALL,
      yaw: soldier.yaw + 0.8,
      weapon: soldier.weapon,
      rounds: Math.max(
        1,
        Math.round(
          WEAPONS[soldier.weapon].magazine *
            (0.9 + this.random() * 0.6) *
            this.difficulty.supplies,
        ),
      ),
      taken: false,
    });
    this.noise(soldier.x, soldier.y, soldier.z, 7, -1);
  }

  /** A spot beside a fallen soldier: never inside a wall or past an edge. */
  private placeForGun(soldier: Soldier) {
    for (const turn of [1.2, -1.2, 2.6, 0]) {
      const x = soldier.x + Math.sin(soldier.yaw + turn) * 0.75;
      const z = soldier.z + Math.cos(soldier.yaw + turn) * 0.75;
      const floor = this.world.supportAt(x, z, 0.1, soldier.y + 0.45).y;
      if (
        Math.abs(floor - soldier.y) < 0.45 &&
        this.world.clear(
          soldier.x,
          soldier.y + 0.6,
          soldier.z,
          x,
          floor + 0.3,
          z,
          "block",
        )
      )
        return { x, y: floor + 0.05, z };
    }
    return { x: soldier.x, y: soldier.y + 0.05, z: soldier.z };
  }

  /** Knife attack. A soldier who does not know about the player dies at once. */
  stab() {
    const { player } = this;
    const eye = eyeOf(player);
    const view = viewDirection(player.yaw, player.pitch);
    let best: Soldier | null = null;
    let bestDistance = WEAPONS.knife.range + 0.35;
    for (const soldier of this.soldiers) {
      if (soldier.mode === "dead" || Math.abs(soldier.y - player.y) > 1.2)
        continue;
      const dx = soldier.x - player.x;
      const dz = soldier.z - player.z;
      const distance = Math.hypot(dx, dz);
      if (
        distance > bestDistance ||
        (dx * view.x + dz * view.z) / (distance || 1) < 0.72
      )
        continue;
      if (
        !this.world.clear(
          eye.x,
          eye.y,
          eye.z,
          soldier.x,
          soldier.y + 1.2,
          soldier.z,
          "bullets",
        )
      )
        continue;
      best = soldier;
      bestDistance = distance;
    }
    this.emit({ type: "melee", hit: Boolean(best) });
    this.noise(player.x, player.y, player.z, 3, -1);
    if (!best) {
      const hit = this.world.raycast(
        eye.x,
        eye.y,
        eye.z,
        view.x,
        view.y,
        view.z,
        1.7,
        "bullets",
      );
      if (hit?.solid?.owner) this.damageOwner(hit.solid.owner, 30, eye, -1);
      return;
    }
    const unaware =
      best.mode !== "combat" ||
      Math.abs(
        angleTo(best.yaw, Math.atan2(player.x - best.x, player.z - best.z)),
      ) > 1.7;
    this.stats.knifeKills += unaware ? 1 : 0;
    this.emit({
      type: "blood",
      at: { x: best.x, y: best.y + 1.3, z: best.z },
      dir: view,
    });
    this.hurtSoldier(best, unaware ? 999 : 55, player.yaw + Math.PI);
  }

  throwGrenade() {
    const { player } = this;
    const eye = eyeOf(player);
    const view = viewDirection(player.yaw, Math.min(1.4, player.pitch + 0.14));
    const speed = WEAPONS.grenade.speed;
    this.grenades.push({
      x: eye.x + view.x * 0.4,
      y: eye.y,
      z: eye.z + view.z * 0.4,
      vx: view.x * speed + player.vx * 0.5,
      vy: view.y * speed + 1.5,
      vz: view.z * speed + player.vz * 0.5,
      fuse: 3.4,
      owner: -1,
      spin: 0,
    });
  }

  throwFrom(soldier: Soldier, at: NavPoint) {
    const dx = at.x - soldier.x + (this.random() - 0.5) * 3;
    const dz = at.z - soldier.z + (this.random() - 0.5) * 3;
    const distance = Math.hypot(dx, dz);
    const flight = 0.9 + distance * 0.035;
    this.grenades.push({
      x: soldier.x,
      y: soldier.y + 1.7,
      z: soldier.z,
      vx: (dx / flight) * 0.86,
      vy: (at.y - soldier.y - 1.7 + 4.9 * flight * flight) / flight,
      vz: (dz / flight) * 0.86,
      fuse: 3.6,
      owner: soldier.id,
      spin: 0,
    });
  }

  placeCharge() {
    const { player } = this;
    const state = player.weapons.charge;
    if (!state || state.magazine <= 0) {
      this.message("No charges left");
      return;
    }
    const eye = eyeOf(player);
    const view = viewDirection(player.yaw, player.pitch);
    const hit = this.world.raycast(
      eye.x,
      eye.y,
      eye.z,
      view.x,
      view.y,
      view.z,
      2.3,
      "bullets",
    );
    if (!hit) {
      this.message("Move closer to a wall, floor, or object");
      return;
    }
    this.charges.push({
      x: eye.x + view.x * hit.distance,
      y: eye.y + view.y * hit.distance,
      z: eye.z + view.z * hit.distance,
      nx: hit.nx,
      ny: hit.ny,
      nz: hit.nz,
      timer: null,
    });
    player.cooldown = 0.9;
    state.magazine = 0;
    if (state.reserve > 0) {
      state.reserve -= 1;
      state.magazine = 1;
    }
    this.emit({ type: "beep" });
    this.message("Charge set. Move away, then set it off with the detonator");
  }

  /** Starts the timer of placed charges. */
  detonate(delay = 0.15, tag?: string) {
    let count = 0;
    for (const charge of this.charges)
      if (charge.timer === null && charge.tag === tag) {
        charge.timer = delay + count * 0.22;
        count += 1;
      }
    return count;
  }

  private updateGrenades(dt: number) {
    for (let i = this.grenades.length - 1; i >= 0; i -= 1) {
      const grenade = this.grenades[i];
      grenade.fuse -= dt;
      grenade.vy -= 9.8 * dt;
      const speed = Math.hypot(grenade.vx, grenade.vy, grenade.vz);
      grenade.spin += speed * dt * 2;
      if (speed > 0.05) {
        const hit = this.world.raycast(
          grenade.x,
          grenade.y,
          grenade.z,
          grenade.vx / speed,
          grenade.vy / speed,
          grenade.vz / speed,
          speed * dt + 0.06,
          "block",
        );
        if (hit) {
          const into =
            grenade.vx * hit.nx + grenade.vy * hit.ny + grenade.vz * hit.nz;
          grenade.vx = (grenade.vx - 1.42 * into * hit.nx) * 0.62;
          grenade.vy = (grenade.vy - 1.42 * into * hit.ny) * 0.62;
          grenade.vz = (grenade.vz - 1.42 * into * hit.nz) * 0.62;
          if (Math.abs(into) > 1.2) {
            this.emit({
              type: "bounce",
              at: { x: grenade.x, y: grenade.y, z: grenade.z },
            });
            this.noise(grenade.x, grenade.y, grenade.z, 9, grenade.owner);
          }
        } else {
          grenade.x += grenade.vx * dt;
          grenade.y += grenade.vy * dt;
          grenade.z += grenade.vz * dt;
        }
      }
      if (grenade.fuse > 0) continue;
      this.grenades.splice(i, 1);
      this.explode(
        grenade,
        WEAPONS.grenade.damage,
        WEAPONS.grenade.range,
        grenade.owner,
      );
    }
    for (let i = this.charges.length - 1; i >= 0; i -= 1) {
      const charge = this.charges[i];
      if (charge.timer === null) continue;
      charge.timer -= dt;
      if (charge.timer > 0) continue;
      this.charges.splice(i, 1);
      this.explode(charge, WEAPONS.charge.damage, WEAPONS.charge.range, -1);
      if (charge.tag) this.mission.destroyed?.(this, charge.tag);
    }
  }

  explode(at: Vec3, damage: number, range: number, owner: number) {
    const centre = { x: at.x, y: at.y + 0.25, z: at.z };
    this.emit({ type: "explosion", at: centre, size: range / 8 });
    const share = (target: Vec3, height: number) => {
      const distance = Math.hypot(
        target.x - centre.x,
        target.y + height - centre.y,
        target.z - centre.z,
      );
      if (distance > range) return 0;
      const open = this.world.clear(
        centre.x,
        centre.y + 0.2,
        centre.z,
        target.x,
        target.y + height,
        target.z,
        "bullets",
      );
      return (1 - distance / range) ** 1.3 * (open ? 1 : 0.15);
    };
    const { player } = this;
    const hurt = share(player, player.height * 0.6);
    if (hurt > 0)
      this.hurtPlayer(
        damage * hurt * 0.8,
        Math.atan2(centre.x - player.x, centre.z - player.z),
      );
    for (const soldier of this.soldiers) {
      const force = share(soldier, 1);
      if (force > 0)
        this.hurtSoldier(
          soldier,
          damage * force * 1.6,
          Math.atan2(centre.x - soldier.x, centre.z - soldier.z),
        );
    }
    if (this.companion)
      this.companion.health -= damage * share(this.companion, 1) * 0.6;
    this.noise(centre.x, centre.y, centre.z, 150, owner === -1 ? -1 : owner);
    const owners = new Set<string>();
    this.world.forEachNear(
      centre.x - range,
      centre.z - range,
      centre.x + range,
      centre.z + range,
      (solid) => {
        if (!solid.owner) return;
        const dx = Math.max(solid.x0 - centre.x, 0, centre.x - solid.x1);
        const dy = Math.max(solid.y0 - centre.y, 0, centre.y - solid.y1);
        const dz = Math.max(solid.z0 - centre.z, 0, centre.z - solid.z1);
        if (Math.hypot(dx, dy, dz) < range * 0.6) owners.add(solid.owner);
      },
    );
    for (const id of owners) {
      // Tanks, launchers, and the like only give way to real explosives.
      const isTank = (this.health.get(id) ?? 0) > 1e8;
      if (isTank && damage < 300) continue;
      this.damageOwner(id, isTank ? 1e10 : damage, centre, owner);
    }
    for (const camera of this.cameras)
      if (
        Math.hypot(
          camera.x - centre.x,
          camera.y - centre.y,
          camera.z - centre.z,
        ) <
        range * 0.6
      )
        camera.alive = false;
  }

  private damageOwner(owner: string, damage: number, at: Vec3, source: number) {
    if (this.removed.has(owner)) return;
    if (owner.startsWith("glass")) {
      this.remove(owner, true);
      this.emit({ type: "glass", at, owner });
      if (source === -1) this.noise(at.x, at.y, at.z, 14, -1);
      return;
    }
    if (owner.startsWith("camera")) return;
    const health = this.health.get(owner);
    if (health === undefined) return;
    const left = health - damage;
    this.health.set(owner, left);
    if (left > 0) return;
    const prop = this.level.props.find((entry) => entry.id === owner);
    this.remove(owner);
    if (prop) {
      const tank = (PROP_SHAPES[prop.kind].health ?? 0) > 1e8;
      this.later(0.08, () =>
        this.explode(
          { x: prop.x, y: prop.y + 0.5, z: prop.z },
          tank ? 520 : 190,
          tank ? 15 : 6.5,
          source,
        ),
      );
    }
    this.mission.destroyed?.(this, owner);
  }

  /** Lets the player shoot out cameras and searchlights. */
  hitDevice(from: Vec3, dir: Vec3) {
    const near = (at: Vec3, radius: number) => {
      const t =
        (at.x - from.x) * dir.x +
        (at.y - from.y) * dir.y +
        (at.z - from.z) * dir.z;
      if (t < 0 || t > 160) return false;
      const gap = Math.hypot(
        from.x + dir.x * t - at.x,
        from.y + dir.y * t - at.y,
        from.z + dir.z * t - at.z,
      );
      return (
        gap < radius &&
        this.world.clear(
          from.x,
          from.y,
          from.z,
          at.x - dir.x * 0.3,
          at.y - dir.y * 0.3,
          at.z - dir.z * 0.3,
          "bullets",
        )
      );
    };
    for (const camera of this.cameras)
      if (camera.alive && near(camera, 0.24)) {
        camera.alive = false;
        this.emit({ type: "glass", at: camera, owner: camera.id });
      }
    for (const lamp of this.searchlights)
      if (lamp.alive && near(lamp, 0.36)) {
        lamp.alive = false;
        this.emit({ type: "glass", at: lamp, owner: "searchlight" });
      }
  }

  // --- helicopter and companion -----------------------------------------------------

  private updateHelicopter(dt: number) {
    const heli = this.helicopter;
    if (!heli) return;
    heli.time += dt;
    const { landing } = heli;
    if (heli.state === "inbound") {
      const dx = landing.x - heli.x;
      const dz = landing.z - heli.z;
      const distance = Math.hypot(dx, dz);
      const speed = Math.min(34, 2.5 + distance * 0.42);
      if (distance > 0.3) {
        heli.x += (dx / distance) * Math.min(distance, speed * dt);
        heli.z += (dz / distance) * Math.min(distance, speed * dt);
      }
      if (distance > 8)
        heli.yaw += angleTo(heli.yaw, Math.atan2(dx, dz)) * Math.min(1, dt);
      const goal = landing.y + Math.min(60, Math.max(0, distance - 5) * 0.32);
      heli.y += Math.max(-7 * dt, Math.min(7 * dt, goal - heli.y));
      if (distance < 0.6 && heli.y - landing.y < 0.05) {
        heli.y = landing.y;
        heli.state = "landed";
        heli.time = 0;
      }
    } else if (heli.state === "leaving") {
      heli.y += Math.min(9, heli.time * 2.5) * dt;
      heli.x +=
        Math.sin(heli.yaw) * Math.min(26, Math.max(0, heli.time - 1) * 5) * dt;
      heli.z +=
        Math.cos(heli.yaw) * Math.min(26, Math.max(0, heli.time - 1) * 5) * dt;
    }
  }

  private updateCompanion(dt: number) {
    const { companion: friend, player } = this;
    if (!friend) return;
    if (friend.health <= 0) {
      this.finish(false, "The operative was killed.");
      return;
    }
    friend.repath -= dt;
    const distance = Math.hypot(player.x - friend.x, player.z - friend.z);
    friend.crouch +=
      ((player.stance === "stand" ? 0 : 1) - friend.crouch) *
      Math.min(1, dt * 5);
    if (!friend.following) return;
    if (distance > 3 && friend.repath <= 0 && this.takePathTicket()) {
      friend.repath = 0.6;
      friend.path = this.nav.findPath(friend, player) ?? [];
      friend.pathAt = 0;
    }
    const next = distance > 2.2 ? friend.path[friend.pathAt] : undefined;
    if (!next) {
      friend.speed *= 1 - Math.min(1, dt * 8);
      friend.yaw +=
        angleTo(
          friend.yaw,
          Math.atan2(player.x - friend.x, player.z - friend.z),
        ) * Math.min(1, dt * 4);
      return;
    }
    const dx = next.x - friend.x;
    const dz = next.z - friend.z;
    const gap = Math.hypot(dx, dz);
    if (gap < 0.3) {
      friend.pathAt += 1;
      return;
    }
    this.openDoorsFor(friend, dx / gap, dz / gap);
    const pace = distance > 7 ? 4.6 : player.stance === "stand" ? 3 : 1.8;
    friend.speed += (pace - friend.speed) * Math.min(1, dt * 6);
    const body = {
      x: friend.x,
      y: friend.y,
      z: friend.z,
      radius: 0.26,
      height: 1.5,
    };
    this.world.slide(
      body,
      (dx / gap) * friend.speed * dt,
      (dz / gap) * friend.speed * dt,
      0.55,
    );
    friend.x = body.x;
    friend.z = body.z;
    const support = this.world.supportAt(
      friend.x,
      friend.z,
      0.2,
      friend.y + 0.62,
    );
    if (support.y > -1e6)
      friend.y += (support.y - friend.y) * Math.min(1, dt * 12);
    friend.yaw += angleTo(friend.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 7);
  }
}

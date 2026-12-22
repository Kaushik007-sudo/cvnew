import { RIVALS, type CarDefinition, type TrackDefinition } from "./config";
import {
  angleDifference,
  buildSpeedProfile,
  createPathPoint,
  nearestIndex,
  samplePath,
  wrap,
  type TrackPath,
} from "./track-path";

export type DriverInput = {
  throttle: number;
  brake: number;
  /** -1 left, 1 right */
  steer: number;
  handbrake: boolean;
  nitro: boolean;
};

export type RacerState = {
  isPlayer: boolean;
  name: string;
  x: number;
  y: number;
  z: number;
  heading: number;
  pitch: number;
  roll: number;
  /** Forward speed in m/s. */
  speed: number;
  /** Sideways speed in m/s, positive to the right. */
  slip: number;
  steer: number;
  /** Distance raced since the start line; negative on the grid. */
  progress: number;
  /** Metres right of the centre line. */
  offset: number;
  braking: boolean;
  nitroActive: boolean;
  drifting: boolean;
  finishTime: number | null;
};

type PlayerState = RacerState & {
  vx: number;
  vz: number;
  index: number;
  nitro: number;
  nitroLocked: boolean;
};

type RivalState = RacerState & {
  lane: number;
  pace: number;
  topSpeed: number;
  acceleration: number;
};

export type RaceEvents = {
  /** Impact strength in m/s this step, 0 when nothing was hit. */
  wallHit: number;
  /** Side of the last wall hit: -1 left, 1 right. */
  wallSide: number;
  carHit: number;
  lapCompleted: boolean;
};

const CAR_LENGTH = 4.6;
const CAR_WIDTH = 2.05;
/** Gap between the painted edge and the barrier. */
export const SHOULDER_WIDTH = 1.4;
const GRAVITY_PULL = 9.8;

function clamp(value: number, low: number, high: number) {
  return Math.min(high, Math.max(low, value));
}

function approach(value: number, target: number, rate: number, dt: number) {
  return value + (target - value) * (1 - Math.exp(-rate * dt));
}

function createRacer(name: string, isPlayer: boolean): RacerState {
  return {
    isPlayer,
    name,
    x: 0,
    y: 0,
    z: 0,
    heading: 0,
    pitch: 0,
    roll: 0,
    speed: 0,
    slip: 0,
    steer: 0,
    progress: 0,
    offset: 0,
    braking: false,
    nitroActive: false,
    drifting: false,
    finishTime: null,
  };
}

/** One race: player physics, rivals, collisions, laps, and positions. No rendering. */
export class RaceSimulation {
  readonly player: PlayerState;
  readonly rivals: RivalState[];
  readonly racers: RacerState[];
  readonly raceDistance: number;
  readonly events: RaceEvents = {
    wallHit: 0,
    wallSide: 0,
    carHit: 0,
    lapCompleted: false,
  };
  time = 0;
  lapTimes: number[] = [];
  driftScore = 0;
  wrongWay = false;

  private readonly point = createPathPoint();
  private readonly rivalSpeeds: Float32Array;
  private readonly autopilotSpeeds: Float32Array;
  private lapStart = 0;
  private lapsDone = 0;

  constructor(
    readonly path: TrackPath,
    readonly track: TrackDefinition,
    readonly car: CarDefinition,
  ) {
    this.raceDistance = path.length * track.laps;
    this.rivalSpeeds = buildSpeedProfile(path, 33, 22, 200);
    this.autopilotSpeeds = buildSpeedProfile(path, car.grip * 0.8, 20, 200);

    const slot = (index: number) => ({
      progress: -10 - index * 9,
      offset: (index % 2 ? 1 : -1) * path.halfWidth * 0.38,
    });

    this.rivals = RIVALS.map((rival, index) => ({
      ...createRacer(rival.name, false),
      ...slot(index),
      lane: ((index % 3) - 1) * 0.3,
      // The first rival is the one to beat; the rest are spread behind.
      pace: track.rivalPace * (1 - index * 0.022),
      topSpeed: 86,
      acceleration: 19 - index * 0.7,
    }));
    this.player = {
      ...createRacer("You", true),
      ...slot(RIVALS.length),
      vx: 0,
      vz: 0,
      index: 0,
      nitro: 0.5,
      nitroLocked: false,
    };
    this.placePlayer(this.player.progress, this.player.offset);
    this.rivals.forEach((rival) => this.placeRival(rival, 0));
    this.racers = [this.player, ...this.rivals];
  }

  get lap() {
    return clamp(
      Math.floor(this.player.progress / this.path.length) + 1,
      1,
      this.track.laps,
    );
  }

  get lapTime() {
    return this.time - this.lapStart;
  }

  /** Racers from first to last. */
  standings() {
    return [...this.racers].sort((a, b) => {
      if (a.finishTime !== null && b.finishTime !== null)
        return a.finishTime - b.finishTime;
      if (a.finishTime !== null) return -1;
      if (b.finishTime !== null) return 1;
      return b.progress - a.progress;
    });
  }

  get position() {
    return this.standings().indexOf(this.player) + 1;
  }

  /** Puts the player back on the road, stopped and facing forward. */
  resetPlayer() {
    this.placePlayer(this.player.progress, 0);
  }

  /** Inputs that drive the ideal line; used after the finish and in tests. */
  autopilotInput(): DriverInput {
    const { player, path } = this;
    const look = 10 + player.speed * 0.45;
    const ahead = samplePath(path, player.progress + look, this.point);
    const inside = clamp(ahead.curvature * 160, -0.45, 0.45) * path.halfWidth;
    const targetX = ahead.x - Math.cos(ahead.heading) * inside;
    const targetZ = ahead.z + Math.sin(ahead.heading) * inside;
    const wanted = Math.atan2(targetX - player.x, targetZ - player.z);
    const error = angleDifference(player.heading, wanted);
    const limit =
      this.autopilotSpeeds[
        Math.floor(wrap(player.progress + 6, path.length) / path.spacing) %
          path.count
      ];
    return {
      throttle: player.speed < limit ? 1 : 0,
      brake: player.speed > limit + 2 ? 1 : 0,
      steer: clamp(-error * 4.5, -1, 1),
      handbrake: false,
      nitro: false,
    };
  }

  step(dt: number, input: DriverInput) {
    this.events.wallHit = 0;
    this.events.carHit = 0;
    this.events.lapCompleted = false;
    this.time += dt;

    this.stepPlayer(dt, input);
    for (const rival of this.rivals) this.stepRival(rival, dt);
    this.resolveCarContacts();
    this.updateLaps();
  }

  private placePlayer(progress: number, offset: number) {
    const { player, path } = this;
    const point = samplePath(path, progress, this.point);
    player.x = point.x - Math.cos(point.heading) * offset;
    player.z = point.z + Math.sin(point.heading) * offset;
    player.heading = point.heading;
    player.progress = progress;
    player.offset = offset;
    player.index =
      Math.round(wrap(progress, path.length) / path.spacing) % path.count;
    player.vx = 0;
    player.vz = 0;
    player.speed = 0;
    player.slip = 0;
    player.steer = 0;
    player.drifting = false;
    this.settle(player);
  }

  /** Height, pitch, and roll from the road under the car. */
  private settle(racer: RacerState) {
    const point = samplePath(this.path, racer.progress, this.point);
    const turn = angleDifference(point.heading, racer.heading);
    racer.y = point.y + racer.offset * point.bank;
    racer.pitch = Math.atan(
      point.slope * Math.cos(turn) - point.bank * Math.sin(turn),
    );
    racer.roll = Math.atan(
      point.bank * Math.cos(turn) + point.slope * Math.sin(turn),
    );
  }

  private stepPlayer(dt: number, input: DriverInput) {
    const { player, car, path } = this;
    const sin = Math.sin(player.heading);
    const cos = Math.cos(player.heading);
    let forward = player.vx * sin + player.vz * cos;
    const pace = Math.abs(forward);

    // Nitro must recover a little after running dry, so it cannot stutter.
    if (player.nitro <= 0) player.nitroLocked = true;
    if (player.nitro > 0.15) player.nitroLocked = false;
    player.nitroActive =
      input.nitro && !player.nitroLocked && player.nitro > 0 && forward > 8;
    player.nitro = clamp(
      player.nitro + (player.nitroActive ? -0.3 : 0.022) * dt,
      0,
      1,
    );

    const topSpeed =
      car.topSpeed * (player.nitroActive ? 1.12 + 0.05 * car.nitroPower : 1);
    const power =
      car.acceleration + (player.nitroActive ? 11 * car.nitroPower : 0);
    player.braking = input.brake > 0.1;

    let push = 0;
    if (player.braking) {
      push = forward > 0.5 ? -38 * input.brake : -9 * input.brake;
      if (forward < -12) push = 0;
    } else if (input.throttle > 0) {
      push = input.throttle * power * (1 - (forward / topSpeed) ** 2 * 0.98);
    }
    if (forward > topSpeed) push = Math.min(push, 0) - 7;
    push -= forward * (input.throttle > 0 ? 0.008 : 0.12);
    push -= Math.sin(player.pitch) * GRAVITY_PULL * 0.5;
    forward += push * dt;
    if (!input.throttle && !player.braking && Math.abs(forward) < 0.3)
      forward = 0;

    const steerRate = Math.abs(input.steer) > Math.abs(player.steer) ? 7 : 11;
    player.steer = approach(player.steer, input.steer, steerRate, dt);

    const wantsDrift =
      input.handbrake && pace > 14 && Math.abs(player.steer) > 0.15;
    player.drifting =
      wantsDrift || (player.drifting && Math.abs(player.slip) > 4 && pace > 12);

    const grip = car.grip * (player.drifting ? 1.42 : 1);
    const yawLimit = Math.min(2.3, grip / Math.max(pace, 1));
    const lowSpeed = clamp(pace / 9, 0, 1) * Math.sign(forward || 1);
    player.heading -= player.steer * yawLimit * lowSpeed * dt;

    // With no steering input, ease the nose back along the road.
    const point = samplePath(path, player.progress, this.point);
    const misaligned = angleDifference(player.heading, point.heading);
    if (Math.abs(input.steer) < 0.1 && Math.abs(misaligned) < 0.5 && pace > 10)
      player.heading += misaligned * (1 - Math.exp(-1.6 * dt));

    // Keep sideways momentum, then let the tyres bleed it off.
    const oldForward = player.vx * sin + player.vz * cos;
    let vx = player.vx + sin * (forward - oldForward);
    let vz = player.vz + cos * (forward - oldForward);
    const newSin = Math.sin(player.heading);
    const newCos = Math.cos(player.heading);
    const total = Math.hypot(vx, vz);
    const along = vx * newSin + vz * newCos;
    let side = -vx * newCos + vz * newSin;
    side *= Math.exp(-(player.drifting ? 2.6 : 9) * dt);
    const reduced = Math.hypot(along, side) || 1;
    // Turning costs a little speed, not all of the lost sideways energy.
    const keep = (reduced + (total - reduced) * 0.8) / reduced;
    vx = (newSin * along - newCos * side) * keep;
    vz = (newCos * along + newSin * side) * keep;

    player.vx = vx;
    player.vz = vz;
    player.x += vx * dt;
    player.z += vz * dt;
    this.trackPlayer(dt);

    player.speed =
      player.vx * Math.sin(player.heading) +
      player.vz * Math.cos(player.heading);
    player.slip =
      -player.vx * Math.cos(player.heading) +
      player.vz * Math.sin(player.heading);
    if (player.drifting && Math.abs(player.slip) > 3) {
      player.nitro = clamp(player.nitro + 0.11 * dt, 0, 1);
      if (player.finishTime === null)
        this.driftScore += Math.abs(player.slip) * dt * 10;
    }
  }

  /** Updates lap distance and keeps the player between the barriers. */
  private trackPlayer(dt: number) {
    const { player, path } = this;
    player.index = nearestIndex(path, player.x, player.z, player.index);
    const i = player.index;
    const dx = player.x - path.x[i];
    const dz = player.z - path.z[i];
    const along = dx * path.tx[i] + dz * path.tz[i];
    const distance = i * path.spacing + along;
    const moved =
      wrap(
        distance - wrap(player.progress, path.length) + path.length / 2,
        path.length,
      ) -
      path.length / 2;
    player.progress += moved;

    const point = samplePath(path, player.progress, this.point);
    const rightX = -Math.cos(point.heading);
    const rightZ = Math.sin(point.heading);
    player.offset =
      (player.x - point.x) * rightX + (player.z - point.z) * rightZ;

    const limit = path.halfWidth + SHOULDER_WIDTH - CAR_WIDTH / 2;
    if (Math.abs(player.offset) > limit) {
      const side = Math.sign(player.offset);
      const correction = side * limit - player.offset;
      player.x += rightX * correction;
      player.z += rightZ * correction;
      player.offset = side * limit;

      const outward = (player.vx * rightX + player.vz * rightZ) * side;
      if (outward > 0) {
        const bounce = outward * 1.25;
        player.vx -= rightX * side * bounce;
        player.vz -= rightZ * side * bounce;
        const keep = 1 - Math.min(0.5, outward * 0.018);
        player.vx *= keep;
        player.vz *= keep;
        this.events.wallHit = outward;
        this.events.wallSide = side;
      }
      // Scraping along the wall slows the car and straightens it.
      const drag = Math.exp(-0.5 * dt);
      player.vx *= drag;
      player.vz *= drag;
      const forwardFacing =
        Math.cos(angleDifference(point.heading, player.heading)) > 0;
      const road = forwardFacing ? point.heading : point.heading + Math.PI;
      player.heading +=
        angleDifference(player.heading, road) * (1 - Math.exp(-5 * dt));
    }

    const travel =
      player.vx * Math.sin(point.heading) + player.vz * Math.cos(point.heading);
    this.wrongWay = travel < -4;
    this.settle(player);
  }

  private stepRival(rival: RivalState, dt: number) {
    const { path, player } = this;
    const i =
      Math.floor(wrap(rival.progress + 4, path.length) / path.spacing) %
      path.count;
    const gap = player.progress - rival.progress;
    // Gentle catch-up keeps the pack together without feeling unfair.
    const catchUp =
      gap > 30
        ? 1 + Math.min(0.07, (gap - 30) * 0.0004)
        : 1 - Math.min(0.1, Math.max(0, -gap - 50) * 0.0005);
    let target =
      Math.min(this.rivalSpeeds[i], rival.topSpeed) * rival.pace * catchUp;
    if (rival.finishTime !== null) target *= 0.7;

    const point = samplePath(path, rival.progress, this.point);
    const inside = clamp(point.curvature * 130, -0.5, 0.5);
    let wantedOffset = clamp(inside + rival.lane, -0.75, 0.75) * path.halfWidth;

    for (const other of this.racers) {
      if (other === rival) continue;
      const ahead = other.progress - rival.progress;
      if (ahead < -CAR_LENGTH || ahead > 9 + rival.speed * 0.5) continue;
      const sideGap = other.offset - rival.offset;
      if (Math.abs(sideGap) > CAR_WIDTH * 1.5) continue;
      const room = path.halfWidth - CAR_WIDTH;
      const direction =
        other.offset > room * 0.3
          ? -1
          : other.offset < -room * 0.3
            ? 1
            : sideGap > 0
              ? -1
              : 1;
      wantedOffset = clamp(
        other.offset + direction * CAR_WIDTH * 1.7,
        -room,
        room,
      );
      if (ahead > 0 && ahead < CAR_LENGTH * 1.8)
        target = Math.min(target, Math.max(other.speed - 1, 6));
      break;
    }

    rival.braking = target < rival.speed - 1.5;
    if (rival.braking) rival.speed = Math.max(target, rival.speed - 30 * dt);
    else {
      const push =
        rival.acceleration * (1 - (rival.speed / (rival.topSpeed * 1.1)) ** 2);
      rival.speed = Math.min(target, rival.speed + Math.max(1, push) * dt);
    }
    rival.nitroActive = !rival.braking && gap > 45 && rival.speed > 45;

    const sideSpeed = clamp(
      (wantedOffset - rival.offset) * 1.6,
      -Math.min(7, rival.speed * 0.2),
      Math.min(7, rival.speed * 0.2),
    );
    rival.slip = approach(rival.slip, sideSpeed, 5, dt);
    rival.offset += rival.slip * dt;
    // The inside of a corner is a shorter path than the centre line.
    rival.progress +=
      (rival.speed * dt) /
      (1 - clamp(point.curvature * rival.offset, -0.4, 0.4));
    this.placeRival(rival, dt);
  }

  private placeRival(rival: RivalState, dt: number) {
    const limit = this.path.halfWidth - CAR_WIDTH / 2;
    rival.offset = clamp(rival.offset, -limit, limit);
    const point = samplePath(this.path, rival.progress, this.point);
    rival.x = point.x - Math.cos(point.heading) * rival.offset;
    rival.z = point.z + Math.sin(point.heading) * rival.offset;
    rival.heading =
      point.heading - Math.atan2(rival.slip, Math.max(12, rival.speed));
    rival.steer = approach(
      rival.steer,
      clamp(point.curvature * 40 + rival.slip * 0.05, -1, 1),
      6,
      dt,
    );
    this.settle(rival);
  }

  private resolveCarContacts() {
    const { player } = this;
    for (const rival of this.rivals) {
      const ahead = rival.progress - player.progress;
      const sideGap = rival.offset - player.offset;
      const overlapLong = CAR_LENGTH - Math.abs(ahead);
      const overlapSide = CAR_WIDTH - Math.abs(sideGap);
      if (overlapLong <= 0 || overlapSide <= 0) continue;

      const point = samplePath(this.path, player.progress, this.point);
      const forwardX = Math.sin(point.heading);
      const forwardZ = Math.cos(point.heading);
      const rightX = -forwardZ;
      const rightZ = forwardX;

      if (overlapSide < overlapLong * 0.6) {
        const side = Math.sign(sideGap) || 1;
        const closing =
          (player.vx * rightX + player.vz * rightZ - rival.slip) * side;
        player.x -= rightX * side * overlapSide * 0.5;
        player.z -= rightZ * side * overlapSide * 0.5;
        rival.offset += side * overlapSide * 0.5;
        if (closing > 0) {
          player.vx -= rightX * side * closing * 0.8;
          player.vz -= rightZ * side * closing * 0.8;
          rival.slip += side * closing * 0.6;
          this.events.carHit = Math.max(this.events.carHit, closing);
        }
      } else {
        const direction = Math.sign(ahead) || 1;
        const playerSpeed = player.vx * forwardX + player.vz * forwardZ;
        const closing = (playerSpeed - rival.speed) * direction;
        player.x -= forwardX * direction * overlapLong * 0.5;
        player.z -= forwardZ * direction * overlapLong * 0.5;
        rival.progress += direction * overlapLong * 0.5;
        if (closing > 0) {
          player.vx -= forwardX * direction * closing * 0.7;
          player.vz -= forwardZ * direction * closing * 0.7;
          rival.speed = Math.max(0, rival.speed + direction * closing * 0.5);
          this.events.carHit = Math.max(this.events.carHit, closing);
        }
      }
      this.trackPlayer(0);
      this.placeRival(rival, 0);
    }
  }

  private updateLaps() {
    for (const racer of this.racers) {
      if (racer.finishTime === null && racer.progress >= this.raceDistance)
        racer.finishTime = this.time;
    }
    const laps = Math.floor(this.player.progress / this.path.length);
    if (laps > this.lapsDone && this.lapsDone < this.track.laps) {
      this.lapsDone = laps;
      this.lapTimes.push(this.time - this.lapStart);
      this.lapStart = this.time;
      this.events.lapCompleted = true;
    }
  }
}

import type { NavPoint } from "./nav";
import { eyeOf } from "./player";
import type { Simulation } from "./simulation";
import type { Soldier, SoldierMode } from "./state";
import { ROLES, WEAPONS } from "./weapons";

const LOOK_EVERY = 0.12;
const FORGET_AFTER = 5;

export function angleTo(from: number, to: number) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

function turn(current: number, target: number, amount: number) {
  const gap = angleTo(current, target);
  return current + Math.max(-amount, Math.min(amount, gap));
}

export function eyeHeight(soldier: Soldier) {
  return 1.64 - soldier.crouch * 0.52;
}

export function setMode(soldier: Soldier, mode: SoldierMode) {
  if (soldier.mode === mode) return;
  soldier.mode = mode;
  soldier.modeTime = 0;
  soldier.path = [];
  soldier.pathAt = 0;
  soldier.goal = null;
  soldier.tacticTime = 0;
  soldier.searchPoints = [];
  soldier.running = false;
  if (mode !== "combat") soldier.wantCrouch = false;
}

/** Tells a soldier roughly where trouble is. */
export function alertSoldier(
  sim: Simulation,
  soldier: Soldier,
  at: NavPoint,
  level: "noise" | "danger",
) {
  if (soldier.mode === "dead" || soldier.mode === "combat") {
    if (soldier.mode === "combat" && !soldier.seesPlayer && level === "danger")
      soldier.lastKnown = { ...at, time: sim.time };
    return;
  }
  soldier.lastKnown = { ...at, time: sim.time };
  if (level === "danger") {
    soldier.wary = true;
    soldier.awareness = Math.max(soldier.awareness, 0.7);
    if (soldier.mode !== "alarm") setMode(soldier, "search");
  } else if (soldier.mode === "post" || soldier.mode === "curious") {
    soldier.awareness = Math.max(soldier.awareness, 0.42);
    if (soldier.mode === "post") {
      setMode(soldier, "curious");
      if (soldier.shoutIn <= 0) {
        soldier.shoutIn = 6;
        voice(sim, soldier, "curious");
      }
    }
  }
}

function voice(
  sim: Simulation,
  soldier: Soldier,
  line: Parameters<Simulation["say"]>[1],
) {
  sim.say(soldier, line);
}

/** Share of the player's body in view, from 0 to 1. */
function exposure(sim: Simulation, soldier: Soldier) {
  const { player, world } = sim;
  const eye = eyeOf(player);
  const y = soldier.y + eyeHeight(soldier);
  let seen = 0;
  if (world.clear(soldier.x, y, soldier.z, eye.x, eye.y + 0.05, eye.z))
    seen += 0.45;
  if (
    world.clear(
      soldier.x,
      y,
      soldier.z,
      player.x,
      player.y + player.height * 0.55,
      player.z,
    )
  )
    seen += 0.4;
  if (world.clear(soldier.x, y, soldier.z, player.x, player.y + 0.15, player.z))
    seen += 0.15;
  return seen;
}

function look(sim: Simulation, soldier: Soldier) {
  const { player, difficulty, env } = sim;
  const role = ROLES[soldier.role];
  const dx = player.x - soldier.x;
  const dz = player.z - soldier.z;
  const dy = player.y - soldier.y;
  const distance = Math.hypot(dx, dz, dy);
  const alert =
    soldier.mode === "combat" ||
    soldier.mode === "search" ||
    soldier.mode === "alarm";
  const weather = { clear: 1, mist: 0.82, rain: 0.8, storm: 0.66, snow: 0.8 }[
    env.weather
  ];
  const lit = Math.max(player.light, 0.14);
  const range =
    (alert ? 85 : 62) *
    role.sight *
    difficulty.sightRange *
    weather *
    (0.3 + 0.7 * lit);
  soldier.seesPlayer = false;
  if (!player.alive || distance > range) return 0;
  const angle = Math.abs(angleTo(soldier.yaw, Math.atan2(dx, dz)));
  const edge = alert ? 1.75 : 1.25;
  if (angle > edge && distance > 1.6) return 0;
  const seen = exposure(sim, soldier);
  if (seen === 0) return 0;

  const speed = Math.hypot(player.vx, player.vz);
  let rate = 3.1 * difficulty.detection * (0.35 + 0.65 * seen);
  rate *= { stand: 1, crouch: 0.62, prone: 0.34 }[player.stance];
  rate *= speed > 4.5 ? 1.5 : speed > 0.4 ? 1 : 0.72;
  rate *= Math.max(0.04, 1 - distance / range) ** 1.35;
  rate *= angle < 0.55 ? 1 : 0.5;
  rate *= sim.concealment;
  if (soldier.wary) rate *= 1.4;
  if (distance < 5) rate *= 3;
  if (alert) rate *= 4;
  soldier.seesPlayer = soldier.awareness >= 1 || rate > 2.4;
  return rate;
}

function requestPath(
  sim: Simulation,
  soldier: Soldier,
  goal: NavPoint,
  running: boolean,
) {
  soldier.running = running;
  if (
    soldier.goal &&
    Math.hypot(soldier.goal.x - goal.x, soldier.goal.z - goal.z) < 0.6 &&
    soldier.path.length
  )
    return true;
  if (soldier.repath > 0 || !sim.takePathTicket()) return false;
  soldier.repath = 0.5;
  const path = sim.nav.findPath(soldier, goal);
  if (!path) {
    soldier.goal = null;
    soldier.path = [];
    return false;
  }
  soldier.goal = goal;
  soldier.path = path;
  soldier.pathAt = 0;
  return true;
}

function arrived(soldier: Soldier) {
  return soldier.pathAt >= soldier.path.length;
}

/** Walks along the current path. Returns the direction of travel, or null. */
function walk(sim: Simulation, soldier: Soldier, dt: number) {
  const role = ROLES[soldier.role];
  if (arrived(soldier) || soldier.flinch > 0.25) {
    soldier.speed += (0 - soldier.speed) * Math.min(1, dt * 9);
    return null;
  }
  const next = soldier.path[soldier.pathAt];
  const dx = next.x - soldier.x;
  const dz = next.z - soldier.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 0.3) {
    soldier.pathAt += 1;
    return arrived(soldier) ? null : Math.atan2(dx, dz);
  }
  sim.openDoorsFor(soldier, dx / distance, dz / distance);
  const hurt = soldier.health < ROLES[soldier.role].health * 0.35 ? 0.72 : 1;
  let pace =
    soldier.mode === "post"
      ? 1.35
      : soldier.running
        ? 4.1
        : soldier.mode === "combat"
          ? 2.2
          : 1.9;
  if (soldier.crouch > 0.5 && !soldier.running) pace = Math.min(pace, 1.5);
  pace *= role.speed * hurt;
  soldier.speed += (pace - soldier.speed) * Math.min(1, dt * 6);
  const heading = Math.atan2(dx, dz);
  const body = {
    x: soldier.x,
    y: soldier.y,
    z: soldier.z,
    radius: 0.26,
    height: 1.6,
  };
  const step = Math.min(soldier.speed * dt, distance);
  let mx = (dx / distance) * step;
  let mz = (dz / distance) * step;
  // Soldiers walk around each other.
  for (const other of sim.soldiers) {
    if (other === soldier || other.mode === "dead") continue;
    const ox = soldier.x - other.x;
    const oz = soldier.z - other.z;
    const gap = Math.hypot(ox, oz);
    if (gap < 0.8 && gap > 0.01 && Math.abs(other.y - soldier.y) < 1) {
      mx += (ox / gap - oz / gap) * dt * 0.9;
      mz += (oz / gap + ox / gap) * dt * 0.9;
    }
  }
  sim.world.slide(body, mx, mz, 0.55);
  const moved = Math.hypot(body.x - soldier.x, body.z - soldier.z);
  soldier.x = body.x;
  soldier.z = body.z;
  const support = sim.world.supportAt(
    soldier.x,
    soldier.z,
    0.2,
    soldier.y + 0.62,
  );
  if (support.y > -1e6)
    soldier.y += (support.y - soldier.y) * Math.min(1, dt * 12);
  soldier.moveYaw = heading;
  if (moved < step * 0.35) {
    soldier.stuck += dt;
    if (soldier.stuck > 0.9) {
      soldier.stuck = 0;
      soldier.path = [];
      soldier.goal = null;
      soldier.repath = 0;
    }
  } else soldier.stuck = 0;
  return heading;
}

function post(sim: Simulation, soldier: Soldier, dt: number) {
  const { spawn } = soldier;
  if (soldier.wait > 0) {
    soldier.wait -= dt;
    soldier.scan += dt;
    const base = spawn.patrol ? soldier.moveYaw : spawn.yaw;
    soldier.yaw = turn(
      soldier.yaw,
      base + Math.sin(soldier.scan * 0.55) * 0.85,
      dt * 1.3,
    );
    soldier.speed *= 1 - Math.min(1, dt * 8);
    return;
  }
  if (!spawn.patrol) {
    const home = { x: spawn.x, y: spawn.y ?? soldier.y, z: spawn.z };
    if (
      !spawn.fixed &&
      Math.hypot(home.x - soldier.x, home.z - soldier.z) > 0.7
    ) {
      if (requestPath(sim, soldier, home, false)) {
        const heading = walk(sim, soldier, dt);
        if (heading !== null) soldier.yaw = turn(soldier.yaw, heading, dt * 4);
        return;
      }
    }
    soldier.wait = 5 + sim.random() * 5;
    return;
  }
  const target = spawn.patrol[soldier.patrolAt % spawn.patrol.length];
  if (Math.hypot(target.x - soldier.x, target.z - soldier.z) < 0.8) {
    soldier.patrolAt = (soldier.patrolAt + 1) % spawn.patrol.length;
    soldier.wait = target.wait ?? 0.05;
    soldier.goal = null;
    return;
  }
  const y = target.y ?? soldier.y;
  if (!requestPath(sim, soldier, { x: target.x, y, z: target.z }, false)) {
    if (soldier.repath <= 0) {
      soldier.wait = 1;
      soldier.patrolAt += 1;
    }
    return;
  }
  const heading = walk(sim, soldier, dt);
  if (heading !== null) {
    soldier.scan += dt;
    soldier.yaw = turn(
      soldier.yaw,
      heading + Math.sin(soldier.scan * 0.8) * 0.32,
      dt * 3.4,
    );
  }
}

function lookAt(
  soldier: Soldier,
  at: { x: number; y: number; z: number },
  dt: number,
  speed: number,
) {
  const dx = at.x - soldier.x;
  const dz = at.z - soldier.z;
  soldier.yaw = turn(soldier.yaw, Math.atan2(dx, dz), dt * speed);
  const pitch = Math.atan2(
    at.y - (soldier.y + eyeHeight(soldier)),
    Math.hypot(dx, dz),
  );
  soldier.pitch +=
    (Math.max(-0.9, Math.min(0.9, pitch)) - soldier.pitch) *
    Math.min(1, dt * 7);
}

function curious(sim: Simulation, soldier: Soldier, dt: number) {
  soldier.speed *= 1 - Math.min(1, dt * 8);
  if (soldier.lastKnown)
    lookAt(
      soldier,
      { ...soldier.lastKnown, y: soldier.lastKnown.y + 1.2 },
      dt,
      3,
    );
  if (
    soldier.modeTime > 1.7 &&
    soldier.awareness > 0.4 &&
    !soldier.spawn.fixed &&
    soldier.lastKnown
  ) {
    setMode(soldier, "investigate");
    return;
  }
  if (soldier.modeTime > 5) {
    setMode(soldier, "post");
    voice(sim, soldier, "allclear");
  }
}

function investigate(sim: Simulation, soldier: Soldier, dt: number) {
  if (!soldier.lastKnown || soldier.modeTime > 40) {
    setMode(soldier, "post");
    return;
  }
  if (
    soldier.path.length === 0 &&
    !requestPath(sim, soldier, soldier.lastKnown, false)
  ) {
    lookAt(soldier, soldier.lastKnown, dt, 3);
    if (soldier.modeTime > 6) setMode(soldier, "post");
    return;
  }
  const heading = walk(sim, soldier, dt);
  if (heading !== null) soldier.yaw = turn(soldier.yaw, heading, dt * 4);
  else setMode(soldier, "search");
}

function search(sim: Simulation, soldier: Soldier, dt: number) {
  const calm = soldier.modeTime > (sim.alarm.active ? 60 : 24);
  if (calm) {
    voice(sim, soldier, "lost");
    soldier.awareness = 0;
    soldier.lastKnown = null;
    setMode(soldier, "post");
    return;
  }
  if (soldier.spawn.fixed) {
    soldier.scan += dt;
    const base = soldier.lastKnown
      ? Math.atan2(
          soldier.lastKnown.x - soldier.x,
          soldier.lastKnown.z - soldier.z,
        )
      : soldier.spawn.yaw;
    soldier.yaw = turn(
      soldier.yaw,
      base + Math.sin(soldier.scan * 1.1) * 0.8,
      dt * 2.2,
    );
    return;
  }
  if (soldier.wait > 0) {
    soldier.wait -= dt;
    soldier.scan += dt * 1.6;
    soldier.yaw += Math.sin(soldier.scan) * dt * 1.5;
    soldier.speed *= 1 - Math.min(1, dt * 8);
    return;
  }
  if (arrived(soldier)) {
    if (!soldier.searchPoints.length) {
      const centre = soldier.lastKnown ?? soldier;
      const first = soldier.modeTime < 1.5;
      soldier.searchPoints = [
        ...(first && soldier.lastKnown ? [{ ...soldier.lastKnown }] : []),
        ...sim.nav.around(centre.x, centre.y, centre.z, 3, 17, 4, sim.random),
      ];
    }
    const next = soldier.searchPoints[0];
    if (next && requestPath(sim, soldier, next, soldier.modeTime < 8)) {
      soldier.searchPoints.shift();
    } else if (soldier.repath <= 0.02 || !next) {
      soldier.searchPoints.shift();
      soldier.wait = 0.4;
    }
    return;
  }
  const heading = walk(sim, soldier, dt);
  if (heading !== null)
    soldier.yaw = turn(
      soldier.yaw,
      heading + Math.sin(soldier.modeTime * 1.7) * 0.5,
      dt * 4,
    );
  if (arrived(soldier)) soldier.wait = 1 + sim.random() * 1.6;
}

function runToAlarm(sim: Simulation, soldier: Soldier, dt: number) {
  const panel = sim.interactives.find((entry) => entry.id === soldier.alarmId);
  if (!panel || sim.alarm.active) {
    setMode(soldier, "search");
    return;
  }
  const stand = {
    x: panel.x + Math.sin(panel.yaw) * 0.7,
    y: panel.y - 1.2,
    z: panel.z + Math.cos(panel.yaw) * 0.7,
  };
  if (Math.hypot(panel.x - soldier.x, panel.z - soldier.z) < 1.3) {
    soldier.speed = 0;
    soldier.yaw = turn(
      soldier.yaw,
      Math.atan2(panel.x - soldier.x, panel.z - soldier.z),
      dt * 7,
    );
    soldier.wait += dt;
    if (soldier.wait > 0.9) {
      sim.raiseAlarm(soldier.lastKnown ?? soldier);
      setMode(soldier, "search");
    }
    return;
  }
  soldier.wait = 0;
  if (!soldier.path.length && !requestPath(sim, soldier, stand, true)) {
    if (soldier.modeTime > 3) setMode(soldier, "search");
    return;
  }
  const heading = walk(sim, soldier, dt);
  if (heading !== null) soldier.yaw = turn(soldier.yaw, heading, dt * 7);
}

/** Looks for a nearby place where crouching hides the soldier but standing can shoot. */
function findCover(sim: Simulation, soldier: Soldier) {
  const threat = soldier.lastKnown;
  if (!threat) return null;
  const { world } = sim;
  let best: NavPoint | null = null;
  let bestScore = -Infinity;
  const eyeY = threat.y + 1.5;
  for (const point of sim.nav.around(
    soldier.x,
    soldier.y,
    soldier.z,
    1,
    13,
    16,
    sim.random,
  )) {
    const toThreat = Math.hypot(point.x - threat.x, point.z - threat.z);
    if (toThreat < 6 || Math.abs(point.y - soldier.y) > 2) continue;
    if (
      world.clear(
        threat.x,
        eyeY,
        threat.z,
        point.x,
        point.y + 0.75,
        point.z,
        "bullets",
      )
    )
      continue;
    const peek = world.clear(
      threat.x,
      eyeY,
      threat.z,
      point.x,
      point.y + 1.6,
      point.z,
      "bullets",
    );
    const crowded = sim.soldiers.some(
      (other) =>
        other !== soldier &&
        other.mode === "combat" &&
        other.goal &&
        Math.hypot(other.goal.x - point.x, other.goal.z - point.z) < 1.8,
    );
    const score =
      (peek ? 9 : 2) -
      Math.hypot(point.x - soldier.x, point.z - soldier.z) * 0.7 -
      Math.abs(toThreat - 18) * 0.12 -
      (crowded ? 8 : 0) +
      sim.random() * 2;
    if (score > bestScore) {
      bestScore = score;
      best = point;
    }
  }
  return best;
}

function chooseTactic(sim: Simulation, soldier: Soldier) {
  const role = ROLES[soldier.role];
  soldier.tacticTime = 2.6 + sim.random() * 3;
  soldier.goal = null;
  soldier.path = [];
  soldier.running = false;
  const threat = soldier.lastKnown;
  if (soldier.spawn.fixed || !threat) {
    soldier.tactic = "hold";
    return;
  }
  const distance = Math.hypot(threat.x - soldier.x, threat.z - soldier.z);
  const weak = soldier.health < role.health * 0.4;
  const pushers = sim.soldiers.filter(
    (other) =>
      other !== soldier &&
      other.mode === "combat" &&
      (other.tactic === "push" || other.tactic === "flank"),
  ).length;
  const roll = sim.random();
  if (!weak && pushers < 2 && roll < role.nerve) {
    soldier.tactic =
      pushers === 1 || roll < role.nerve * 0.45 ? "flank" : "push";
    const angle = Math.atan2(soldier.x - threat.x, soldier.z - threat.z);
    const side = soldier.id % 2 ? 1 : -1;
    const bend =
      soldier.tactic === "flank"
        ? side * (0.9 + sim.random() * 0.6)
        : (sim.random() - 0.5) * 0.7;
    const reach = soldier.role === "heavy" ? 5 : Math.max(7, distance * 0.55);
    const node = sim.nav.nearest(
      threat.x + Math.sin(angle + bend) * reach,
      threat.y,
      threat.z + Math.cos(angle + bend) * reach,
      5,
    );
    if (
      node >= 0 &&
      requestPath(sim, soldier, sim.nav.point(node), distance > 14)
    )
      return;
  }
  const cover = findCover(sim, soldier);
  if (cover && requestPath(sim, soldier, cover, true)) {
    soldier.tactic = weak ? "retreat" : "cover";
    soldier.tacticTime = 5 + sim.random() * 4;
    return;
  }
  soldier.tactic = "hold";
}

function mateInLine(
  sim: Simulation,
  soldier: Soldier,
  target: { x: number; z: number },
  distance: number,
) {
  const dx = (target.x - soldier.x) / (distance || 1);
  const dz = (target.z - soldier.z) / (distance || 1);
  return sim.soldiers.some((mate) => {
    if (mate === soldier || mate.mode === "dead") return false;
    if (Math.abs(mate.y - soldier.y) > 1.6) return false;
    const ox = mate.x - soldier.x;
    const oz = mate.z - soldier.z;
    const along = ox * dx + oz * dz;
    return (
      along > 0.2 && along < distance && Math.abs(ox * dz - oz * dx) < 0.55
    );
  });
}

function shoot(sim: Simulation, soldier: Soldier, dt: number) {
  const spec = WEAPONS[soldier.weapon];
  const role = ROLES[soldier.role];
  const { player, difficulty } = sim;
  soldier.shotIn -= dt;
  if (soldier.reload > 0) {
    soldier.reload -= dt;
    if (soldier.reload <= 0) soldier.ammo = spec.magazine;
    return;
  }
  if (soldier.ammo <= 0) {
    soldier.reload = spec.shells ? 3 : spec.reload + 0.9;
    soldier.burst = 0;
    sim.emit({
      type: "reload",
      weapon: spec.id,
      owner: soldier.id,
      at: { x: soldier.x, y: soldier.y + 1.2, z: soldier.z },
      length: soldier.reload,
    });
    if (soldier.shoutIn <= 0 && sim.random() < 0.5) {
      soldier.shoutIn = 4;
      voice(sim, soldier, "reloading");
    }
    return;
  }
  if (
    !player.alive ||
    soldier.flinch > 0.15 ||
    soldier.react > 0 ||
    soldier.throwing > 0
  )
    return;
  const recent = soldier.unseenFor < 1.2 && soldier.lastKnown;
  if (!soldier.seesPlayer && !recent) return;
  const target = soldier.seesPlayer ? player : (soldier.lastKnown as NavPoint);
  const facing = Math.abs(
    angleTo(
      soldier.yaw,
      Math.atan2(target.x - soldier.x, target.z - soldier.z),
    ),
  );
  if (facing > 0.2 || soldier.shotIn > 0) return;
  if (soldier.running && soldier.speed > 3) return;
  const distance = Math.hypot(target.x - soldier.x, target.z - soldier.z);
  if (mateInLine(sim, soldier, target, distance)) {
    // Waits, and soon picks a new spot with a free line.
    soldier.shotIn = 0.25;
    soldier.tacticTime -= 0.5;
    return;
  }
  if (soldier.burst <= 0) {
    if (!sim.mayShoot(soldier)) {
      soldier.shotIn = 0.3;
      return;
    }
    const automatic = spec.modes[0] === "auto";
    soldier.burst = automatic
      ? 2 + Math.floor(sim.random() * (distance < 14 ? 6 : 3))
      : 1;
  }
  const speed = Math.hypot(player.vx, player.vz);
  // Aim improves the longer the target stays in view.
  const settle = 1 + 1.7 * Math.exp(-soldier.seenFor * 0.75);
  const error =
    1.25 *
    role.spread *
    difficulty.spread *
    settle *
    (1 + speed * 0.13) *
    (soldier.speed > 0.6 ? 1.5 : 1) *
    (soldier.seesPlayer ? 1 : 2.2) *
    (soldier.flinch > 0 ? 2 : 1) *
    (player.stance === "prone" ? 1.25 : 1);
  sim.shotAt.set(soldier.id, sim.time);
  sim.fireFromSoldier(soldier, error);
  soldier.ammo -= 1;
  soldier.burst -= 1;
  soldier.shotIn =
    soldier.burst > 0
      ? 60 / Math.min(spec.rate, 700)
      : Math.max(
          60 / spec.rate,
          (0.45 + sim.random() * 0.75 + distance * 0.008) * difficulty.pause,
        );
}

function combat(sim: Simulation, soldier: Soldier, dt: number) {
  const { player } = sim;
  soldier.tacticTime -= dt;
  soldier.react = Math.max(0, soldier.react - dt);
  if (soldier.seesPlayer) {
    soldier.lastKnown = {
      x: player.x,
      y: player.y,
      z: player.z,
      time: sim.time,
    };
    soldier.unseenFor = 0;
    soldier.seenFor += dt;
  } else {
    soldier.unseenFor += dt;
    soldier.seenFor = Math.max(0, soldier.seenFor - dt * 0.6);
  }
  if (
    soldier.unseenFor > FORGET_AFTER + (soldier.spawn.fixed ? 4 : 0) ||
    !player.alive
  ) {
    if (soldier.shoutIn <= 0) {
      soldier.shoutIn = 5;
      voice(sim, soldier, "search");
    }
    setMode(soldier, "search");
    return;
  }
  if (soldier.throwing > 0) {
    soldier.throwing -= dt;
    soldier.speed *= 1 - Math.min(1, dt * 8);
    if (soldier.lastKnown) lookAt(soldier, soldier.lastKnown, dt, 6);
    if (soldier.throwing <= 0 && soldier.lastKnown)
      sim.throwFrom(soldier, soldier.lastKnown);
    return;
  }
  if (
    soldier.tacticTime <= 0 ||
    (soldier.tactic !== "hold" && soldier.stuck > 0.8)
  )
    chooseTactic(sim, soldier);

  const moving = !arrived(soldier);
  if (moving) {
    soldier.wantCrouch = false;
    const heading = walk(sim, soldier, dt);
    if (soldier.running && !soldier.seesPlayer && heading !== null)
      soldier.yaw = turn(soldier.yaw, heading, dt * 7);
    else if (soldier.lastKnown)
      lookAt(
        soldier,
        { ...soldier.lastKnown, y: soldier.lastKnown.y + 1.1 },
        dt,
        6,
      );
  } else {
    soldier.speed *= 1 - Math.min(1, dt * 9);
    if (soldier.lastKnown)
      lookAt(
        soldier,
        { ...soldier.lastKnown, y: soldier.lastKnown.y + player.height * 0.6 },
        dt,
        5.5,
      );
    if (soldier.tactic === "cover" || soldier.tactic === "retreat") {
      // Duck to reload and between bursts, then come up to shoot.
      const cycle = (sim.time + soldier.id * 0.73) % 3.6;
      soldier.wantCrouch =
        soldier.reload > 0 || soldier.flinch > 0 || cycle > 2.2;
    } else {
      soldier.wantCrouch =
        soldier.reload > 0 ||
        (soldier.tactic === "hold" &&
          !soldier.spawn.fixed &&
          soldier.id % 2 === 0);
    }
  }
  shoot(sim, soldier, dt);

  const role = ROLES[soldier.role];
  soldier.grenadeIn -= dt;
  if (
    soldier.grenadeIn <= 0 &&
    soldier.lastKnown &&
    soldier.unseenFor > 1.6 &&
    !soldier.spawn.fixed &&
    sim.grenades.length === 0
  ) {
    soldier.grenadeIn = 7 + sim.random() * 8;
    const distance = Math.hypot(
      soldier.lastKnown.x - soldier.x,
      soldier.lastKnown.z - soldier.z,
    );
    const outdoors =
      sim.world.ceilingAt(soldier.x, soldier.z, 0.2, soldier.y + 1.7) >
      soldier.y + 6;
    const { x, z } = soldier.lastKnown;
    const mateNear = sim.soldiers.some(
      (mate) => mate.mode !== "dead" && Math.hypot(mate.x - x, mate.z - z) < 8,
    );
    if (
      distance > 9 &&
      distance < 30 &&
      outdoors &&
      !mateNear &&
      sim.random() < role.grenades * sim.difficulty.grenades
    ) {
      soldier.throwing = 0.9;
      voice(sim, soldier, "grenade");
    }
  }
}

/** First moment a soldier is sure about the player. */
function enterCombat(sim: Simulation, soldier: Soldier) {
  const surprised = soldier.mode === "post" || soldier.mode === "curious";
  setMode(soldier, "combat");
  soldier.awareness = 1;
  soldier.wary = true;
  soldier.seenFor = 0;
  soldier.unseenFor = 0;
  soldier.react =
    sim.difficulty.reaction *
    (surprised ? 1 : 0.55) *
    (0.8 + sim.random() * 0.5);
  soldier.lastKnown = {
    x: sim.player.x,
    y: sim.player.y,
    z: sim.player.z,
    time: sim.time,
  };
  soldier.tactic = "hold";
  soldier.tacticTime = 0.5 + sim.random() * 0.8;
  soldier.grenadeIn = 5 + sim.random() * 6;
  sim.spotted(soldier);
  soldier.shoutIn = 3;
  voice(sim, soldier, "contact");
  // The shout reaches friends nearby after a moment.
  sim.later(0.7, () => {
    if (soldier.mode === "dead") return;
    for (const other of sim.soldiers) {
      if (other === soldier || other.mode === "dead" || !soldier.lastKnown)
        continue;
      const distance = Math.hypot(other.x - soldier.x, other.z - soldier.z);
      if (distance < sim.difficulty.shout)
        alertSoldier(sim, other, soldier.lastKnown, "danger");
    }
  });
  // One soldier runs for the alarm while the others keep fighting.
  if (
    !sim.alarm.active &&
    !sim.soldiers.some((other) => other.mode === "alarm")
  ) {
    let best = 48;
    let runner: Soldier | null = null;
    let panelId: string | null = null;
    for (const panel of sim.interactives) {
      if (panel.kind !== "alarm" || panel.used) continue;
      for (const other of sim.soldiers) {
        if (
          other.mode === "dead" ||
          other.spawn.fixed ||
          Math.hypot(other.x - soldier.x, other.z - soldier.z) >
            sim.difficulty.shout
        )
          continue;
        const distance =
          Math.hypot(other.x - panel.x, other.z - panel.z) +
          (other === soldier ? 16 : 0);
        if (distance < best) {
          best = distance;
          runner = other;
          panelId = panel.id;
        }
      }
    }
    if (runner && panelId) {
      const chosen: Soldier = runner;
      const id = panelId;
      const from = soldier.lastKnown;
      sim.later(chosen === soldier ? 2.5 : 1.1, () => {
        if (chosen.mode === "dead" || sim.alarm.active) return;
        chosen.lastKnown = from;
        setMode(chosen, "alarm");
        chosen.alarmId = id;
        voice(sim, chosen, "backup");
      });
    }
  }
}

function noticeBodies(sim: Simulation, soldier: Soldier) {
  for (const body of sim.soldiers) {
    if (body.mode !== "dead" || body.found || body.deadFor < 1) continue;
    const dx = body.x - soldier.x;
    const dz = body.z - soldier.z;
    const distance = Math.hypot(dx, dz);
    if (
      distance > 20 * (0.45 + 0.55 * sim.env.daylight) ||
      Math.abs(body.y - soldier.y) > 3
    )
      continue;
    if (Math.abs(angleTo(soldier.yaw, Math.atan2(dx, dz))) > 1) continue;
    if (
      !sim.world.clear(
        soldier.x,
        soldier.y + 1.6,
        soldier.z,
        body.x,
        body.y + 0.3,
        body.z,
      )
    )
      continue;
    body.found = true;
    voice(sim, soldier, "body");
    for (const other of sim.soldiers)
      if (Math.hypot(other.x - soldier.x, other.z - soldier.z) < 24)
        alertSoldier(sim, other, { x: body.x, y: body.y, z: body.z }, "danger");
    return;
  }
}

export function updateSoldier(sim: Simulation, soldier: Soldier, dt: number) {
  if (soldier.mode === "dead") {
    soldier.deadFor += dt;
    const support = sim.world.supportAt(
      soldier.x,
      soldier.z,
      0.15,
      soldier.y + 0.4,
    );
    if (support.y > -1e6 && support.y < soldier.y - 0.01)
      soldier.y = Math.max(support.y, soldier.y - dt * 7);
    soldier.speed = 0;
    return;
  }
  soldier.modeTime += dt;
  soldier.flinch = Math.max(0, soldier.flinch - dt);
  soldier.shoutIn = Math.max(0, soldier.shoutIn - dt);
  soldier.repath = Math.max(0, soldier.repath - dt);
  soldier.crouch +=
    ((soldier.wantCrouch ? 1 : 0) - soldier.crouch) * Math.min(1, dt * 7);
  soldier.nextLook -= dt;
  if (soldier.nextLook <= 0) {
    const elapsed = LOOK_EVERY - soldier.nextLook;
    soldier.nextLook = LOOK_EVERY;
    const rate = look(sim, soldier);
    if (rate > 0) {
      soldier.awareness = Math.min(1, soldier.awareness + rate * elapsed);
      if (soldier.mode !== "combat") {
        if (soldier.awareness >= 1) enterCombat(sim, soldier);
        else if (soldier.awareness > 0.38 && soldier.mode === "post")
          alertSoldier(
            sim,
            soldier,
            { x: sim.player.x, y: sim.player.y, z: sim.player.z },
            "noise",
          );
        else if (soldier.mode === "curious")
          soldier.lastKnown = {
            x: sim.player.x,
            y: sim.player.y,
            z: sim.player.z,
            time: sim.time,
          };
      }
    } else if (soldier.mode !== "combat")
      soldier.awareness = Math.max(
        0,
        soldier.awareness - elapsed * (soldier.mode === "post" ? 0.22 : 0.06),
      );
    if (soldier.mode !== "combat" && soldier.mode !== "alarm")
      noticeBodies(sim, soldier);
  }
  if (soldier.mode !== "combat" && soldier.mode !== "curious")
    soldier.pitch *= 1 - Math.min(1, dt * 4);
  switch (soldier.mode) {
    case "post":
      post(sim, soldier, dt);
      break;
    case "curious":
      curious(sim, soldier, dt);
      break;
    case "investigate":
      investigate(sim, soldier, dt);
      break;
    case "search":
      search(sim, soldier, dt);
      break;
    case "alarm":
      runToAlarm(sim, soldier, dt);
      break;
    case "combat":
      combat(sim, soldier, dt);
      break;
  }
}

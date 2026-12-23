import type { SoldierRole, SoldierSpawn } from "../level";
import type { LevelBuilder } from "../builder";
import type { Simulation } from "../simulation";

type Spot = { x: number; z: number };

/** Calls the helicopter when the player comes near, and ends the mission when they board. */
export function helicopterExit(
  sim: Simulation,
  at: Spot,
  options: {
    id: string;
    reason: string;
    near?: number;
    ready?: boolean;
    line?: string;
  },
) {
  if (options.ready === false) return;
  const { player } = sim;
  const distance = Math.hypot(player.x - at.x, player.z - at.z);
  if (!sim.helicopter && distance < (options.near ?? 90)) {
    sim.callHelicopter(at.x, at.z);
    sim.radio(
      options.line ?? "Helicopter inbound. Hold the clearing.",
      "Raven 2",
    );
  }
  const heli = sim.helicopter;
  if (heli?.state !== "landed") return;
  if (Math.hypot(player.x - heli.x, player.z - heli.z) > 4.2) return;
  if (Math.abs(player.y - heli.y) > 3) return;
  const friend = sim.companion;
  if (friend && Math.hypot(friend.x - heli.x, friend.z - heli.z) > 9) return;
  heli.state = "leaving";
  heli.time = 0;
  win(sim, options.id, options.reason);
}

/** Completes the last objective, and the quiet one when no alarm went off. */
export function win(sim: Simulation, id: string, reason: string) {
  if (
    sim.alarm.count === 0 &&
    sim.objectives.some((entry) => entry.id === "quiet")
  )
    sim.complete("quiet");
  sim.complete(id);
  sim.finish(true, reason);
}

export function watchQuiet(sim: Simulation) {
  if (sim.alarm.count > 0) sim.failObjective("quiet");
}

/** Completes an objective when the player reaches a zone. */
export function reach(
  sim: Simulation,
  id: string,
  zone: string,
  line: string,
  checkpoint?: string,
) {
  if (sim.isDone(id) || !sim.inZone(zone)) return;
  sim.complete(id);
  sim.radio(line);
  if (checkpoint) sim.checkpoint(checkpoint);
}

export function allUsed(sim: Simulation, ids: string[]) {
  return ids.every(
    (id) => sim.interactives.find((entry) => entry.id === id)?.used,
  );
}

/** Blows up everything where charges were planted, one after the other. */
export function blast(sim: Simulation, ids: string[], gap = 0.55) {
  sim.charges = sim.charges.filter((charge) => !charge.tag);
  ids.forEach((id, k) => {
    const entry = sim.interactives.find((one) => one.id === id);
    if (entry)
      sim.later(0.05 + k * gap, () =>
        sim.explode({ x: entry.x, y: entry.y, z: entry.z }, 520, 15, -1),
      );
  });
}

/** Runs the timer down and calls `done` once. */
export function runCountdown(sim: Simulation, dt: number, done: () => void) {
  const left = sim.countdown;
  if (left <= 0) return;
  sim.flags.countdown = Math.max(0, left - dt);
  if (Math.floor(left) !== Math.floor(left - dt) && left < 11)
    sim.emit({ type: "beep" });
  if (sim.flags.countdown === 0) done();
}

/** Adds a walking guard. Points are x, z, and seconds to wait. */
export function patrol(
  build: LevelBuilder,
  role: SoldierRole,
  points: Array<[x: number, z: number, wait?: number]>,
  options: Partial<SoldierSpawn> = {},
) {
  const { y } = options;
  build.soldier({
    role,
    x: points[0][0],
    z: points[0][1],
    yaw: 0,
    patrol: points.map(([x, z, wait]) => ({ x, z, y, wait })),
    ...options,
  });
}

/** Adds a guard who stands at a post. */
export function post(
  build: LevelBuilder,
  role: SoldierRole,
  x: number,
  z: number,
  yaw: number,
  options: Partial<SoldierSpawn> = {},
) {
  build.soldier({ role, x, z, yaw, ...options });
}

/** True once everyone with this tag is down. */
export function downed(sim: Simulation, tag: string) {
  return sim.soldiers
    .filter((soldier) => soldier.tag === tag)
    .every((soldier) => soldier.mode === "dead");
}

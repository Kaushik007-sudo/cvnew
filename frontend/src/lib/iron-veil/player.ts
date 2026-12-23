import type { Vec3 } from "./level";
import {
  STANCE_HEIGHT,
  type Player,
  type PlayerInput,
  type Stance,
} from "./state";
import type { Simulation } from "./simulation";
import { WEAPONS, type WeaponId } from "./weapons";
import type { SurfaceKind } from "./world";

export const PLAYER_RADIUS = 0.3;
const STEP_UP = 0.46;
const GRAVITY = 15;
const SPEED = { stand: 3.3, crouch: 1.75, prone: 0.8 } as const;
const SPRINT = 5.7;

export function createPlayer(
  start: { x: number; z: number; yaw: number },
  y: number,
): Player {
  return {
    x: start.x,
    y,
    z: start.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: start.yaw,
    pitch: 0,
    stance: "stand",
    height: STANCE_HEIGHT.stand,
    lean: 0,
    grounded: true,
    ladder: null,
    vault: null,
    health: 100,
    armor: 0,
    medkits: 1,
    stamina: 1,
    healTime: 0,
    weapon: "p9s",
    previousWeapon: "knife",
    weapons: { knife: { magazine: 0, reserve: 0, mode: "semi" } },
    cooldown: 0,
    burst: 0,
    reload: 0,
    reloadLength: 1,
    draw: 0,
    aim: 0,
    bloom: 0,
    recoil: 0,
    recoilSide: 0,
    triggerHeld: false,
    melee: 0,
    throwing: 0,
    keys: [],
    stepDistance: 0,
    surface: "ground",
    light: 1,
    inWater: false,
    alive: true,
    nightVision: false,
    lastHurt: -99,
  };
}

/** Eye position, including the lean to one side. */
export function eyeOf(player: Player): Vec3 {
  const side = player.lean * 0.42;
  return {
    x: player.x - Math.cos(player.yaw) * side,
    y: player.y + player.height - 0.13 - Math.abs(player.lean) * 0.07,
    z: player.z + Math.sin(player.yaw) * side,
  };
}

export function viewDirection(yaw: number, pitch: number): Vec3 {
  const flat = Math.cos(pitch);
  return {
    x: Math.sin(yaw) * flat,
    y: Math.sin(pitch),
    z: Math.cos(yaw) * flat,
  };
}

export function setStance(sim: Simulation, stance: Stance) {
  const { player, world } = sim;
  if (player.ladder !== null || player.vault) return;
  const height = STANCE_HEIGHT[stance];
  if (
    height > player.height &&
    world.overlaps(
      player.x,
      player.y + STEP_UP,
      player.z,
      PLAYER_RADIUS * 0.9,
      height - STEP_UP,
    )
  )
    return;
  player.stance = stance;
}

function surfaceUnder(
  sim: Simulation,
  surface: SurfaceKind | null,
): SurfaceKind {
  if (surface) return surface;
  const { player } = sim;
  return sim.groundSurface(player.x, player.z);
}

export function updatePlayer(sim: Simulation, input: PlayerInput, dt: number) {
  const { player, world } = sim;
  const weapon = WEAPONS[player.weapon];
  const target = STANCE_HEIGHT[player.stance];
  player.height += (target - player.height) * Math.min(1, dt * 9);
  const canLean =
    player.stance !== "prone" && player.ladder === null && !player.vault;
  let lean = canLean ? input.lean : 0;
  if (lean) {
    const eye = eyeOf({ ...player, lean });
    if (!world.clear(player.x, eye.y, player.z, eye.x, eye.y, eye.z, "block"))
      lean = 0;
  }
  player.lean += (lean - player.lean) * Math.min(1, dt * 9);

  if (player.vault) {
    const { vault } = player;
    vault.time += dt;
    const t = Math.min(1, vault.time / vault.length);
    const up = Math.min(1, t * 1.7);
    const across = Math.max(0, (t - 0.35) / 0.65);
    player.x = vault.from.x + (vault.to.x - vault.from.x) * across;
    player.z = vault.from.z + (vault.to.z - vault.from.z) * across;
    player.y = vault.from.y + (vault.to.y - vault.from.y) * up * (2 - up);
    if (t >= 1) {
      player.vault = null;
      player.vy = 0;
    }
    return;
  }

  if (player.ladder !== null) {
    climb(sim, input, dt);
    return;
  }

  const moving = Math.hypot(input.forward, input.right);
  const sprinting =
    input.sprint &&
    input.forward > 0.5 &&
    player.stance === "stand" &&
    player.stamina > 0.02 &&
    player.aim < 0.3 &&
    player.reload <= 0;
  player.stamina = Math.min(
    1,
    Math.max(0, player.stamina + (sprinting && moving ? -dt / 9 : dt / 7)),
  );
  let speed: number = sprinting ? SPRINT : SPEED[player.stance];
  speed *= weapon.weight * (1 - player.aim * 0.42);
  if (input.forward < 0) speed *= 0.8;
  if (player.inWater) speed *= 0.6;
  if (player.healTime > 0) speed *= 0.4;
  const norm = moving > 1 ? 1 / moving : 1;
  const sin = Math.sin(player.yaw);
  const cos = Math.cos(player.yaw);
  const wishX = (sin * input.forward - cos * input.right) * norm * speed;
  const wishZ = (cos * input.forward + sin * input.right) * norm * speed;
  const grip = player.grounded ? (moving ? 11 : 13) : 1.6;
  player.vx += (wishX - player.vx) * Math.min(1, dt * grip);
  player.vz += (wishZ - player.vz) * Math.min(1, dt * grip);

  if (input.jump && player.grounded) {
    if (player.stance === "prone") setStance(sim, "crouch");
    else if (!tryVault(sim) && player.stance === "crouch")
      setStance(sim, "stand");
    else if (!player.vault && player.stamina > 0.08) {
      player.vy = 4.7;
      player.grounded = false;
      player.stamina -= 0.08;
    }
  }
  if (player.vault) return;

  const body = {
    x: player.x,
    y: player.y,
    z: player.z,
    radius: PLAYER_RADIUS,
    height: player.height,
  };
  // Steep ground pushes back.
  if (player.grounded && sim.onTerrain) {
    const ahead = world.terrain.heightAt(
      player.x + player.vx * 0.3,
      player.z + player.vz * 0.3,
    );
    const rise =
      (ahead - player.y) /
      Math.max(0.05, Math.hypot(player.vx, player.vz) * 0.3);
    if (rise > 1.25) {
      player.vx *= 0.12;
      player.vz *= 0.12;
    } else if (rise > 0.5) {
      const slow = 1 - (rise - 0.5) * 0.7;
      player.vx *= slow;
      player.vz *= slow;
    }
  }
  const beforeX = player.x;
  const beforeZ = player.z;
  world.slide(
    body,
    player.vx * dt,
    player.vz * dt,
    player.grounded ? STEP_UP : 0.12,
  );
  player.x = body.x;
  player.z = body.z;
  const travelled = Math.hypot(player.x - beforeX, player.z - beforeZ);
  if (travelled < Math.hypot(player.vx, player.vz) * dt * 0.2) {
    player.vx *= 0.5;
    player.vz *= 0.5;
  }

  player.vy -= GRAVITY * dt;
  const reach = player.grounded ? STEP_UP : 0.05;
  const support = world.supportAt(
    player.x,
    player.z,
    PLAYER_RADIUS * 0.75,
    player.y + reach,
  );
  let next = player.y + player.vy * dt;
  if (player.vy > 0) {
    const ceiling = world.ceilingAt(
      player.x,
      player.z,
      PLAYER_RADIUS,
      player.y + player.height * 0.7,
    );
    if (next + player.height > ceiling - 0.02) {
      next = Math.min(next, ceiling - 0.02 - player.height);
      player.vy = 0;
    }
  }
  const stick = player.grounded && player.vy <= 0 ? 0.5 : 0;
  if (player.vy <= 0 && next <= support.y + stick) {
    if (!player.grounded) {
      const fall = -player.vy;
      sim.emit({ type: "land", loud: Math.min(1, fall / 9) });
      sim.noise(player.x, player.y, player.z, fall > 5 ? 14 : 5, -1);
      if (fall > 10.5) sim.hurtPlayer((fall - 10.5) * 14, player.yaw, true);
    }
    // Ease small steps, so stairs do not shake the view.
    const rise = support.y - player.y;
    player.y =
      Math.abs(rise) < 0.6 ? player.y + rise * Math.min(1, dt * 16) : support.y;
    if (Math.abs(support.y - player.y) < 0.004) player.y = support.y;
    player.vy = 0;
    player.grounded = true;
    sim.onTerrain = !support.surface;
    player.surface = surfaceUnder(sim, support.surface?.mat ?? null);
  } else {
    player.y = next;
    player.grounded = false;
  }

  const { water } = sim.level.terrain;
  player.inWater = Boolean(
    water && player.y < water.level - 0.15 && water.inside(player.x, player.z),
  );
  if (player.inWater) player.surface = "water";

  if (player.grounded && travelled > 0) {
    player.stepDistance += travelled;
    const stride =
      player.stance === "prone"
        ? 0.9
        : player.stance === "crouch"
          ? 1.2
          : sprinting
            ? 2.05
            : 1.55;
    if (player.stepDistance > stride) {
      player.stepDistance = 0;
      const base =
        player.stance === "prone"
          ? 1.2
          : player.stance === "crouch"
            ? 2.6
            : sprinting
              ? 17
              : 8;
      const surface: Partial<Record<SurfaceKind, number>> = {
        metal: 1.45,
        corrugated: 1.5,
        gravel: 1.25,
        wood: 1.2,
        water: 1.5,
        ground: 0.8,
      };
      const loud = base * (surface[player.surface] ?? 1);
      sim.emit({
        type: "step",
        at: { x: player.x, y: player.y, z: player.z },
        surface: player.surface,
        loud: Math.min(1, loud / 18),
        owner: -1,
      });
      sim.noise(player.x, player.y, player.z, loud, -1);
    }
  }
}

function tryVault(sim: Simulation) {
  const { player, world } = sim;
  const sin = Math.sin(player.yaw);
  const cos = Math.cos(player.yaw);
  const hit = world.raycast(
    player.x,
    player.y + 0.5,
    player.z,
    sin,
    0,
    cos,
    0.95,
    "block",
  );
  if (!hit?.solid) return false;
  const top = hit.solid.y1;
  const rise = top - player.y;
  if (rise < 0.45 || rise > 1.5) return false;
  for (const reach of [0.55, 0.85, 1.2]) {
    const x = player.x + sin * (hit.distance + reach);
    const z = player.z + cos * (hit.distance + reach);
    const support = world.supportAt(x, z, PLAYER_RADIUS * 0.7, top + 0.1);
    if (
      world.overlaps(
        x,
        Math.max(support.y, player.y) + 0.05,
        z,
        PLAYER_RADIUS,
        1.1,
      )
    )
      continue;
    if (world.overlaps(player.x, top + 0.03, player.z, PLAYER_RADIUS * 0.8, 1))
      return false;
    // The way over the top must be free as well.
    if (!world.clear(player.x, top + 0.45, player.z, x, top + 0.45, z, "block"))
      return false;
    player.vault = {
      from: { x: player.x, y: player.y, z: player.z },
      to: { x, y: Math.max(top, support.y) + 0.01, z },
      time: 0,
      length: 0.42 + rise * 0.18,
    };
    player.stance =
      player.stance === "stand" &&
      !world.overlaps(x, top + 0.05, z, PLAYER_RADIUS, 1.7)
        ? "stand"
        : "crouch";
    player.vx = sin * 1.5;
    player.vz = cos * 1.5;
    sim.noise(player.x, player.y, player.z, 6, -1);
    sim.emit({ type: "land", loud: 0.25 });
    return true;
  }
  return false;
}

export function findLadder(sim: Simulation) {
  const { player } = sim;
  return sim.level.ladders.findIndex((ladder) => {
    const distance = Math.hypot(ladder.x - player.x, ladder.z - player.z);
    return (
      distance < 0.95 &&
      player.y > ladder.y0 - 0.6 &&
      player.y < ladder.y1 + 0.4
    );
  });
}

export function mountLadder(sim: Simulation, index: number) {
  const { player } = sim;
  const ladder = sim.level.ladders[index];
  player.ladder = index;
  player.stance = "stand";
  player.x = ladder.x - Math.sin(ladder.yaw) * 0.28;
  player.z = ladder.z - Math.cos(ladder.yaw) * 0.28;
  player.y = Math.min(ladder.y1 - 0.4, Math.max(ladder.y0, player.y));
  player.vx = player.vy = player.vz = 0;
}

function climb(sim: Simulation, input: PlayerInput, dt: number) {
  const { player } = sim;
  const ladder = sim.level.ladders[player.ladder as number];
  // Looking down turns "forward" into climbing down.
  const direction = input.forward * (player.pitch < -0.75 ? -1 : 1);
  const move = direction * 2 * dt;
  player.y += move;
  player.stepDistance += Math.abs(move);
  if (player.stepDistance > 0.55) {
    player.stepDistance = 0;
    sim.emit({
      type: "step",
      at: { x: player.x, y: player.y, z: player.z },
      surface: "metal",
      loud: 0.35,
      owner: -1,
    });
    sim.noise(player.x, player.y, player.z, 5, -1);
  }
  if (player.y >= ladder.y1 - 0.05) {
    player.ladder = null;
    player.x = ladder.x + Math.sin(ladder.yaw) * 0.75;
    player.z = ladder.z + Math.cos(ladder.yaw) * 0.75;
    player.y = ladder.y1 + 0.03;
    player.grounded = true;
  } else if (player.y <= ladder.y0 && direction < 0) {
    player.y = ladder.y0;
    player.ladder = null;
    player.grounded = true;
  } else if (input.jump) {
    player.ladder = null;
    player.vx = -Math.sin(ladder.yaw) * 2;
    player.vz = -Math.cos(ladder.yaw) * 2;
    player.grounded = false;
  }
}

export function selectWeapon(sim: Simulation, id: WeaponId) {
  const { player } = sim;
  if (id === player.weapon || !player.weapons[id]) return;
  player.previousWeapon = player.weapon;
  player.weapon = id;
  player.reload = 0;
  player.burst = 0;
  player.draw = 0.55 / WEAPONS[id].weight;
  player.bloom = 0;
  player.throwing = 0;
  sim.emit({ type: "draw", weapon: id });
}

export function hasRounds(player: Player, id: WeaponId) {
  const state = player.weapons[id];
  return (
    WEAPONS[id].magazine === 0 ||
    Boolean(state && state.magazine + state.reserve > 0)
  );
}

/** Takes the next gun that still has bullets, so the player is never stuck. */
function switchFromEmpty(sim: Simulation) {
  const { player } = sim;
  const next = (
    ["mr4", "vk74", "kestrel", "breacher", "p9s", "longbow"] as const
  ).find((id) => player.weapons[id] && hasRounds(player, id));
  if (next) selectWeapon(sim, next);
  else
    sim.message("No bullets left. Walk over a guard's gun to get more.", "bad");
}

export function startReload(sim: Simulation) {
  const { player } = sim;
  const spec = WEAPONS[player.weapon];
  const state = player.weapons[player.weapon];
  if (
    !state ||
    !spec.magazine ||
    spec.slot === 6 ||
    player.reload > 0 ||
    player.draw > 0 ||
    state.magazine >= spec.magazine ||
    state.reserve <= 0
  )
    return;
  player.reloadLength =
    spec.reload + (state.magazine === 0 ? spec.emptyReload : 0);
  player.reload = player.reloadLength;
  player.burst = 0;
  sim.emit({
    type: "reload",
    weapon: spec.id,
    owner: -1,
    at: { x: player.x, y: player.y + 1.2, z: player.z },
    length: player.reloadLength,
  });
}

export function cycleFireMode(sim: Simulation) {
  const { player } = sim;
  const spec = WEAPONS[player.weapon];
  const state = player.weapons[player.weapon];
  if (!state || spec.modes.length < 2) return;
  state.mode =
    spec.modes[(spec.modes.indexOf(state.mode) + 1) % spec.modes.length];
  sim.emit({ type: "beep" });
}

/** Aim error in degrees for the next shot. */
export function currentSpread(player: Player) {
  const spec = WEAPONS[player.weapon];
  const base = spec.hip + (spec.aimed - spec.hip) * player.aim;
  const speed = Math.hypot(player.vx, player.vz);
  const stance =
    player.stance === "prone" ? 0.6 : player.stance === "crouch" ? 0.8 : 1;
  const moving = 1 + speed * (0.16 + 0.12 * player.aim);
  const air = player.grounded ? 1 : 2.4;
  return base * stance * moving * air + player.bloom;
}

export function updateWeapon(sim: Simulation, input: PlayerInput, dt: number) {
  const { player } = sim;
  const spec = WEAPONS[player.weapon];
  const state = player.weapons[player.weapon];
  player.cooldown = Math.max(0, player.cooldown - dt);
  player.draw = Math.max(0, player.draw - dt);
  player.melee = Math.max(0, player.melee - dt);
  player.bloom = Math.max(0, player.bloom - dt * (2.2 + spec.kick * 1.4));
  // The muzzle settles most of the way back after each kick.
  const settle = Math.min(1, dt * 7);
  const back = player.recoil * settle;
  player.recoil -= back;
  player.pitch -= back * 0.62;
  player.yaw -= player.recoilSide * settle * 0.5;
  player.recoilSide -= player.recoilSide * settle;

  const busy =
    player.ladder !== null ||
    player.vault !== null ||
    player.draw > 0 ||
    player.healTime > 0;
  const sprinting =
    input.sprint &&
    input.forward > 0.5 &&
    player.stance === "stand" &&
    player.stamina > 0.02;
  const wantAim =
    input.aim &&
    !busy &&
    spec.slot !== 1 &&
    spec.slot !== 6 &&
    player.reload <= 0 &&
    !(sprinting && !input.aim);
  const step = dt / spec.aimTime;
  player.aim = Math.min(
    1,
    Math.max(0, player.aim + (wantAim ? step : -step * 1.3)),
  );
  if (!state) return;

  if (player.throwing > 0) {
    player.throwing -= dt;
    if (player.throwing <= 0) {
      sim.throwGrenade();
      state.magazine = 0;
      if (state.reserve > 0) {
        state.reserve -= 1;
        state.magazine = 1;
        player.draw = 0.6;
      } else {
        delete player.weapons[player.weapon];
        const next = player.weapons[player.previousWeapon]
          ? player.previousWeapon
          : "knife";
        player.weapon = "knife";
        selectWeapon(sim, next);
      }
    }
    return;
  }

  if (player.reload > 0) {
    // A shotgun can stop loading to shoot.
    if (spec.shells && input.fire && !player.triggerHeld && state.magazine > 0)
      player.reload = 0;
    else {
      player.reload -= dt;
      if (player.reload <= 0) {
        player.reload = 0;
        if (spec.shells) {
          state.magazine += 1;
          state.reserve -= 1;
          sim.emit({ type: "shell" });
          if (state.magazine < spec.magazine && state.reserve > 0) {
            player.reloadLength = spec.reload;
            player.reload = spec.reload;
          }
        } else {
          const taken = Math.min(spec.magazine - state.magazine, state.reserve);
          state.magazine += taken;
          state.reserve -= taken;
        }
      }
      player.triggerHeld = input.fire;
      return;
    }
  }

  const pressed = input.fire && !player.triggerHeld;
  player.triggerHeld = input.fire;
  if (busy || (sprinting && Math.hypot(player.vx, player.vz) > 4.2)) {
    player.burst = 0;
    return;
  }
  if (spec.slot === 6) {
    if (spec.id === "charge") {
      if (pressed && player.cooldown <= 0) sim.placeCharge();
    } else if (pressed) {
      player.throwing = 0.42;
      sim.emit({ type: "throw" });
    }
    return;
  }
  if (spec.id === "knife") {
    if (pressed && player.cooldown <= 0) {
      player.cooldown = 60 / spec.rate;
      player.melee = 0.45;
      sim.stab();
    }
    return;
  }
  if (pressed && state.mode === "burst") player.burst = 3;
  const wants =
    state.mode === "auto"
      ? input.fire
      : state.mode === "semi"
        ? pressed
        : player.burst > 0;
  if (!wants || player.cooldown > 0) return;
  if (state.magazine <= 0) {
    player.burst = 0;
    if (pressed) sim.emit({ type: "dryFire" });
    if (state.reserve > 0) startReload(sim);
    else {
      player.cooldown = 0.25;
      if (pressed) switchFromEmpty(sim);
    }
    return;
  }
  state.magazine -= 1;
  player.burst = Math.max(0, player.burst - 1);
  player.cooldown =
    60 / spec.rate + (state.mode === "burst" && player.burst === 0 ? 0.12 : 0);
  sim.fireFromPlayer(currentSpread(player));
  const steady =
    (player.stance === "prone" ? 0.55 : player.stance === "crouch" ? 0.78 : 1) *
    (1 - player.aim * 0.22);
  const kick = ((spec.kick * Math.PI) / 180) * steady;
  const side =
    ((spec.sway * Math.PI) / 180) * steady * (sim.random() * 2 - 1 + 0.25);
  player.recoil += kick;
  player.pitch = Math.min(1.5, player.pitch + kick);
  player.recoilSide += side;
  player.yaw += side;
  player.bloom = Math.min(
    3.2,
    player.bloom + spec.kick * (0.34 - player.aim * 0.2),
  );
}

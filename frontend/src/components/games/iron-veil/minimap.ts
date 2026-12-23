import type { Simulation } from "@/lib/iron-veil/simulation";
import { canSee, drawArrow, drawGround, openTargets } from "./map-drawing";

/** Metres from the player to the edge of the small map. */
const REACH = 48;
const GROUND_SIZE = 1024;
/** Seconds between two checks of who is in sight, and how long a mark stays. */
const LOOK_EVERY = 0.2;
const REMEMBER = 4;

type Seen = { x: number; z: number; time: number };

/** The small map in the corner. It turns with the player, so ahead is always up. */
export class Minimap {
  private readonly ground = document.createElement("canvas");
  private readonly seen = new Map<number, Seen>();
  private sim: Simulation | null = null;
  private lookAt = 0;

  private prepare(sim: Simulation) {
    this.sim = sim;
    this.seen.clear();
    this.lookAt = 0;
    this.ground.width = this.ground.height = GROUND_SIZE;
    const context = this.ground.getContext("2d");
    if (context) drawGround(context, sim, GROUND_SIZE);
  }

  private look(sim: Simulation) {
    if (sim.time < this.lookAt) return;
    this.lookAt = sim.time + LOOK_EVERY;
    for (const soldier of sim.soldiers) {
      if (soldier.mode === "dead") this.seen.delete(soldier.id);
      else if (canSee(sim, soldier))
        this.seen.set(soldier.id, {
          x: soldier.x,
          z: soldier.z,
          time: sim.time,
        });
    }
  }

  /** Draws the map around the middle point (cx, cy). */
  draw(
    context: CanvasRenderingContext2D,
    sim: Simulation,
    cx: number,
    cy: number,
    radius: number,
    hint: string,
  ) {
    if (this.sim !== sim) this.prepare(sim);
    this.look(sim);
    const { player } = sim;
    const { half } = sim.level.terrain;
    const scale = radius / REACH;
    const turn = player.yaw - Math.PI;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    /** Place on the small map, from the middle, for a point in the world. */
    const place = (x: number, z: number) => {
      const dx = (x - player.x) * scale;
      const dz = (z - player.z) * scale;
      return { x: dx * cos - dz * sin, y: dx * sin + dz * cos };
    };

    context.save();
    context.shadowBlur = 0;
    context.translate(cx, cy);
    context.save();
    context.beginPath();
    context.arc(0, 0, radius, 0, Math.PI * 2);
    context.fillStyle = "#1c241c";
    context.fill();
    context.clip();
    context.globalAlpha = 0.92;
    context.save();
    context.rotate(turn);
    context.scale(scale, scale);
    context.drawImage(
      this.ground,
      -half - player.x,
      -half - player.z,
      half * 2,
      half * 2,
    );
    context.restore();
    context.globalAlpha = 1;
    for (const mark of this.seen.values()) {
      const age = sim.time - mark.time;
      if (age > REMEMBER) continue;
      const at = place(mark.x, mark.z);
      context.globalAlpha = 1 - (age / REMEMBER) * 0.8;
      context.fillStyle = "#ff5a42";
      context.strokeStyle = "#0b0f0d";
      context.lineWidth = 1;
      context.beginPath();
      context.arc(at.x, at.y, 3.6, 0, Math.PI * 2);
      context.fill();
      context.stroke();
    }
    context.globalAlpha = 1;
    context.restore();

    context.strokeStyle = "rgba(236,233,220,0.7)";
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, 0, radius, 0, Math.PI * 2);
    context.stroke();

    // Far objectives wait on the rim and show the way.
    const targets = openTargets(sim);
    const next = targets.find((target) => !target.optional);
    for (const target of targets) {
      if (!target.optional && target !== next) continue;
      const at = place(target.x, target.z);
      const far = Math.hypot(at.x, at.y);
      if (target.optional && far > radius) continue;
      const pull = far > radius ? radius / far : 1;
      context.save();
      context.translate(at.x * pull, at.y * pull);
      context.rotate(Math.PI / 4);
      context.fillStyle = target.optional ? "#ece9dc" : "#f0ad33";
      context.strokeStyle = "#0b0f0d";
      context.lineWidth = 1.5;
      context.fillRect(-4.5, -4.5, 9, 9);
      context.strokeRect(-4.5, -4.5, 9, 9);
      context.restore();
    }

    context.textAlign = "center";
    context.lineWidth = 3;
    context.strokeStyle = "rgba(11,15,13,0.85)";
    context.fillStyle = "#ece9dc";
    context.font = "800 12px Manrope, system-ui, sans-serif";
    const north = { x: sin * (radius - 10), y: -cos * (radius - 10) };
    context.strokeText("N", north.x, north.y + 4);
    context.fillText("N", north.x, north.y + 4);
    if (hint) {
      context.font = "700 11px Manrope, system-ui, sans-serif";
      context.strokeText(hint, 0, radius + 17);
      context.fillText(hint, 0, radius + 17);
    }
    drawArrow(context, 4.4);
    context.restore();
  }
}

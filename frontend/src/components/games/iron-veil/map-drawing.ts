import type { Simulation } from "@/lib/iron-veil/simulation";
import type { Soldier } from "@/lib/iron-veil/state";

/** Draws the land, roads, buildings, and fences of a mission. North is up. */
export function drawGround(
  context: CanvasRenderingContext2D,
  sim: Simulation,
  size: number,
) {
  const { level, world } = sim;
  const { half } = level.terrain;
  const scale = size / (half * 2);
  const px = (x: number) => (x + half) * scale;
  const pz = (z: number) => (z + half) * scale;

  // Land with hill shading, one dot for every few pixels.
  const cells = 170;
  const step = (half * 2) / cells;
  const picture = new ImageData(cells, cells);
  for (let j = 0; j < cells; j += 1)
    for (let i = 0; i < cells; i += 1) {
      const x = -half + (i + 0.5) * step;
      const z = -half + (j + 0.5) * step;
      const height = world.terrain.heightAt(x, z);
      const slope = height - world.terrain.heightAt(x + step, z + step);
      const wet =
        level.terrain.water?.inside(x, z) && height < level.terrain.water.level;
      const light = 1 + Math.max(-0.45, Math.min(0.45, slope * 0.28));
      const line =
        Math.floor(height / 4) !==
        Math.floor(world.terrain.heightAt(x + step, z) / 4)
          ? 0.8
          : 1;
      const [r, g, b] = wet ? [40, 62, 70] : [45, 56, 44];
      picture.data.set(
        [r * light * line, g * light * line, b * light * line, 255],
        (j * cells + i) * 4,
      );
    }
  const small = document.createElement("canvas");
  small.width = small.height = cells;
  small.getContext("2d")?.putImageData(picture, 0, 0);
  context.imageSmoothingEnabled = true;
  context.drawImage(small, 0, 0, size, size);

  for (const tree of level.trees) {
    context.fillStyle = "rgba(20,30,20,0.42)";
    context.beginPath();
    context.arc(px(tree.x), pz(tree.z), 1.9 * scale, 0, 7);
    context.fill();
  }
  for (const stroke of level.paint) {
    const tint = { asphalt: "#555851", gravel: "#6a6656", soil: "#5a5140" }[
      stroke.layer
    ];
    if (stroke.kind === "rect") {
      context.fillStyle = tint;
      context.fillRect(
        px(stroke.x0),
        pz(stroke.z0),
        (stroke.x1 - stroke.x0) * scale,
        (stroke.z1 - stroke.z0) * scale,
      );
    } else {
      context.strokeStyle = tint;
      context.lineWidth = stroke.width * scale;
      context.lineJoin = context.lineCap = "round";
      context.beginPath();
      for (const [x, z] of stroke.points) context.lineTo(px(x), pz(z));
      context.stroke();
    }
  }
  const { water } = level.terrain;
  if (water) {
    context.fillStyle = "#2c4a55";
    const dot = Math.ceil(step * scale);
    for (let z = -half; z < half; z += step)
      for (let x = -half; x < half; x += step)
        if (water.inside(x, z) && world.terrain.heightAt(x, z) < water.level)
          context.fillRect(px(x), pz(z), dot, dot);
  }
  for (const solid of level.solids) {
    if (
      !solid.draw ||
      solid.off ||
      !solid.block ||
      solid.y1 <
        world.terrain.heightAt(
          (solid.x0 + solid.x1) / 2,
          (solid.z0 + solid.z1) / 2,
        ) +
          1
    )
      continue;
    context.fillStyle =
      solid.mat === "roof" ||
      (solid.x1 - solid.x0 > 3 && solid.z1 - solid.z0 > 3)
        ? "rgba(176,170,150,0.75)"
        : "rgba(225,220,200,0.85)";
    context.fillRect(
      px(solid.x0),
      pz(solid.z0),
      Math.max(1, (solid.x1 - solid.x0) * scale),
      Math.max(1, (solid.z1 - solid.z0) * scale),
    );
  }
  context.strokeStyle = "rgba(225,220,200,0.6)";
  context.lineWidth = 1;
  for (const fence of level.fences) {
    context.beginPath();
    context.moveTo(px(fence.x0), pz(fence.z0));
    context.lineTo(px(fence.x1), pz(fence.z1));
    context.stroke();
  }
}

/** Open objectives that have a place on the map, in the order of the list. */
export function openTargets(sim: Simulation) {
  const list = [];
  for (const objective of sim.objectives) {
    if (!objective.shown || objective.state !== "open" || !objective.target)
      continue;
    const target =
      typeof objective.target === "string"
        ? sim.interactives.find((entry) => entry.id === objective.target)
        : objective.target;
    if (target)
      list.push({
        x: target.x,
        z: target.z,
        optional: Boolean(objective.optional),
      });
  }
  return list;
}

/** True if nothing stands between the player and a living soldier. */
export function canSee(sim: Simulation, soldier: Soldier) {
  const { player } = sim;
  return (
    soldier.mode !== "dead" &&
    Math.hypot(soldier.x - player.x, soldier.z - player.z) < 130 &&
    sim.world.clear(
      player.x,
      player.y + 1.6,
      player.z,
      soldier.x,
      soldier.y + 1.6,
      soldier.z,
    )
  );
}

export function drawArrow(context: CanvasRenderingContext2D, unit: number) {
  context.fillStyle = "#7fd0ff";
  context.strokeStyle = "#0b0f0d";
  context.lineWidth = unit * 0.3;
  context.beginPath();
  context.moveTo(0, -unit * 1.9);
  context.lineTo(unit * 1.2, unit * 1.3);
  context.lineTo(0, unit * 0.6);
  context.lineTo(-unit * 1.2, unit * 1.3);
  context.closePath();
  context.fill();
  context.stroke();
}

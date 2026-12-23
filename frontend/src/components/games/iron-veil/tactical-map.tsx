"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Simulation } from "@/lib/iron-veil/simulation";
import { canSee, drawArrow, drawGround, openTargets } from "./map-drawing";

const INK = "#ece9dc";

/** A survey map drawn from the same data as the level. */
export default function TacticalMap({
  sim,
  onClose,
}: {
  sim: Simulation;
  onClose: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    const size = Math.round(
      Math.min(element.clientWidth, element.clientHeight) *
        Math.min(2, window.devicePixelRatio || 1),
    );
    element.width = element.height = size;
    const { level, player } = sim;
    const { half } = level.terrain;
    const scale = size / (half * 2);
    const px = (x: number) => (x + half) * scale;
    const pz = (z: number) => (z + half) * scale;

    drawGround(context, sim, size);

    const unit = size / 100;
    const text = (
      label: string,
      x: number,
      y: number,
      color: string,
      weight = 700,
      big = 2.1,
    ) => {
      context.font = `${weight} ${Math.max(11, unit * big)}px Manrope, system-ui, sans-serif`;
      context.textAlign = "center";
      context.lineWidth = unit * 0.55;
      context.strokeStyle = "rgba(11,15,13,0.85)";
      context.strokeText(label, x, y);
      context.fillStyle = color;
      context.fillText(label, x, y);
    };
    for (const label of level.labels)
      text(label.text, px(label.x), pz(label.z), INK, 600, 1.9);

    for (const soldier of sim.soldiers) {
      // Only soldiers who are in sight.
      if (!canSee(sim, soldier)) continue;
      context.fillStyle = "#e2604c";
      context.beginPath();
      context.arc(px(soldier.x), pz(soldier.z), unit * 0.75, 0, 7);
      context.fill();
    }
    let index = 0;
    for (const target of openTargets(sim)) {
      index += 1;
      const x = px(target.x);
      const y = pz(target.z);
      context.save();
      context.translate(x, y);
      context.rotate(Math.PI / 4);
      context.fillStyle = target.optional ? "rgba(236,233,220,0.9)" : "#f0ad33";
      context.fillRect(-unit, -unit, unit * 2, unit * 2);
      context.restore();
      context.font = `800 ${unit * 1.6}px Manrope, system-ui, sans-serif`;
      context.fillStyle = "#14170f";
      context.textAlign = "center";
      context.fillText(String(index), x, y + unit * 0.6);
    }
    context.save();
    context.translate(px(player.x), pz(player.z));
    context.rotate(Math.PI - player.yaw);
    drawArrow(context, unit);
    context.restore();
  }, [sim]);

  const open = sim.objectives.filter((entry) => entry.shown);
  const marked = open
    .filter((entry) => entry.state === "open" && entry.target)
    .map((entry) => entry.id);
  return (
    <div
      role="dialog"
      aria-label="Map"
      className="absolute inset-0 grid gap-6 overflow-y-auto bg-[#0b0f0d]/90 p-4 text-[#ece9dc] sm:p-8 landscape:grid-cols-[auto_1fr]"
    >
      <canvas
        ref={canvas}
        aria-label="Map of the area. North is up."
        className="aspect-square w-full max-w-[calc(100dvh-4rem)] self-center rounded landscape:h-[calc(100dvh-4rem)] landscape:w-auto"
      />
      <div className="grid content-start gap-5">
        <button
          type="button"
          autoFocus
          onClick={onClose}
          className="inline-flex items-center gap-2 justify-self-start rounded bg-[#d9d6c8]/10 px-4 py-2.5 font-bold outline-none hover:bg-[#d9d6c8]/20 focus-visible:ring-2 focus-visible:ring-amber-300"
        >
          <X aria-hidden="true" size={18} />
          Close map
        </button>
        <h2 className="font-display text-2xl font-black">{sim.mission.name}</h2>
        <ol className="grid gap-2.5 text-sm leading-6">
          {open.map((entry) => (
            <li
              key={entry.id}
              className={entry.state === "open" ? "" : "text-[#ece9dc]/50"}
            >
              {marked.includes(entry.id) && `${marked.indexOf(entry.id) + 1}. `}
              {entry.text}
              {entry.optional && " (optional)"}
              {entry.state === "done" && ": done"}
              {entry.state === "failed" && ": failed"}
            </li>
          ))}
        </ol>
        <p className="text-sm leading-6 text-[#ece9dc]/70">
          Blue is you. Red marks are soldiers you can see from here. North is
          up.
        </p>
      </div>
    </div>
  );
}

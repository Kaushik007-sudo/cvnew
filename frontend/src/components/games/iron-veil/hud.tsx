"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";
import type { HudFrame } from "@/lib/iron-veil/engine";
import type { SimEvent } from "@/lib/iron-veil/state";
import { WEAPONS, type WeaponId } from "@/lib/iron-veil/weapons";
import { Minimap } from "./minimap";

export type HudHandle = {
  update: (frame: HudFrame) => void;
  event: (event: SimEvent) => void;
};

const INK = "236,233,220";
const POINTS: Array<[number, string]> = [
  [0, "N"],
  [45, "NE"],
  [90, "E"],
  [135, "SE"],
  [180, "S"],
  [225, "SW"],
  [270, "W"],
  [315, "NW"],
];
const MODES = { auto: "Auto", burst: "Burst", semi: "Single" };
const STANCES = { stand: "Standing", crouch: "Crouched", prone: "Crawling" };

type Hurt = { yaw: number; left: number };

function drawCompass(context: CanvasRenderingContext2D, frame: HudFrame) {
  const { sim, width } = frame;
  const { player } = sim;
  // North is -z, east is +x.
  const heading = (((180 - (player.yaw * 180) / Math.PI) % 360) + 360) % 360;
  const half = Math.min(190, width * 0.22);
  const scale = half / 62;
  const middle = width / 2;
  context.save();
  const strip = context.createLinearGradient(
    middle - half,
    0,
    middle + half,
    0,
  );
  for (const [at, alpha] of [
    [0, 0],
    [0.25, 0.5],
    [0.75, 0.5],
    [1, 0],
  ])
    strip.addColorStop(at, `rgba(11,15,13,${alpha})`);
  context.fillStyle = strip;
  context.fillRect(middle - half, 6, half * 2, 42);
  context.beginPath();
  context.rect(middle - half, 0, half * 2, 48);
  context.clip();
  context.textAlign = "center";
  const offset = (degrees: number) => ((degrees - heading + 540) % 360) - 180;
  for (let mark = 0; mark < 360; mark += 15) {
    const gap = offset(mark);
    if (Math.abs(gap) > 62) continue;
    const fade = 1 - (Math.abs(gap) / 62) ** 2;
    const name = POINTS.find(([degrees]) => degrees === mark);
    context.fillStyle =
      context.strokeStyle = `rgba(${INK},${fade * (name ? 0.95 : 0.5)})`;
    if (name) {
      context.font = `800 ${name[1].length === 1 ? 15 : 12}px Manrope, system-ui, sans-serif`;
      context.fillText(name[1], middle + gap * scale, 24);
    }
    context.fillRect(middle + gap * scale - 0.75, 30, 1.5, name ? 7 : 4);
  }
  const next = sim.objectives.find(
    (entry) => entry.state === "open" && entry.shown && !entry.optional,
  );
  for (const objective of sim.objectives) {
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
    const bearing =
      180 -
      (Math.atan2(target.x - player.x, target.z - player.z) * 180) / Math.PI;
    const gap = Math.max(-60, Math.min(60, offset((bearing + 720) % 360)));
    context.fillStyle = objective.optional ? `rgba(${INK},0.85)` : "#f0ad33";
    context.save();
    context.translate(middle + gap * scale, 40);
    context.rotate(Math.PI / 4);
    context.fillRect(-3.4, -3.4, 6.8, 6.8);
    context.restore();
  }
  context.restore();
}

function drawScope(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  sway: number,
) {
  const r = Math.min(width, height) * 0.46;
  const x = width / 2;
  const y = height / 2;
  context.fillStyle = "#020302";
  context.beginPath();
  context.rect(0, 0, width, height);
  context.arc(x, y, r, 0, Math.PI * 2, true);
  context.fill();
  const rim = context.createRadialGradient(x + sway, y, r * 0.82, x, y, r);
  rim.addColorStop(0, "rgba(0,0,0,0)");
  rim.addColorStop(1, "rgba(0,0,0,0.92)");
  context.fillStyle = rim;
  context.beginPath();
  context.arc(x, y, r + 1, 0, 7);
  context.fill();
  context.strokeStyle = "rgba(5,8,6,0.92)";
  context.lineWidth = 1.2;
  context.beginPath();
  context.moveTo(x - r, y);
  context.lineTo(x + r, y);
  context.moveTo(x, y - r);
  context.lineTo(x, y + r);
  context.stroke();
  context.lineWidth = 4;
  context.beginPath();
  for (const [ax, ay] of [
    [-1, 0],
    [1, 0],
    [0, 1],
  ]) {
    context.moveTo(x + ax * r, y + ay * r);
    context.lineTo(x + ax * r * 0.52, y + ay * r * 0.52);
  }
  context.stroke();
  context.fillStyle = "rgba(5,8,6,0.95)";
  for (let k = 1; k < 6; k += 1)
    for (const [ax, ay] of [
      [-1, 0],
      [1, 0],
      [0, 1],
      [0, -1],
    ]) {
      context.beginPath();
      context.arc(x + (ax * r * k) / 12, y + (ay * r * k) / 12, 2, 0, 7);
      context.fill();
    }
  context.fillStyle = "#ff4a30";
  context.beginPath();
  context.arc(x, y, 1.7, 0, 7);
  context.fill();
}

/** Everything drawn over the game. It changes the page directly, without React, so it costs little per frame. */
const Hud = forwardRef<HudHandle, { touch: boolean; expanded: boolean }>(
  function Hud({ touch, expanded }, ref) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const health = useRef<HTMLDivElement>(null);
    const healthText = useRef<HTMLSpanElement>(null);
    const armor = useRef<HTMLDivElement>(null);
    const armorRow = useRef<HTMLDivElement>(null);
    const stamina = useRef<HTMLDivElement>(null);
    const stance = useRef<HTMLSpanElement>(null);
    const light = useRef<HTMLSpanElement>(null);
    const kits = useRef<HTMLSpanElement>(null);
    const magazine = useRef<HTMLSpanElement>(null);
    const reserve = useRef<HTMLSpanElement>(null);
    const weapon = useRef<HTMLSpanElement>(null);
    const mode = useRef<HTMLSpanElement>(null);
    const extras = useRef<HTMLSpanElement>(null);
    const use = useRef<HTMLDivElement>(null);
    const useLabel = useRef<HTMLSpanElement>(null);
    const useBar = useRef<HTMLSpanElement>(null);
    const aimTip = useRef<HTMLParagraphElement>(null);
    const alarm = useRef<HTMLDivElement>(null);
    const tasks = useRef<HTMLUListElement>(null);
    const blood = useRef<HTMLDivElement>(null);
    const goggles = useRef<HTMLDivElement>(null);
    const seen = useRef(new Map<HTMLElement, string>());
    const hits = useRef({ left: 0, kill: false, head: false });
    const hurts = useRef<Hurt[]>([]);
    const minimap = useRef<Minimap | null>(null);

    const write = (element: HTMLElement | null, text: string) => {
      if (!element || seen.current.get(element) === text) return;
      seen.current.set(element, text);
      element.textContent = text;
    };
    const style = (
      element: HTMLElement | null,
      name: "width" | "opacity" | "display",
      value: string,
    ) => {
      if (element && element.style[name] !== value) element.style[name] = value;
    };

    useImperativeHandle(ref, () => ({
      event(event) {
        if (event.type === "hitMarker")
          hits.current = {
            left: event.kill ? 0.45 : 0.22,
            kill: event.kill,
            head: event.head,
          };
        if (event.type === "hurt")
          hurts.current = [
            ...hurts.current.slice(-3),
            { yaw: event.yaw, left: 1.4 },
          ];
      },
      update(frame) {
        const { sim, width, height, dt } = frame;
        const { player } = sim;
        const state = player.weapons[player.weapon];
        const spec = WEAPONS[player.weapon];

        style(
          health.current,
          "width",
          `${Math.max(0, player.health).toFixed(0)}%`,
        );
        health.current?.classList.toggle("bg-[#e2604c]", player.health < 35);
        write(
          healthText.current,
          String(Math.ceil(Math.max(0, player.health))),
        );
        style(
          armor.current,
          "width",
          `${Math.max(0, player.armor).toFixed(0)}%`,
        );
        style(armorRow.current, "opacity", player.armor > 0 ? "1" : "0.25");
        style(
          stamina.current,
          "width",
          `${(player.stamina * 100).toFixed(0)}%`,
        );
        style(stamina.current, "opacity", player.stamina < 0.98 ? "1" : "0");
        write(stance.current, STANCES[player.stance]);
        write(
          light.current,
          sim.concealment < 0.7
            ? "Hidden in grass"
            : player.light < 0.3
              ? "In shadow"
              : player.light < 0.65
                ? "Half lit"
                : "In the light",
        );
        write(kits.current, String(player.medkits));
        write(weapon.current, spec.name);
        const throwable = spec.slot === 6;
        write(
          magazine.current,
          spec.slot === 1
            ? ""
            : String(
                throwable
                  ? (state?.magazine ?? 0) + (state?.reserve ?? 0)
                  : (state?.magazine ?? 0),
              ),
        );
        magazine.current?.classList.toggle(
          "text-[#e2604c]",
          !throwable &&
            spec.magazine > 0 &&
            (state?.magazine ?? 0) <= spec.magazine * 0.2,
        );
        write(
          reserve.current,
          spec.slot === 1 || throwable ? "" : String(state?.reserve ?? 0),
        );
        write(
          mode.current,
          spec.modes.length > 1 && state
            ? MODES[state.mode]
            : player.reload > 0
              ? "Reloading"
              : "",
        );
        const count = (id: WeaponId) => {
          const held = player.weapons[id];
          return held ? held.magazine + held.reserve : 0;
        };
        write(
          extras.current,
          [
            count("grenade") ? `Grenades ${count("grenade")}` : "",
            count("charge") ? `Charges ${count("charge")}` : "",
            sim.charges.length ? `Set ${sim.charges.length}` : "",
          ]
            .filter(Boolean)
            .join("   "),
        );

        style(
          use.current,
          "display",
          sim.use && player.alive ? "flex" : "none",
        );
        if (sim.use) write(useLabel.current, sim.use.label);
        style(
          useBar.current,
          "width",
          `${(sim.useProgress * 100).toFixed(0)}%`,
        );
        // Stands out until the player has aimed once.
        if (frame.aim > 0.8) aimTip.current?.classList.remove("text-amber-400");
        const left = sim.countdown;
        write(
          alarm.current,
          left > 0
            ? `${sim.flags.launch ? "Launch in" : "Get clear"}: ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, "0")}`
            : "Alarm",
        );
        style(
          alarm.current,
          "display",
          sim.alarm.active || left > 0 ? "block" : "none",
        );

        if (tasks.current) {
          const list = sim.objectives.filter(
            (entry) => entry.shown && (expanded || entry.state === "open"),
          );
          const rows = expanded
            ? list
            : [
                ...list.filter((entry) => !entry.optional).slice(0, 1),
                ...list.filter((entry) => entry.optional).slice(0, 0),
              ];
          const key =
            rows.map((entry) => entry.id + entry.state).join() + expanded;
          if (tasks.current.dataset.key !== key) {
            tasks.current.dataset.key = key;
            tasks.current.replaceChildren(
              ...rows.map((entry) => {
                const row = document.createElement("li");
                row.className = `flex items-baseline gap-2.5 ${entry.state === "open" ? "" : "opacity-55"}`;
                const box = document.createElement("span");
                box.className = `size-2.5 shrink-0 border-2 ${entry.state === "done" ? "border-amber-400 bg-amber-400" : entry.optional ? "border-[#ece9dc]/60" : "border-amber-400"}`;
                const text = document.createElement("span");
                text.textContent =
                  entry.text +
                  (entry.optional ? " (optional)" : "") +
                  (entry.state === "failed" ? ": failed" : "");
                row.append(box, text);
                return row;
              }),
            );
          }
        }

        const pain =
          Math.max(0, 1 - (sim.time - player.lastHurt) / 0.9) * 0.55 +
          Math.max(0, (40 - player.health) / 40) * 0.6;
        style(blood.current, "opacity", Math.min(1, pain).toFixed(2));
        style(
          goggles.current,
          "display",
          player.nightVision ? "block" : "none",
        );

        const element = canvas.current;
        const context = element?.getContext("2d");
        if (!element || !context) return;
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        if (
          element.width !== Math.round(width * ratio) ||
          element.height !== Math.round(height * ratio)
        ) {
          element.width = Math.round(width * ratio);
          element.height = Math.round(height * ratio);
        }
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        context.clearRect(0, 0, width, height);
        const x = width / 2;
        const y = height / 2;
        if (frame.scoped)
          drawScope(context, width, height, Math.sin(sim.time) * 3);
        context.shadowColor = "rgba(0,0,0,0.65)";
        context.shadowBlur = 3;
        drawCompass(context, frame);
        if (!frame.scoped) {
          // On a phone, it sits between the compass and the ammo count.
          const radius = touch
            ? 42
            : Math.max(64, Math.min(96, Math.min(width, height) * 0.12));
          minimap.current ??= new Minimap();
          minimap.current.draw(
            context,
            sim,
            width - radius - (touch ? 136 : 28),
            radius + (touch ? 12 : 24),
            radius,
            touch ? "" : "M: large map",
          );
        }
        if (!player.alive) return;

        if (!frame.scoped && frame.aim < 0.55) {
          const alpha = (1 - frame.aim * 1.8) * 0.92;
          context.fillStyle = `rgba(${INK},${alpha})`;
          if (spec.hip > 0) {
            const gap = Math.max(
              4,
              ((Math.tan((frame.spread * Math.PI) / 180) /
                Math.tan((frame.fov * Math.PI) / 360)) *
                height) /
                2,
            );
            for (const [ax, ay] of [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ]) {
              const w = ax ? 9 : 1.8;
              const h = ay ? 9 : 1.8;
              context.fillRect(
                x + ax * (gap + 4.5) - w / 2,
                y + ay * (gap + 4.5) - h / 2,
                w,
                h,
              );
            }
          }
          context.fillRect(x - 1.1, y - 1.1, 2.2, 2.2);
        }

        const hit = hits.current;
        if (hit.left > 0) {
          hit.left -= dt;
          context.strokeStyle = hit.kill ? "#f0ad33" : `rgba(${INK},0.95)`;
          context.lineWidth = hit.head ? 3 : 2;
          context.beginPath();
          const inner = hit.kill ? 8 : 6;
          for (const [ax, ay] of [
            [1, 1],
            [1, -1],
            [-1, 1],
            [-1, -1],
          ]) {
            context.moveTo(x + ax * inner, y + ay * inner);
            context.lineTo(x + ax * (inner + 7), y + ay * (inner + 7));
          }
          context.stroke();
        }

        const ring = Math.min(width, height) * 0.27;
        hurts.current = hurts.current.filter((entry) => (entry.left -= dt) > 0);
        for (const { yaw, left } of hurts.current) {
          const angle = player.yaw - yaw - Math.PI / 2;
          context.strokeStyle = `rgba(226,70,50,${Math.min(1, left)})`;
          context.lineWidth = 9;
          context.beginPath();
          context.arc(x, y, ring * 1.12, angle - 0.24, angle + 0.24);
          context.stroke();
        }

        // One arc for each soldier who notices something. It fills up until they are sure.
        for (const threat of frame.threats) {
          const angle = threat.angle - Math.PI / 2;
          context.lineWidth = 5;
          context.strokeStyle = "rgba(11,15,13,0.5)";
          context.beginPath();
          context.arc(x, y, ring, angle - 0.17, angle + 0.17);
          context.stroke();
          context.strokeStyle = threat.hot
            ? "#ea4b35"
            : threat.level > 0.55
              ? "#f0ad33"
              : `rgba(${INK},0.9)`;
          const share = threat.hot ? 1 : threat.level;
          context.beginPath();
          context.arc(x, y, ring, angle - 0.17 * share, angle + 0.17 * share);
          context.stroke();
        }

        if (!frame.scoped)
          for (const marker of frame.markers) {
            const edge = 44;
            let mx = marker.x;
            let my = marker.y;
            if (marker.behind) continue;
            if (
              mx < edge ||
              mx > width - edge ||
              my < 60 ||
              my > height - edge
            ) {
              if (marker.optional) continue;
              mx = Math.max(edge, Math.min(width - edge, mx));
              my = Math.max(70, Math.min(height - edge, my));
            }
            if (marker.optional && marker.distance > 55) continue;
            // Fades near the crosshair, so that it never covers a target.
            const calm = Math.min(1, Math.hypot(mx - x, my - y) / 90);
            context.globalAlpha = (0.3 + 0.6 * calm) * (1 - frame.aim * 0.6);
            context.fillStyle = marker.optional ? `rgb(${INK})` : "#f0ad33";
            context.save();
            context.translate(mx, my);
            context.rotate(Math.PI / 4);
            context.fillRect(-4.5, -4.5, 9, 9);
            context.restore();
            context.font = "700 12px Manrope, system-ui, sans-serif";
            context.textAlign = "center";
            context.fillStyle = `rgb(${INK})`;
            context.fillText(`${Math.round(marker.distance)} m`, mx, my + 21);
            context.globalAlpha = 1;
          }
        context.shadowBlur = 0;
      },
    }));

    const aimKey = /Mac/.test(navigator.platform) ? "Option" : "Alt";
    const shade = "[text-shadow:0_1px_3px_rgb(0_0_0/0.8)]";
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 select-none overflow-hidden text-[#ece9dc] ${shade}`}
      >
        <div
          ref={goggles}
          className="absolute inset-0 hidden bg-[radial-gradient(circle_at_center,#7dff9a_35%,#1e6b34_75%,#020a04_100%)] mix-blend-multiply"
        />
        <div
          ref={blood}
          className="absolute inset-0 opacity-0 [background:radial-gradient(ellipse_at_center,transparent_45%,rgb(120_10_4/0.75)_100%)]"
        />
        <canvas ref={canvas} className="absolute inset-0 size-full" />

        <ul
          ref={tasks}
          className={`absolute left-4 top-4 grid max-w-[min(20rem,38vw)] gap-1.5 font-bold sm:left-7 sm:top-6 ${touch ? "!max-w-[27vw] pl-12 text-xs" : "text-sm"}`}
        />
        <div
          ref={alarm}
          className="absolute left-1/2 top-14 hidden -translate-x-1/2 rounded-sm bg-[#c8402e] px-3.5 py-1 font-display text-sm font-black text-white tabular-nums [text-shadow:none]"
        />

        <div
          className={`absolute bottom-4 left-4 w-44 sm:bottom-7 sm:left-7 sm:w-56 ${touch ? "!bottom-auto !top-14 !left-4 !w-32 sm:!w-40" : ""}`}
        >
          <p className={`mb-2 text-xs font-bold ${touch ? "hidden" : ""}`}>
            <span ref={stance} />
            <span className="opacity-60"> / </span>
            <span ref={light} />
          </p>
          <div className="flex items-end gap-3">
            <span
              ref={healthText}
              className={`font-display font-black leading-none tabular-nums ${touch ? "text-2xl" : "text-4xl"}`}
            />
            <div className="mb-1 grid flex-1 gap-1">
              <div className="h-2 bg-black/45">
                <div ref={health} className="h-full bg-[#ece9dc]" />
              </div>
              <div ref={armorRow} className="h-1.5 bg-black/45">
                <div ref={armor} className="h-full bg-[#7fb2cf]" />
              </div>
              <div className="h-1">
                <div
                  ref={stamina}
                  className="h-full bg-amber-400 transition-opacity"
                />
              </div>
            </div>
          </div>
          <p className="mt-1 text-xs font-bold">
            Medkits <span ref={kits} className="tabular-nums" />
            {!touch && <span className="opacity-65"> (hold H)</span>}
          </p>
        </div>

        <div
          className={`absolute bottom-4 right-4 text-right sm:bottom-7 sm:right-7 ${touch ? "!bottom-auto !top-4 !right-[4.75rem]" : ""}`}
        >
          <p className="flex items-baseline justify-end gap-2 font-display font-black leading-none tabular-nums">
            <span ref={magazine} className={touch ? "text-3xl" : "text-5xl"} />
            <span
              ref={reserve}
              className={`opacity-75 ${touch ? "text-base" : "text-xl"}`}
            />
          </p>
          <p className="mt-1.5 text-sm font-extrabold">
            <span ref={weapon} />{" "}
            <span ref={mode} className="font-bold opacity-70" />
          </p>
          <p className="mt-0.5 whitespace-pre text-xs font-bold opacity-80">
            <span ref={extras} />
          </p>
          {!touch && (
            <p ref={aimTip} className="mt-1.5 text-xs font-bold text-amber-400">
              Hold {aimKey} to aim
            </p>
          )}
        </div>

        <div
          ref={use}
          className="absolute left-1/2 top-[58%] hidden -translate-x-1/2 flex-col items-center gap-1.5 text-center"
        >
          <p className="flex items-center gap-2.5 text-sm font-extrabold">
            {!touch && (
              <kbd className="grid size-6 place-items-center rounded-sm bg-[#ece9dc] font-display text-sm font-black text-neutral-950 [text-shadow:none]">
                F
              </kbd>
            )}
            <span ref={useLabel} />
          </p>
          <span className="h-1 w-32">
            <span ref={useBar} className="block h-full bg-amber-400" />
          </span>
        </div>
      </div>
    );
  },
);

export default Hud;

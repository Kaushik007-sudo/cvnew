"use client";

import { Camera, Pause, RotateCcw } from "lucide-react";
import {
  useImperativeHandle,
  useMemo,
  useRef,
  type PointerEvent,
  type Ref,
} from "react";
import type { HudFrame } from "@/lib/redline-reign/engine";
import type { TouchControl } from "./use-race-controls";

export type RaceHudHandle = { update: (frame: HudFrame) => void };

type RaceHudProps = {
  ref: Ref<RaceHudHandle>;
  outline: Array<{ x: number; z: number }>;
  racers: number;
  touch: boolean;
  countdown: number | null;
  message: string;
  onPause: () => void;
  onCamera: () => void;
  onReset: () => void;
  onControl: (control: TouchControl, down: boolean) => void;
};

const MAP_SIZE = 100;
const DIAL_LENGTH = 212;

export function formatTime(milliseconds: number) {
  const total = Math.max(0, Math.round(milliseconds));
  const minutes = Math.floor(total / 60_000);
  const seconds = Math.floor((total % 60_000) / 1000);
  const rest = String(total % 1000).padStart(3, "0");
  return `${minutes}:${String(seconds).padStart(2, "0")}.${rest}`;
}

export function ordinal(position: number) {
  return ["st", "nd", "rd"][position - 1] ?? "th";
}

function fitMap(outline: RaceHudProps["outline"]) {
  const xs = outline.map((point) => point.x);
  const zs = outline.map((point) => point.z);
  const minX = Math.min(...xs);
  const minZ = Math.min(...zs);
  const width = Math.max(...xs) - minX;
  const depth = Math.max(...zs) - minZ;
  const scale = (MAP_SIZE - 12) / Math.max(width, depth, 1);
  const padX = (MAP_SIZE - width * scale) / 2;
  const padZ = (MAP_SIZE - depth * scale) / 2;
  return (x: number, z: number) => ({
    x: padX + (x - minX) * scale,
    y: padZ + (z - minZ) * scale,
  });
}

/** Race overlay. Values change every frame, so they skip React rendering. */
export default function RaceHud({
  ref,
  outline,
  racers,
  touch,
  countdown,
  message,
  onPause,
  onCamera,
  onReset,
  onControl,
}: RaceHudProps) {
  const position = useRef<HTMLSpanElement>(null);
  const suffix = useRef<HTMLSpanElement>(null);
  const lap = useRef<HTMLSpanElement>(null);
  const time = useRef<HTMLSpanElement>(null);
  const speed = useRef<HTMLSpanElement>(null);
  const gear = useRef<HTMLSpanElement>(null);
  const dial = useRef<SVGPathElement>(null);
  const nitro = useRef<HTMLDivElement>(null);
  const drift = useRef<HTMLDivElement>(null);
  const wrongWay = useRef<HTMLDivElement>(null);
  const lines = useRef<HTMLDivElement>(null);
  const dots = useRef<Array<SVGCircleElement | null>>([]);

  const toMap = useMemo(() => fitMap(outline), [outline]);
  const mapPath = useMemo(
    () =>
      `${outline
        .map((point, index) => {
          const { x, y } = toMap(point.x, point.z);
          return `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
        })
        .join("")}Z`,
    [outline, toMap],
  );

  useImperativeHandle(
    ref,
    () => ({
      update(frame) {
        const text = (element: HTMLElement | null, value: string) => {
          if (element && element.textContent !== value)
            element.textContent = value;
        };
        text(position.current, String(frame.position));
        text(suffix.current, ordinal(frame.position));
        text(lap.current, `${frame.lap}/${frame.laps}`);
        text(time.current, formatTime(frame.time * 1000));
        text(speed.current, String(frame.speedKmh));
        text(gear.current, frame.gear);
        if (dial.current)
          dial.current.style.strokeDashoffset = String(
            DIAL_LENGTH * (1 - frame.speedShare),
          );
        if (nitro.current)
          nitro.current.style.transform = `scaleX(${frame.nitro.toFixed(3)})`;
        if (drift.current) {
          drift.current.style.opacity = frame.drifting ? "1" : "0";
          if (frame.drifting) text(drift.current, `DRIFT ${frame.driftScore}`);
        }
        if (wrongWay.current)
          wrongWay.current.style.opacity = frame.wrongWay ? "1" : "0";
        if (lines.current)
          lines.current.style.opacity = frame.nitroActive
            ? "0.8"
            : String(Math.max(0, frame.speedShare - 0.62) * 0.8);
        frame.cars.forEach((car, index) => {
          const dot = dots.current[index];
          if (!dot) return;
          const { x, y } = toMap(car.x, car.z);
          dot.setAttribute("cx", x.toFixed(1));
          dot.setAttribute("cy", y.toFixed(1));
        });
      },
    }),
    [toMap],
  );

  const holdProps = (control: TouchControl) => ({
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      onControl(control, true);
    },
    onPointerUp: () => onControl(control, false),
    onPointerCancel: () => onControl(control, false),
    onLostPointerCapture: () => onControl(control, false),
    onContextMenu: (event: { preventDefault: () => void }) =>
      event.preventDefault(),
  });
  const pad =
    "pointer-events-auto grid touch-none select-none place-items-center rounded-full border border-white/25 bg-black/35 font-black text-white active:scale-95 active:bg-white/30";
  const tool =
    "pointer-events-auto grid size-10 place-items-center rounded-xl border border-white/15 bg-black/45 text-white hover:bg-white/20";

  return (
    <div className="pointer-events-none absolute inset-0 select-none overflow-hidden text-white [padding:env(safe-area-inset-top)_env(safe-area-inset-right)_env(safe-area-inset-bottom)_env(safe-area-inset-left)]">
      <div
        ref={lines}
        aria-hidden="true"
        className="absolute inset-0 opacity-0 [background:repeating-conic-gradient(from_0deg_at_50%_46%,rgba(255,255,255,0.16)_0deg_0.35deg,transparent_0.35deg_5deg)] [mask-image:radial-gradient(ellipse_at_50%_46%,transparent_52%,black_92%)]"
      />

      <div className="absolute left-4 top-4 flex items-start gap-4 [text-shadow:0_2px_8px_rgb(0_0_0/0.7)] sm:left-6 sm:top-5">
        <p className="font-display font-black italic leading-none">
          <span ref={position} className="text-5xl sm:text-7xl">
            {racers}
          </span>
          <span ref={suffix} className="align-top text-lg sm:text-2xl">
            {ordinal(racers)}
          </span>
          <span className="text-sm text-white/60 sm:text-lg">/{racers}</span>
        </p>
        <dl className="grid grid-cols-[auto_auto] gap-x-3 pt-1 text-xs font-bold sm:text-sm">
          <dt className="text-white/60">LAP</dt>
          <dd>
            <span ref={lap}>1</span>
          </dd>
          <dt className="text-white/60">TIME</dt>
          <dd className="tabular-nums">
            <span ref={time}>0:00.000</span>
          </dd>
        </dl>
      </div>

      <div className="absolute right-3 top-3 flex items-start gap-2 sm:right-5 sm:top-5">
        <svg
          viewBox={`0 0 ${MAP_SIZE} ${MAP_SIZE}`}
          aria-hidden="true"
          className="size-24 rounded-2xl bg-black/35 p-1 sm:size-36"
        >
          <path
            d={mapPath}
            fill="none"
            stroke="#000"
            strokeWidth="6"
            opacity="0.5"
          />
          <path d={mapPath} fill="none" stroke="#fff" strokeWidth="2.6" />
          {Array.from({ length: racers }, (_, index) => racers - 1 - index).map(
            (index) => (
              <circle
                key={index}
                ref={(node) => {
                  dots.current[index] = node;
                }}
                r={index ? 3 : 4.2}
                fill={index ? "#a78bfa" : "#37e6e6"}
                stroke="#05070c"
                strokeWidth="1"
              />
            ),
          )}
        </svg>
        <div className="grid gap-2">
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause race"
            className={tool}
          >
            <Pause size={18} fill="currentColor" />
          </button>
          <button
            type="button"
            onClick={onCamera}
            aria-label="Change camera"
            className={tool}
          >
            <Camera size={18} />
          </button>
          <button
            type="button"
            onClick={onReset}
            aria-label="Put car back on the road"
            className={tool}
          >
            <RotateCcw size={18} />
          </button>
        </div>
      </div>

      <div
        className={`absolute grid justify-items-center ${
          touch
            ? "landscape:left-1/2 landscape:top-2 landscape:origin-top landscape:-translate-x-1/2 landscape:scale-[0.56] portrait:left-4 portrait:top-20 portrait:origin-top-left portrait:scale-[0.62]"
            : "bottom-5 right-6"
        }`}
      >
        <div className="relative size-44">
          <svg viewBox="0 0 120 120" aria-hidden="true" className="size-full">
            <circle cx="60" cy="60" r="56" fill="rgb(5 8 14 / 0.55)" />
            <path
              d="M24.6 95.4A50 50 0 1 1 95.4 95.4"
              fill="none"
              stroke="rgb(255 255 255 / 0.16)"
              strokeWidth="8"
              pathLength={DIAL_LENGTH}
            />
            <path
              ref={dial}
              d="M24.6 95.4A50 50 0 1 1 95.4 95.4"
              fill="none"
              stroke="url(#redline-dial)"
              strokeWidth="8"
              pathLength={DIAL_LENGTH}
              strokeDasharray={DIAL_LENGTH}
              strokeDashoffset={DIAL_LENGTH}
            />
            <defs>
              <linearGradient id="redline-dial" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" stopColor="#37e6e6" />
                <stop offset="0.6" stopColor="#3b9dff" />
                <stop offset="1" stopColor="#8b5cff" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 grid place-content-center text-center">
            <span
              ref={speed}
              className="font-display text-5xl font-black italic leading-none tabular-nums"
            >
              0
            </span>
            <span className="mt-1 text-[0.65rem] font-bold text-white/60">
              KM/H
            </span>
            <span ref={gear} className="mt-1 text-lg font-black text-cyan-300">
              N
            </span>
          </div>
        </div>
        <div className="mt-1 w-44">
          <div className="h-2.5 -skew-x-12 overflow-hidden rounded-sm border border-white/25 bg-black/50">
            <div
              ref={nitro}
              className="h-full origin-left bg-gradient-to-r from-cyan-400 to-blue-500"
            />
          </div>
          <p className="mt-1 text-center text-[0.65rem] font-black text-cyan-200">
            NITRO
          </p>
        </div>
      </div>

      <div className="absolute inset-x-0 top-[30%] grid justify-items-center gap-2 text-center font-display font-black italic [text-shadow:0_3px_14px_rgb(0_0_0/0.75)]">
        <p role="status" className="text-xl sm:text-3xl">
          {message}
        </p>
        {countdown !== null && (
          <p
            key={countdown}
            className={`animate-[redline-pop_0.5s_ease-out] text-8xl motion-reduce:animate-none sm:text-9xl ${
              countdown ? "text-white" : "text-cyan-300"
            }`}
          >
            {countdown || "GO!"}
          </p>
        )}
        <div
          ref={wrongWay}
          className="rounded-lg bg-red-600 px-4 py-1.5 text-xl opacity-0"
        >
          WRONG WAY
        </div>
        <div
          ref={drift}
          className="text-2xl text-violet-300 opacity-0 transition-opacity"
        />
      </div>

      {touch && (
        <>
          <div className="absolute bottom-5 left-4 flex gap-3">
            <button
              type="button"
              aria-label="Steer left"
              className={`${pad} size-20 text-3xl`}
              {...holdProps("left")}
            >
              ◀
            </button>
            <button
              type="button"
              aria-label="Steer right"
              className={`${pad} size-20 text-3xl`}
              {...holdProps("right")}
            >
              ▶
            </button>
          </div>
          <div className="absolute bottom-5 right-4 grid grid-cols-2 gap-3">
            <span />
            <button
              type="button"
              className={`${pad} size-16 border-cyan-300/70 bg-cyan-500/40 text-xs`}
              {...holdProps("nitro")}
            >
              NITRO
            </button>
            <button
              type="button"
              className={`${pad} size-16 text-xs`}
              {...holdProps("brake")}
            >
              BRAKE
            </button>
            <button
              type="button"
              className={`${pad} size-16 border-violet-300/70 bg-violet-500/40 text-xs`}
              {...holdProps("drift")}
            >
              DRIFT
            </button>
          </div>
        </>
      )}
    </div>
  );
}

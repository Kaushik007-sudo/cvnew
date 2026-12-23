"use client";

import {
  ArrowUp,
  Bomb,
  Crosshair,
  Hand,
  HeartPulse,
  Map as MapIcon,
  Pause,
  PersonStanding,
  RefreshCw,
  Repeat2,
} from "lucide-react";
import {
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useRef,
  useState,
} from "react";
import type { IronVeilEngine } from "@/lib/iron-veil/engine";
import type { Action, Hold } from "@/lib/iron-veil/input";

const REACH = 56;

/** On-screen stick, look area, and buttons for phones and tablets. */
export default function TouchControls({ engine }: { engine: IronVeilEngine }) {
  const { controls } = engine;
  const knob = useRef<HTMLSpanElement>(null);
  const looking = useRef<{ id: number; x: number; y: number } | null>(null);
  const [aiming, setAiming] = useState(false);

  function moveStick(event: ReactPointerEvent<HTMLDivElement>) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const box = event.currentTarget.getBoundingClientRect();
    let x = (event.clientX - box.left - box.width / 2) / REACH;
    let y = (event.clientY - box.top - box.height / 2) / REACH;
    const length = Math.hypot(x, y);
    if (length > 1) {
      x /= length;
      y /= length;
    }
    controls.setStick(Math.abs(x) < 0.14 ? 0 : x, Math.abs(y) < 0.14 ? 0 : y);
    if (knob.current)
      knob.current.style.transform = `translate(${x * REACH * 0.7}px, ${y * REACH * 0.7}px)`;
  }
  function dropStick() {
    controls.setStick(0, 0);
    if (knob.current) knob.current.style.transform = "";
  }

  const round =
    "pointer-events-auto absolute grid touch-none select-none place-items-center rounded-full border border-[#ece9dc]/30 bg-[#0b0f0d]/45 text-[#ece9dc] active:bg-amber-500 active:text-neutral-950";
  const look = {
    onPointerMove(event: ReactPointerEvent) {
      const start = looking.current;
      if (!start || start.id !== event.pointerId) return;
      engine.look(
        (event.clientX - start.x) * 2.1,
        (event.clientY - start.y) * 2.1,
      );
      looking.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
      };
    },
    end(event: ReactPointerEvent) {
      if (looking.current?.id === event.pointerId) looking.current = null;
    },
  };
  const hold = (name: Hold, label: string, place: string, icon: ReactNode) => (
    <button
      type="button"
      aria-label={label}
      className={`${round} ${place}`}
      onContextMenu={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        controls.hold(name, true);
        // The thumb on the trigger can also turn the view.
        if (name === "fire")
          looking.current = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
          };
      }}
      onPointerMove={look.onPointerMove}
      onPointerUp={(event) => {
        controls.hold(name, false);
        look.end(event);
      }}
      onPointerCancel={(event) => {
        controls.hold(name, false);
        look.end(event);
      }}
    >
      {icon}
    </button>
  );
  const tap = (
    action: Action,
    label: string,
    place: string,
    icon: ReactNode,
  ) => (
    <button
      type="button"
      aria-label={label}
      className={`${round} ${place}`}
      onPointerDown={() => engine.act(action)}
    >
      {icon}
    </button>
  );

  return (
    <div className="pointer-events-none absolute inset-0">
      <div
        aria-hidden="true"
        className="pointer-events-auto absolute inset-y-0 right-0 w-3/5 touch-none"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          looking.current = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
          };
        }}
        onPointerMove={look.onPointerMove}
        onPointerUp={look.end}
        onPointerCancel={look.end}
      />
      <div
        aria-label="Move"
        role="application"
        className="pointer-events-auto absolute bottom-5 left-5 grid size-36 touch-none place-items-center rounded-full border border-[#ece9dc]/25 bg-[#0b0f0d]/35"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          moveStick(event);
        }}
        onPointerMove={moveStick}
        onPointerUp={dropStick}
        onPointerCancel={dropStick}
      >
        <span ref={knob} className="size-14 rounded-full bg-[#ece9dc]/55" />
      </div>
      {hold(
        "fire",
        "Fire",
        "bottom-16 right-20 size-20",
        <Crosshair aria-hidden="true" size={34} />,
      )}
      <button
        type="button"
        aria-label="Aim"
        aria-pressed={aiming}
        className={`${round} bottom-36 right-5 size-14 ${aiming ? "!bg-amber-500 !text-neutral-950" : ""}`}
        onPointerDown={() => setAiming(controls.toggleHold("aim"))}
      >
        <span
          aria-hidden="true"
          className="size-5 rounded-full border-[3px] border-current"
        />
      </button>
      {hold(
        "jump",
        "Jump",
        "bottom-3 right-4 size-14",
        <ArrowUp aria-hidden="true" size={24} />,
      )}
      {tap(
        "crouch",
        "Crouch",
        "bottom-3 right-[10.5rem] size-12",
        <PersonStanding aria-hidden="true" size={22} />,
      )}
      {tap(
        "reload",
        "Reload",
        "bottom-[9.5rem] right-24 size-12",
        <RefreshCw aria-hidden="true" size={20} />,
      )}
      {hold(
        "use",
        "Use",
        "bottom-24 right-[11.5rem] size-14",
        <Hand aria-hidden="true" size={24} />,
      )}
      {tap(
        "next",
        "Next weapon",
        "bottom-[13.5rem] right-5 size-12",
        <Repeat2 aria-hidden="true" size={21} />,
      )}
      {tap(
        "detonate",
        "Set off charges",
        "bottom-[13rem] right-[5.5rem] size-11",
        <Bomb aria-hidden="true" size={19} />,
      )}
      {hold(
        "heal",
        "Use medkit",
        "bottom-44 left-6 size-12",
        <HeartPulse aria-hidden="true" size={21} />,
      )}
      {tap(
        "map",
        "Map",
        "bottom-44 left-[5.5rem] size-12",
        <MapIcon aria-hidden="true" size={20} />,
      )}
      {tap(
        "pause",
        "Pause",
        "right-4 top-4 size-10",
        <Pause aria-hidden="true" size={18} />,
      )}
    </div>
  );
}

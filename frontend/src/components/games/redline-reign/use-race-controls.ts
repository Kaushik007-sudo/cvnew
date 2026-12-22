"use client";

import { useCallback, useEffect, useRef } from "react";
import type { RedlineEngine } from "@/lib/redline-reign/engine";

export type TouchControl = "left" | "right" | "brake" | "drift" | "nitro";

const KEY_ACTIONS: Record<string, TouchControl | "throttle"> = {
  ArrowUp: "throttle",
  KeyW: "throttle",
  ArrowDown: "brake",
  KeyS: "brake",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  Space: "drift",
  ShiftLeft: "nitro",
  ShiftRight: "nitro",
  KeyN: "nitro",
};

type RaceControlOptions = {
  engine: RedlineEngine | null;
  active: boolean;
  /** Touch players accelerate automatically. */
  autoThrottle: boolean;
  onPause: () => void;
};

/** Combines keyboard, touch, and gamepad into one driver input. */
export function useRaceControls({
  engine,
  active,
  autoThrottle,
  onPause,
}: RaceControlOptions) {
  const held = useRef(new Set<string>());
  const pauseHeld = useRef(false);

  const apply = useCallback(() => {
    if (!engine) return;
    const down = (name: string) => held.current.has(name);
    const pad = navigator.getGamepads?.().find((item) => item?.connected);
    const button = (index: number) => pad?.buttons[index]?.value ?? 0;
    const stick = pad?.axes[0] ?? 0;

    const keys = (down("right") ? 1 : 0) - (down("left") ? 1 : 0);
    const padSteer =
      (button(15) ? 1 : 0) - (button(14) ? 1 : 0) ||
      (Math.abs(stick) > 0.12 ? stick : 0);
    const brake = Math.max(down("brake") ? 1 : 0, button(6));
    engine.setInput({
      steer: Math.max(-1, Math.min(1, keys + padSteer)),
      brake,
      throttle: Math.max(
        down("throttle") || (autoThrottle && !brake) ? 1 : 0,
        button(7),
      ),
      handbrake: down("drift") || button(1) > 0.5,
      nitro: down("nitro") || button(0) > 0.5,
    });

    const pausePressed = button(9) > 0.5;
    if (pausePressed && !pauseHeld.current) onPause();
    pauseHeld.current = pausePressed;
  }, [autoThrottle, engine, onPause]);

  const press = useCallback((control: TouchControl, isDown: boolean) => {
    if (isDown) held.current.add(control);
    else held.current.delete(control);
  }, []);

  useEffect(() => {
    if (!active || !engine) return;
    const pressed = held.current;

    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const action = KEY_ACTIONS[event.code];
      if (action) {
        event.preventDefault();
        pressed.add(action);
        return;
      }
      if (event.repeat) return;
      if (event.code === "KeyP" || event.code === "Escape") onPause();
      if (event.code === "KeyC") engine?.cycleCamera();
      if (event.code === "KeyR") engine?.resetPlayer();
    }
    function onKeyUp(event: KeyboardEvent) {
      const action = KEY_ACTIONS[event.code];
      if (action) pressed.delete(action);
    }
    // Losing focus would leave keys stuck down.
    function onBlur() {
      pressed.clear();
      onPause();
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      pressed.clear();
    };
  }, [active, engine, onPause]);

  return { apply, press };
}

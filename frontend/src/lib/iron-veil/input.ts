import type { PlayerInput } from "./state";

export type Hold =
  | "forward"
  | "back"
  | "left"
  | "right"
  | "sprint"
  | "jump"
  | "fire"
  | "aim"
  | "use"
  | "heal"
  | "leanLeft"
  | "leanRight";
export type Action =
  | "crouch"
  | "prone"
  | "reload"
  | "mode"
  | "grenade"
  | "detonate"
  | "nightVision"
  | "map"
  | "objectives"
  | "pause"
  | "next"
  | "previous"
  | "last"
  | "slot1"
  | "slot2"
  | "slot3"
  | "slot4"
  | "slot5"
  | "slot6";

const HOLDS: Record<string, Hold> = {
  KeyW: "forward",
  ArrowUp: "forward",
  KeyS: "back",
  ArrowDown: "back",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
  ShiftLeft: "sprint",
  ShiftRight: "sprint",
  Space: "jump",
  KeyF: "use",
  KeyH: "heal",
  KeyQ: "leanLeft",
  KeyE: "leanRight",
};
const ACTIONS: Record<string, Action> = {
  KeyC: "crouch",
  KeyZ: "prone",
  KeyX: "prone",
  KeyR: "reload",
  KeyV: "mode",
  KeyG: "grenade",
  KeyT: "detonate",
  KeyN: "nightVision",
  KeyM: "map",
  Tab: "objectives",
  KeyP: "pause",
  Escape: "pause",
  KeyB: "last",
  Digit1: "slot1",
  Digit2: "slot2",
  Digit3: "slot3",
  Digit4: "slot4",
  Digit5: "slot5",
  Digit6: "slot6",
};
const PAD_HOLDS: Array<[number, Hold]> = [
  [7, "fire"],
  [6, "aim"],
  [0, "jump"],
  [2, "use"],
  [10, "sprint"],
  [12, "heal"],
];
const PAD_ACTIONS: Array<[number, Action]> = [
  [1, "crouch"],
  [3, "next"],
  [5, "grenade"],
  [4, "reload"],
  [9, "pause"],
  [8, "map"],
  [11, "nightVision"],
  [13, "detonate"],
  [15, "mode"],
];

export type ControlEvents = {
  look: (dx: number, dy: number) => void;
  action: (action: Action) => void;
  /** The mouse was let go, for example with Escape. */
  released: () => void;
};

/** How far fingers must slide on a trackpad or a touch mouse to change weapon. */
const SWIPE = 140;

/** True for one click of a wheel, false for sliding fingers. */
function isNotch(event: WheelEvent) {
  if (event.deltaMode !== 0) return true;
  const { wheelDeltaY } = event as WheelEvent & { wheelDeltaY?: number };
  if (!wheelDeltaY) return Math.abs(event.deltaY) >= 100;
  // Smooth scrolling always reports three times the distance.
  return (
    wheelDeltaY % 120 === 0 &&
    Math.abs(Math.abs(wheelDeltaY) - Math.abs(event.deltaY) * 3) > 1
  );
}

/** Keyboard, mouse, gamepad, and on-screen controls in one place. */
export class Controls {
  active = false;
  toggleAim = false;
  locked = false;
  private readonly stick = { x: 0, y: 0 };
  private readonly held = new Set<Hold>();
  private readonly padHeld = new Set<number>();
  private aimOn = false;
  private lastWheel = 0;
  private swipe = 0;
  /** Option on a Mac. It aims, because an Apple mouse cannot press both buttons at once. */
  private alt = false;
  private readonly undo: Array<() => void> = [];

  constructor(
    private readonly element: HTMLElement,
    private readonly events: ControlEvents,
  ) {
    const listen = <K extends keyof WindowEventMap>(
      target: EventTarget,
      type: K,
      handler: (event: WindowEventMap[K]) => void,
      options?: AddEventListenerOptions,
    ) => {
      target.addEventListener(type, handler as EventListener, options);
      this.undo.push(() =>
        target.removeEventListener(type, handler as EventListener, options),
      );
    };
    // Mouse moves are no guide: browsers also send some with old key states.
    const readAlt = (event: KeyboardEvent) => {
      this.alt =
        this.active &&
        (event.key === "Alt" ? event.type === "keydown" : event.altKey);
    };
    listen(window, "keydown", (event) => {
      readAlt(event);
      // On Windows, Alt would open the browser menu.
      if (this.active && event.key === "Alt") event.preventDefault();
      if (!this.active || event.ctrlKey || event.metaKey) return;
      const hold = HOLDS[event.code];
      const action = ACTIONS[event.code];
      if (!hold && !action) return;
      event.preventDefault();
      if (hold) this.held.add(hold);
      else if (!event.repeat) this.events.action(action);
    });
    listen(window, "keyup", (event) => {
      readAlt(event);
      if (this.active && event.key === "Alt") event.preventDefault();
      const hold = HOLDS[event.code];
      if (hold) this.held.delete(hold);
    });
    listen(window, "blur", () => this.reset());
    listen(element, "mousedown", (event) => {
      if (!this.active) return;
      event.preventDefault();
      if (!this.locked && this.canLock) {
        this.lock();
        return;
      }
      if (event.button === 0) this.held.add("fire");
      if (event.button === 2) {
        if (this.toggleAim) this.aimOn = !this.aimOn;
        else this.held.add("aim");
      }
      if (event.button === 1) this.events.action("last");
    });
    listen(window, "mouseup", (event) => {
      if (event.button === 0) this.held.delete("fire");
      if (event.button === 2) this.held.delete("aim");
    });
    listen(element, "contextmenu", (event) => event.preventDefault());
    listen(window, "mousemove", (event) => {
      if (!this.active || (this.canLock && !this.locked)) return;
      // Some browsers report one huge jump now and then.
      if (Math.abs(event.movementX) > 400 || Math.abs(event.movementY) > 400)
        return;
      this.events.look(event.movementX, event.movementY);
    });
    listen(
      element,
      "wheel",
      (event) => {
        if (!this.active) return;
        event.preventDefault();
        const pause = event.timeStamp - this.lastWheel;
        if (isNotch(event)) {
          if (pause < 110) return;
        } else {
          // One weapon for each deliberate swipe, however long it rolls on.
          if (pause > 180) this.swipe = 0;
          this.lastWheel = event.timeStamp;
          const before = Math.abs(this.swipe);
          this.swipe += event.deltaY;
          if (before >= SWIPE || Math.abs(this.swipe) < SWIPE) return;
          this.swipe = Math.sign(this.swipe) * 1e6;
        }
        this.lastWheel = event.timeStamp;
        this.events.action(event.deltaY > 0 ? "next" : "previous");
      },
      { passive: false },
    );
    const onLock = () => {
      const now = document.pointerLockElement === this.element;
      const lost = this.locked && !now;
      this.locked = now;
      if (lost) {
        this.reset();
        if (this.active) this.events.released();
      }
    };
    document.addEventListener("pointerlockchange", onLock);
    this.undo.push(() =>
      document.removeEventListener("pointerlockchange", onLock),
    );
  }

  get canLock() {
    return (
      "requestPointerLock" in this.element &&
      !window.matchMedia("(pointer: coarse)").matches
    );
  }

  lock() {
    if (!this.canLock || this.locked) return;
    const fail = () => undefined;
    try {
      // Raw mouse movement feels better where the browser has it.
      const request = this.element.requestPointerLock({
        unadjustedMovement: true,
      }) as Promise<void> | undefined;
      request?.catch((error: Error) => {
        if (error.name === "NotSupportedError")
          (
            this.element.requestPointerLock() as Promise<void> | undefined
          )?.catch(fail);
      });
    } catch {
      fail();
    }
  }

  unlock() {
    if (document.pointerLockElement === this.element) {
      this.locked = false;
      document.exitPointerLock();
    }
  }

  hold(name: Hold, down: boolean) {
    if (down) this.held.add(name);
    else this.held.delete(name);
  }

  /** From the on-screen stick, -1 to 1. Up is negative. */
  setStick(x: number, y: number) {
    this.stick.x = x;
    this.stick.y = y;
  }

  toggleHold(name: Hold) {
    this.hold(name, !this.held.has(name));
    return this.held.has(name);
  }

  isHeld(name: Hold) {
    return this.held.has(name);
  }

  reset() {
    this.held.clear();
    this.aimOn = this.alt = false;
    this.stick.x = this.stick.y = 0;
  }

  read(dt: number): PlayerInput {
    const pad = navigator
      .getGamepads?.()
      .find((item) => item?.connected && item.mapping === "standard");
    const down = (name: Hold) =>
      this.held.has(name) ||
      Boolean(
        pad &&
        PAD_HOLDS.some(
          ([button, hold]) =>
            hold === name && pad.buttons[button]?.value > 0.35,
        ),
      );
    let forward =
      (down("forward") ? 1 : 0) - (down("back") ? 1 : 0) - this.stick.y;
    let right = (down("right") ? 1 : 0) - (down("left") ? 1 : 0) + this.stick.x;
    if (pad) {
      const axis = (index: number) =>
        Math.abs(pad.axes[index] ?? 0) > 0.14 ? pad.axes[index] : 0;
      forward -= axis(1);
      right += axis(0);
      const lookX = axis(2);
      const lookY = axis(3);
      if (lookX || lookY)
        this.events.look(
          Math.sign(lookX) * lookX ** 2 * dt * 1500,
          Math.sign(lookY) * lookY ** 2 * dt * 1000,
        );
      for (const [button, action] of PAD_ACTIONS) {
        const pressed = pad.buttons[button]?.pressed ?? false;
        if (pressed && !this.padHeld.has(button)) this.events.action(action);
        if (pressed) this.padHeld.add(button);
        else this.padHeld.delete(button);
      }
    }
    return {
      forward: Math.max(-1, Math.min(1, forward)),
      right: Math.max(-1, Math.min(1, right)),
      sprint: down("sprint") || this.stick.y < -0.96,
      jump: down("jump"),
      fire: down("fire"),
      aim: down("aim") || this.aimOn || this.alt,
      use: down("use"),
      heal: down("heal"),
      lean: (down("leanRight") ? 1 : 0) - (down("leanLeft") ? 1 : 0),
    };
  }

  dispose() {
    this.unlock();
    for (const run of this.undo) run();
  }
}

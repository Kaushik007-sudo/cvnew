import type { VoiceLine } from "./state";
import type { WeaponId } from "./weapons";
import type { SurfaceKind } from "./world";

type Point = { x: number; y: number; z: number };
type Fill = (sample: number, time: number) => number;
type PlayOptions = {
  at?: Point;
  gain?: number;
  rate?: number;
  /** Metres where the sound is half as loud. */
  reach?: number;
  /** Share sent to the echo. */
  echo?: number;
  delay?: number;
  low?: number;
};

export type AudioVolumes = { master: number; music: number; speech: boolean };

const noise = () => Math.random() * 2 - 1;

/** One-pole low-pass filter with its own memory. */
function lowPass(rate: number) {
  let memory = 0;
  return (value: number, cutoff: number) => {
    const share = 1 - Math.exp((-2 * Math.PI * cutoff) / rate);
    memory += (value - memory) * share;
    return memory;
  };
}

type Shot = {
  /** Seconds the report rings. */
  body: number;
  thump: number;
  crack: number;
  bright: number;
  tail: number;
  click: number;
  loud: number;
  reach: number;
};

/** How each weapon sounds. */
const SHOTS: Record<WeaponId, Shot | null> = {
  vk74: {
    body: 0.05,
    thump: 105,
    crack: 1,
    bright: 6200,
    tail: 0.32,
    click: 0.25,
    loud: 0.95,
    reach: 60,
  },
  mr4: {
    body: 0.026,
    thump: 170,
    crack: 0.34,
    bright: 2500,
    tail: 0.06,
    click: 0.8,
    loud: 0.42,
    reach: 13,
  },
  kestrel: {
    body: 0.034,
    thump: 165,
    crack: 0.75,
    bright: 7200,
    tail: 0.18,
    click: 0.4,
    loud: 0.72,
    reach: 45,
  },
  breacher: {
    body: 0.09,
    thump: 66,
    crack: 1.1,
    bright: 4300,
    tail: 0.5,
    click: 0.15,
    loud: 1.15,
    reach: 65,
  },
  longbow: {
    body: 0.075,
    thump: 74,
    crack: 1.4,
    bright: 8200,
    tail: 0.75,
    click: 0.2,
    loud: 1.2,
    reach: 90,
  },
  p9s: {
    body: 0.02,
    thump: 210,
    crack: 0.26,
    bright: 2100,
    tail: 0.05,
    click: 0.9,
    loud: 0.36,
    reach: 9,
  },
  knife: null,
  grenade: null,
  charge: null,
};

const LINES: Record<VoiceLine, string[]> = {
  curious: [
    "Did you hear that?",
    "What was that?",
    "Someone there?",
    "Hold on. I heard something.",
  ],
  contact: [
    "Contact! Open fire!",
    "Intruder! Over there!",
    "Enemy spotted!",
    "There! Shoot!",
  ],
  backup: ["Need backup, now!", "All units, on me!", "Raise the alarm!"],
  search: [
    "Spread out. Find him.",
    "Check behind the crates.",
    "Keep looking.",
  ],
  lost: ["Lost him.", "Where did he go?", "No sign of him."],
  hurt: ["I'm hit!", "Aah! I'm hit!"],
  reloading: ["Reloading! Cover me!", "Changing magazine!"],
  grenade: ["Grenade out!", "Throwing a grenade!"],
  body: ["Man down! We have an intruder!", "He's dead! Sound the alarm!"],
  chat: [
    "Cold night. I need a coffee.",
    "Any news from the depot?",
    "They say an inspection is coming.",
    "My shift ends at six.",
    "Keep your eyes on the tree line.",
    "The generator is acting up again.",
    "Did you see the match yesterday?",
    "Quiet tonight. Too quiet.",
  ],
  allclear: [
    "All clear. Back to your post.",
    "Nothing here. Must have been a fox.",
    "False alarm.",
  ],
};

export function voiceLine(line: VoiceLine) {
  const list = LINES[line];
  return list[Math.floor(Math.random() * list.length)];
}

const SURFACES: Record<
  string,
  { bright: number; low: number; length: number; grit: number }
> = {
  ground: { bright: 900, low: 0.5, length: 0.13, grit: 0.35 },
  gravel: { bright: 3800, low: 0.25, length: 0.17, grit: 1 },
  concrete: { bright: 2300, low: 0.6, length: 0.07, grit: 0.18 },
  metal: { bright: 3200, low: 0.5, length: 0.2, grit: 0.1 },
  wood: { bright: 1200, low: 1, length: 0.1, grit: 0.08 },
  water: { bright: 1900, low: 0.35, length: 0.26, grit: 0.55 },
};

function stepKind(surface: SurfaceKind) {
  if (surface in SURFACES) return surface as string;
  if (surface === "corrugated" || surface === "mesh") return "metal";
  return "concrete";
}

/** All sound is synthesised, so the game downloads no audio files. */
export class IronAudio {
  private context: AudioContext | null = null;
  private master!: GainNode;
  private effects!: GainNode;
  private echo!: GainNode;
  private musicBus!: GainNode;
  private ambience!: GainNode;
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly loops = new Map<
    string,
    {
      gain: GainNode;
      filter: BiquadFilterNode;
      pan: StereoPannerNode;
      source: AudioBufferSourceNode;
    }
  >();
  private volumes: AudioVolumes = { master: 0.8, music: 0.5, speech: true };
  private readonly ear = { x: 0, y: 0, z: 0, yaw: 0 };
  private blocked: (at: Point) => boolean = () => false;
  private readonly pads: Array<{
    oscillator: OscillatorNode;
    gain: GainNode;
    root: number;
  }> = [];
  private padFilter: BiquadFilterNode | null = null;
  private tension = 0;
  private nextBeat = 0;
  private beat = 0;
  private birdIn = 3;
  private distantIn = 12;
  private ducked = false;
  private spoken = 0;
  private queue: Array<{ text: string; done?: () => void }> = [];
  private speaking = false;
  private timer: ReturnType<typeof setTimeout> | null = null;

  /** Must be called from a tap or key press; browsers block sound before that. */
  start() {
    if (this.context) {
      void this.context.resume().catch(() => undefined);
      return;
    }
    if (typeof AudioContext === "undefined") return;
    try {
      this.build(new AudioContext());
    } catch {
      // Sound is optional: the mission still works without it.
      this.context = null;
    }
  }

  private build(context: AudioContext) {
    this.context = context;
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 7;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.18;
    limiter.connect(context.destination);
    const bus = (gain: number, into: AudioNode) => {
      const node = context.createGain();
      node.gain.value = gain;
      node.connect(into);
      return node;
    };
    this.master = bus(this.volumes.master, limiter);
    this.effects = bus(1, this.master);
    this.ambience = bus(0.8, this.master);
    this.musicBus = bus(this.volumes.music * 0.5, this.master);
    const reverb = context.createConvolver();
    reverb.buffer = this.make(
      1.9,
      2,
      (_, t) =>
        noise() *
        Math.exp(-t * 3.4) *
        (t < 0.012 ? 0 : 1) *
        (1 + (Math.abs(t - 0.19) < 0.02 ? 1.4 : 0)),
    );
    const dull = context.createBiquadFilter();
    dull.type = "lowpass";
    dull.frequency.value = 2400;
    reverb.connect(dull).connect(this.master);
    this.echo = bus(0.5, reverb);
    this.buildEffects();
    this.buildLoops();
    this.buildMusic();
  }

  private make(seconds: number, channels: number, fill: Fill) {
    const context = this.context as AudioContext;
    const length = Math.ceil(seconds * context.sampleRate);
    const buffer = context.createBuffer(channels, length, context.sampleRate);
    for (let c = 0; c < channels; c += 1) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < length; i += 1)
        data[i] = fill(i, i / context.sampleRate);
    }
    return buffer;
  }

  private add(name: string, seconds: number, fill: Fill, peak = 0.9) {
    const buffer = this.make(seconds, 1, fill);
    const data = buffer.getChannelData(0);
    let top = 0;
    for (const value of data) top = Math.max(top, Math.abs(value));
    const scale = peak / (top || 1);
    const fade = Math.min(data.length, 400);
    for (let i = 0; i < data.length; i += 1)
      data[i] *= scale * Math.min(1, (data.length - i) / fade);
    this.buffers.set(name, buffer);
  }

  private buildEffects() {
    const rate = (this.context as AudioContext).sampleRate;
    const sine = (frequency: number, time: number) =>
      Math.sin(2 * Math.PI * frequency * time);
    /** A short metal contact at one moment. */
    const tick = (time: number, at: number, pitch: number, length = 0.018) =>
      time < at
        ? 0
        : (noise() * 0.6 +
            sine(pitch, time) * 0.5 +
            sine(pitch * 1.71, time) * 0.35) *
          Math.exp(-(time - at) / length);

    for (const [id, shot] of Object.entries(SHOTS)) {
      if (!shot) continue;
      const smooth = lowPass(rate);
      const deep = lowPass(rate);
      const tail = lowPass(rate);
      this.add(`shot-${id}`, 0.25 + shot.tail * 2.2, (_, t) => {
        const crack =
          smooth(noise(), shot.bright * Math.exp(-t * 14) + 260) *
          Math.exp(-t / shot.body) *
          shot.crack *
          2.4;
        const thump =
          Math.sin(2 * Math.PI * shot.thump * (t + 0.02 * Math.exp(-t * 60))) *
          Math.exp(-t / (shot.body * 1.6)) *
          0.85;
        const rumble =
          deep(noise(), 190) *
          Math.exp(-t / (shot.tail * 0.55)) *
          2.1 *
          Math.min(1, shot.tail * 4);
        const air =
          tail(noise(), 1500 * Math.exp(-t * 3) + 200) *
          Math.exp(-t / (shot.tail * 0.8)) *
          0.34 *
          Math.min(1, shot.tail * 3);
        const attack = Math.min(1, t * 2600);
        const drive = (crack + thump + rumble + air) * attack;
        const action =
          shot.click *
          0.18 *
          (tick(t, 0.028, 2600, 0.012) + tick(t, 0.062, 1900, 0.016));
        return Math.tanh(drive * 1.7) + action;
      });
    }
    const far = lowPass(rate);
    this.add(
      "shot-far",
      1.7,
      (_, t) =>
        far(noise(), 420 * Math.exp(-t * 1.6) + 70) *
        (Math.exp(-t * 4.4) +
          0.35 * Math.exp(-(((t - 0.34) / 0.12) ** 2)) +
          0.2 * Math.exp(-(((t - 0.72) / 0.2) ** 2))) *
        Math.min(1, t * 90),
    );

    const boom = lowPass(rate);
    const debris = lowPass(rate);
    this.add("explosion", 3.2, (_, t) => {
      const blast =
        boom(noise(), 2600 * Math.exp(-t * 7) + 85) * Math.exp(-t * 1.7) * 3.4;
      const sub =
        Math.sin(2 * Math.PI * (34 * t + 9 * (1 - Math.exp(-t * 9)))) *
        Math.exp(-t * 2.6) *
        1.2;
      const bits = Math.random() < 0.0022 * Math.exp(-t) ? noise() * 4 : 0;
      return Math.tanh((blast + sub) * 1.5) + debris(bits, 3400) * 0.5;
    });

    const click = (
      name: string,
      seconds: number,
      list: Array<[at: number, pitch: number, gain: number, length?: number]>,
      slide?: [from: number, to: number, tone: number],
    ) => {
      const rub = lowPass(rate);
      this.add(
        name,
        seconds,
        (_, t) => {
          let value = 0;
          for (const [at, pitch, gain, length] of list)
            value += tick(t, at, pitch, length) * gain;
          if (slide && t > slide[0] && t < slide[1])
            value +=
              rub(noise(), slide[2]) *
              0.35 *
              Math.sin(((t - slide[0]) / (slide[1] - slide[0])) * Math.PI);
          return value;
        },
        0.7,
      );
    };
    click(
      "mag-out",
      0.3,
      [
        [0.01, 1500, 0.8],
        [0.07, 900, 0.5, 0.03],
      ],
      [0.05, 0.24, 2600],
    );
    click(
      "mag-in",
      0.32,
      [
        [0.1, 760, 1, 0.032],
        [0.125, 2100, 0.7],
      ],
      [0, 0.11, 2200],
    );
    click(
      "bolt",
      0.34,
      [
        [0.02, 1700, 0.6],
        [0.11, 1250, 0.8, 0.025],
        [0.2, 2300, 1, 0.022],
      ],
      [0.02, 0.2, 3600],
    );
    click(
      "pump",
      0.42,
      [
        [0.02, 900, 0.8, 0.03],
        [0.14, 1300, 0.7, 0.03],
        [0.28, 820, 1, 0.04],
      ],
      [0.03, 0.3, 3000],
    );
    click(
      "shell-in",
      0.2,
      [
        [0.03, 1100, 0.7, 0.025],
        [0.09, 1900, 0.7],
      ],
      [0, 0.08, 2400],
    );
    click("dry", 0.1, [[0.005, 2700, 1, 0.012]]);
    click("draw", 0.3, [[0.16, 1300, 0.35, 0.03]], [0, 0.22, 1500]);
    click("beep-ui", 0.06, [[0.002, 1900, 0.8, 0.012]]);
    click("handle", 0.35, [
      [0.01, 1100, 0.9, 0.03],
      [0.07, 640, 0.7, 0.05],
    ]);
    this.add(
      "casing",
      0.35,
      (_, t) =>
        [0.02, 0.11, 0.17, 0.205].reduce(
          (sum, at, k) =>
            sum +
            (t < at
              ? 0
              : (sine(4300 + k * 260, t) + sine(6900 + k * 170, t) * 0.6) *
                Math.exp(-(t - at) / 0.02) *
                (1 - k * 0.2)),
          0,
        ),
      0.5,
    );

    const swish = lowPass(rate);
    this.add(
      "swish",
      0.28,
      (_, t) =>
        swish(noise(), 700 + 3600 * Math.sin((t / 0.28) * Math.PI)) *
        Math.sin((t / 0.28) * Math.PI) ** 2,
    );
    const flesh = lowPass(rate);
    this.add(
      "flesh",
      0.2,
      (_, t) =>
        flesh(noise(), 1500 * Math.exp(-t * 22) + 160) * Math.exp(-t * 24) * 2 +
        sine(95, t) * Math.exp(-t * 34),
    );
    const fall = lowPass(rate);
    this.add(
      "body",
      0.55,
      (_, t) =>
        fall(noise(), 420) *
        (Math.exp(-t * 16) + 0.7 * Math.exp(-(((t - 0.17) / 0.05) ** 2))),
    );
    const snap = lowPass(rate);
    this.add(
      "whiz",
      0.22,
      (_, t) =>
        snap(noise(), 7600 * Math.exp(-t * 13) + 700) * Math.exp(-t * 26) * 2 +
        noise() * 0.5 * Math.exp(-t * 180),
    );
    this.add(
      "ricochet",
      0.6,
      (_, t) =>
        sine(2500 * Math.exp(-t * 1.3), t) * Math.exp(-t * 7) * 0.5 +
        noise() * Math.exp(-t * 70),
    );

    for (const [name, spec] of Object.entries(SURFACES))
      for (let k = 0; k < 3; k += 1) {
        const top = lowPass(rate);
        const bottom = lowPass(rate);
        const bright = spec.bright * (0.85 + Math.random() * 0.3);
        const heel = 0.035 + Math.random() * 0.02;
        this.add(
          `step-${name}-${k}`,
          spec.length * 2.4,
          (_, t) => {
            const shape =
              Math.exp(-t / (spec.length * 0.32)) +
              0.7 * Math.exp(-(((t - heel) / (spec.length * 0.24)) ** 2));
            const grit = Math.random() < 0.22 ? noise() * spec.grit * 2.4 : 0;
            const ring =
              name === "metal"
                ? (sine(420 + k * 37, t) + sine(1130, t) * 0.5) *
                  0.12 *
                  Math.exp(-t * 11)
                : 0;
            return (
              (top(noise() * 0.6 + grit, bright) * shape +
                bottom(noise(), 130) * Math.exp(-t * 32) * 3.2 * spec.low +
                ring) *
              Math.min(1, t * 700)
            );
          },
          0.6,
        );
      }

    const chips = lowPass(rate);
    this.add(
      "impact-concrete",
      0.3,
      (_, t) =>
        chips(noise(), 5200 * Math.exp(-t * 14) + 500) *
          Math.exp(-t * 21) *
          1.6 +
        (Math.random() < 0.02 ? noise() * Math.exp(-t * 12) : 0),
    );
    this.add(
      "impact-metal",
      0.4,
      (_, t) =>
        (sine(1240, t) * 0.5 + sine(2790, t) * 0.4 + sine(4100, t) * 0.3) *
          Math.exp(-t * 15) +
        noise() * Math.exp(-t * 90),
    );
    const knock = lowPass(rate);
    this.add(
      "impact-wood",
      0.2,
      (_, t) =>
        knock(noise(), 1800) * Math.exp(-t * 36) * 2 +
        sine(290, t) * Math.exp(-t * 40),
    );
    const dirt = lowPass(rate);
    this.add(
      "impact-ground",
      0.25,
      (_, t) => dirt(noise(), 1000) * Math.exp(-t * 24),
    );
    this.add("glass", 1.1, (_, t) => {
      let value = noise() * Math.exp(-t * 32) * 0.8;
      for (let k = 0; k < 9; k += 1) {
        const at = k * k * 0.011;
        if (t > at)
          value += sine(2600 + k * 577, t) * Math.exp(-(t - at) * 15) * 0.2;
      }
      return value + (Math.random() < 0.006 ? noise() * Math.exp(-t * 3) : 0);
    });
    const hinge = lowPass(rate);
    this.add(
      "door",
      0.75,
      (_, t) => {
        const creak =
          Math.sin(2 * Math.PI * (170 * t + 14 * Math.sin(t * 13))) > 0.93
            ? 0.5
            : 0;
        return (
          tick(t, 0.01, 900, 0.03) +
          hinge(creak + noise() * 0.12, 1300) *
            Math.sin(Math.min(1, t / 0.7) * Math.PI) +
          tick(t, 0.6, 420, 0.05) * 0.5
        );
      },
      0.7,
    );
    const slab = lowPass(rate);
    this.add(
      "door-steel",
      0.95,
      (_, t) =>
        tick(t, 0.01, 700, 0.05) +
        slab(noise(), 700) * 0.3 * Math.sin(Math.min(1, t / 0.8) * Math.PI) +
        (t > 0.68
          ? (sine(118, t) + sine(207, t) * 0.6 + slab(noise(), 500)) *
            Math.exp(-(t - 0.68) * 13)
          : 0),
      0.8,
    );
    this.add(
      "bounce",
      0.16,
      (_, t) => (sine(820, t) + sine(1730, t) * 0.6) * Math.exp(-t * 38),
    );
    const wrap = lowPass(rate);
    this.add(
      "heal",
      0.9,
      (_, t) =>
        wrap(noise(), 2700) *
        Math.max(0, Math.sin(t * 15)) *
        Math.exp(-t * 1.6),
    );
    const cloth = lowPass(rate);
    this.add(
      "pickup",
      0.3,
      (_, t) =>
        cloth(noise(), 2100) * Math.exp(-t * 11) +
        tick(t, 0.08, 1500, 0.03) * 0.8,
      0.6,
    );
    const splash = lowPass(rate);
    this.add(
      "splash",
      0.6,
      (_, t) =>
        splash(noise(), 2400 * Math.exp(-t * 4) + 300) * Math.exp(-t * 7),
    );
    const grunt = lowPass(rate);
    this.add("grunt", 0.32, (_, t) => {
      const pitch = 128 - 90 * t;
      const buzz = ((t * pitch) % 1) * 2 - 1;
      return (
        grunt(buzz + noise() * 0.35, 780 - t * 900) *
        Math.sin(Math.min(1, t / 0.32) * Math.PI) ** 0.7
      );
    });
    const roll = lowPass(rate);
    this.add(
      "thunder",
      5,
      (_, t) =>
        roll(noise(), 900 * Math.exp(-t * 2.4) + 65) *
        (Math.exp(-t * 5) * 1.4 +
          Math.exp(-t * 0.75) *
            (0.55 + 0.45 * Math.sin(t * 7.3) * Math.sin(t * 3.1))) *
        Math.min(1, t * 30),
    );
    this.add(
      "beep",
      0.12,
      (_, t) => sine(1850, t) * Math.min(1, (0.12 - t) * 60),
      0.35,
    );
    this.add(
      "radio-on",
      0.16,
      (_, t) => (noise() * 0.5 + (t > 0.09 ? sine(1320, t) * 0.5 : 0)) * 0.6,
      0.28,
    );
    this.add(
      "good",
      0.75,
      (_, t) =>
        sine(t < 0.13 ? 587 : 880, t) *
        Math.exp(-(t < 0.13 ? t : t - 0.13) * 6.5),
      0.32,
    );
    this.add(
      "bad",
      0.7,
      (_, t) => (sine(196, t) + sine(207, t)) * Math.exp(-t * 5),
      0.4,
    );
    this.add("hit", 0.05, (_, t) => sine(2300, t) * Math.exp(-t * 90), 0.4);
    this.add(
      "bird-a",
      0.6,
      (_, t) =>
        sine(3300 + 700 * Math.sin(t * 46), t) *
        Math.max(0, Math.sin(t * 24)) *
        Math.sin((t / 0.6) * Math.PI),
      0.3,
    );
    this.add(
      "bird-b",
      0.9,
      (_, t) =>
        sine(2500 + 500 * Math.floor(t * 7) * 0.4, t) *
        Math.max(0, Math.sin(t * 44)) *
        Math.sin((t / 0.9) * Math.PI),
      0.25,
    );
    const bark = lowPass(rate);
    this.add(
      "bark",
      0.24,
      (_, t) =>
        bark(((t * (300 - 420 * t)) % 1) * 2 - 1 + noise() * 0.6, 1100) *
        Math.sin((t / 0.24) * Math.PI),
    );
    this.add(
      "cricket",
      0.5,
      (_, t) =>
        sine(4500, t) *
        Math.max(0, Math.sin(t * 190)) *
        (t % 0.17 < 0.08 ? 1 : 0),
      0.2,
    );
  }

  private loop(
    name: string,
    buffer: AudioBuffer,
    cutoff: number,
    into: AudioNode,
  ) {
    const context = this.context as AudioContext;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    const gain = context.createGain();
    gain.gain.value = 0;
    const pan = context.createStereoPanner();
    source.connect(filter).connect(gain).connect(pan).connect(into);
    source.start(0, Math.random() * buffer.duration);
    this.loops.set(name, { gain, filter, pan, source });
  }

  private buildLoops() {
    const rate = (this.context as AudioContext).sampleRate;
    const seamless = (seconds: number, fill: Fill) => {
      // The end is blended into the start, so the loop has no click.
      const buffer = this.make(seconds + 0.5, 1, fill);
      const data = buffer.getChannelData(0);
      const overlap = Math.floor(rate * 0.5);
      const total = data.length - overlap;
      const result = (this.context as AudioContext).createBuffer(
        1,
        total,
        rate,
      );
      const target = result.getChannelData(0);
      let top = 0;
      for (let i = 0; i < total; i += 1) {
        const share = Math.min(1, i / overlap);
        target[i] =
          data[i] * Math.sqrt(share) +
          (i < overlap ? data[total + i] * Math.sqrt(1 - share) : 0);
        top = Math.max(top, Math.abs(target[i]));
      }
      for (let i = 0; i < total; i += 1) target[i] *= 0.8 / top;
      return result;
    };
    const wind = lowPass(rate);
    const wind2 = lowPass(rate);
    this.loop(
      "wind",
      seamless(
        7,
        (_, t) =>
          wind2(
            wind(noise(), 420 + 260 * Math.sin(t * 0.9) * Math.sin(t * 0.37)),
            900,
          ) *
          (0.7 + 0.3 * Math.sin(t * 1.8)),
      ),
      1600,
      this.ambience,
    );
    const rain = lowPass(rate);
    this.loop(
      "rain",
      seamless(4, () =>
        rain(noise() * 0.5 + (Math.random() < 0.012 ? noise() * 3 : 0), 6200),
      ),
      7000,
      this.ambience,
    );
    const river = lowPass(rate);
    this.loop(
      "river",
      seamless(5, (_, t) =>
        river(noise(), 900 + 500 * Math.sin(t * 5.1) * Math.sin(t * 2.3)),
      ),
      2600,
      this.ambience,
    );
    const hum = lowPass(rate);
    this.loop(
      "hum",
      seamless(2, (_, t) =>
        hum(
          (((t * 50) % 1) * 2 - 1) * 0.6 +
            Math.sin(2 * Math.PI * 100 * t) +
            noise() * 0.3,
          420,
        ),
      ),
      800,
      this.ambience,
    );
    const chop = lowPass(rate);
    this.loop(
      "helicopter",
      seamless(2, (_, t) => {
        const beat = Math.max(0, Math.sin(2 * Math.PI * 13 * t)) ** 5;
        return (
          chop(noise(), 240 + beat * 900) * (0.4 + beat * 2.2) +
          Math.sin(2 * Math.PI * 410 * t) * 0.05
        );
      }),
      1800,
      this.effects,
    );
    this.loop(
      "alarm",
      seamless(2, (_, t) => {
        const sweep = 520 + 330 * (1 - Math.abs(((t * 1) % 1) * 2 - 1));
        return (
          Math.tanh(Math.sin(2 * Math.PI * sweep * ((t % 1) + 0)) * 3) * 0.8
        );
      }),
      2100,
      this.effects,
    );
    const beat = lowPass(rate);
    this.loop(
      "heart",
      seamless(2, (_, t) => {
        const phase = t % 1;
        return beat(
          Math.sin(2 * Math.PI * 52 * phase) *
            (Math.exp(-phase * 19) +
              (phase > 0.26 ? 0.7 * Math.exp(-(phase - 0.26) * 21) : 0)),
          160,
        );
      }),
      300,
      this.effects,
    );
  }

  private buildMusic() {
    const context = this.context as AudioContext;
    this.padFilter = context.createBiquadFilter();
    this.padFilter.type = "lowpass";
    this.padFilter.frequency.value = 320;
    this.padFilter.Q.value = 1.4;
    this.padFilter.connect(this.musicBus);
    for (const [note, detune, level] of [
      [38, -7, 0.3],
      [38, 6, 0.3],
      [45, 4, 0.16],
      [50, -5, 0.12],
      [53, 3, 0.09],
    ] as const) {
      const oscillator = context.createOscillator();
      oscillator.type = "sawtooth";
      const root = 440 * 2 ** ((note - 69) / 12);
      oscillator.frequency.value = root;
      oscillator.detune.value = detune;
      const gain = context.createGain();
      gain.gain.value = level * 0.4;
      oscillator.connect(gain).connect(this.padFilter);
      oscillator.start();
      this.pads.push({ oscillator, gain, root });
    }
  }

  setVolumes(volumes: AudioVolumes) {
    this.volumes = volumes;
    if (!volumes.speech) this.stopSpeech();
    if (!this.context) return;
    const now = this.context.currentTime;
    this.master.gain.setTargetAtTime(volumes.master, now, 0.05);
    this.musicBus.gain.setTargetAtTime(
      volumes.music * (this.ducked ? 0.22 : 0.5),
      now,
      0.05,
    );
  }

  /** Silences the world while a menu is open. */
  setPaused(paused: boolean) {
    if (!this.context) return;
    const now = this.context.currentTime;
    this.effects.gain.setTargetAtTime(paused ? 0 : 1, now, 0.08);
    this.ambience.gain.setTargetAtTime(paused ? 0.25 : 0.8, now, 0.15);
    if (paused) this.set("alarm", 0);
  }

  listen(eye: Point, yaw: number, blocked: (at: Point) => boolean) {
    this.ear.x = eye.x;
    this.ear.y = eye.y;
    this.ear.z = eye.z;
    this.ear.yaw = yaw;
    this.blocked = blocked;
  }

  private place(at: Point) {
    const dx = at.x - this.ear.x;
    const dy = at.y - this.ear.y;
    const dz = at.z - this.ear.z;
    const distance = Math.hypot(dx, dy, dz);
    const flat = Math.hypot(dx, dz) || 1;
    const side =
      (-Math.cos(this.ear.yaw) * dx + Math.sin(this.ear.yaw) * dz) / flat;
    return { distance, pan: side * Math.min(1, flat / 2) * 0.8 };
  }

  play(name: string, options: PlayOptions = {}) {
    const { context } = this;
    const buffer = this.buffers.get(name);
    if (!context || !buffer || context.state !== "running") return;
    let gain = options.gain ?? 1;
    let pan = 0;
    let cutoff = options.low ?? 20000;
    let delay = options.delay ?? 0;
    if (options.at) {
      const { distance, pan: side } = this.place(options.at);
      const reach = options.reach ?? 10;
      gain *= 1 / (1 + (distance / reach) ** 1.6);
      if (gain < 0.004) return;
      pan = side;
      delay += distance / 343;
      cutoff = Math.min(cutoff, 20000 / (1 + distance / 26));
      if (distance > 3 && this.blocked(options.at)) {
        cutoff = Math.min(cutoff, 950);
        gain *= 0.6;
      }
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = options.rate ?? 1;
    const level = context.createGain();
    level.gain.value = gain;
    const panner = context.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    let node: AudioNode = source;
    if (cutoff < 15000) {
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = cutoff;
      node = node.connect(filter);
    }
    node.connect(level).connect(panner).connect(this.effects);
    if (options.echo) {
      const send = context.createGain();
      send.gain.value = options.echo;
      panner.connect(send).connect(this.echo);
    }
    source.start(context.currentTime + delay);
  }

  shot(weapon: WeaponId, at: Point | null) {
    const spec = SHOTS[weapon];
    if (!spec) return;
    const rate = 0.96 + Math.random() * 0.08;
    const loudEcho = spec.reach > 30 ? 0.5 : 0.12;
    if (!at) {
      this.play(`shot-${weapon}`, { gain: spec.loud, rate, echo: loudEcho });
      return;
    }
    const { distance } = this.place(at);
    this.play(`shot-${weapon}`, {
      at,
      gain: spec.loud,
      rate,
      reach: spec.reach * 0.5,
      echo: loudEcho,
    });
    if (distance > 35 && spec.reach > 30)
      this.play("shot-far", {
        at,
        gain: Math.min(0.9, distance / 90),
        rate,
        reach: 130,
      });
  }

  step(surface: SurfaceKind, loud: number, at: Point | null) {
    this.play(`step-${stepKind(surface)}-${Math.floor(Math.random() * 3)}`, {
      at: at ?? undefined,
      gain: (at ? 0.8 : 0.34) * Math.min(1.3, 0.25 + loud),
      rate: 0.9 + Math.random() * 0.2,
      reach: 5,
    });
  }

  impact(surface: SurfaceKind, at: Point) {
    const metal = surface === "metal" || surface === "corrugated";
    const kind = metal
      ? "metal"
      : surface === "wood"
        ? "wood"
        : surface === "ground" ||
            surface === "gravel" ||
            surface === "sandbag" ||
            surface === "water"
          ? "ground"
          : "concrete";
    this.play(`impact-${kind}`, {
      at,
      gain: 0.55,
      rate: 0.85 + Math.random() * 0.4,
      reach: 7,
    });
    if (metal && Math.random() < 0.25)
      this.play("ricochet", {
        at,
        gain: 0.3,
        rate: 0.8 + Math.random() * 0.6,
        reach: 14,
      });
  }

  /** The parts of a reload, timed to the hands. */
  reload(weapon: WeaponId, length: number, shells: boolean, empty: boolean) {
    if (shells) return;
    this.play("mag-out", {
      gain: 0.5,
      delay: length * 0.17,
      rate: weapon === "p9s" ? 1.2 : 1,
    });
    this.play("mag-in", {
      gain: 0.6,
      delay: length * 0.57,
      rate: weapon === "p9s" ? 1.2 : 1,
    });
    if (empty) this.play("bolt", { gain: 0.55, delay: length * 0.8 });
  }

  private set(name: string, gain: number, pan = 0, cutoff?: number) {
    const loop = this.loops.get(name);
    const { context } = this;
    if (!loop || !context) return;
    const now = context.currentTime;
    loop.gain.gain.setTargetAtTime(gain, now, 0.12);
    loop.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), now, 0.1);
    if (cutoff) loop.filter.frequency.setTargetAtTime(cutoff, now, 0.15);
  }

  private setAt(
    name: string,
    at: Point | null,
    gain: number,
    reach: number,
    base: number,
  ) {
    if (!at) {
      this.set(name, 0);
      return;
    }
    const { distance, pan } = this.place(at);
    const blocked = distance > 4 && this.blocked(at);
    this.set(
      name,
      (gain * (blocked ? 0.6 : 1)) / (1 + (distance / reach) ** 1.7),
      pan,
      (blocked ? base * 0.35 : base) / (1 + distance / 220),
    );
  }

  /** Called every frame. */
  update(
    dt: number,
    state: {
      indoors: boolean;
      weather: string;
      daylight: number;
      water: Point | null;
      hum: Point | null;
      alarm: Point | null;
      helicopter: Point | null;
      health: number;
      tension: number;
    },
  ) {
    const { context, padFilter } = this;
    if (!context || !padFilter) return;
    const inside = state.indoors ? 0.3 : 1;
    const wild =
      state.weather === "storm" ? 1 : state.weather === "snow" ? 0.75 : 0.32;
    this.set(
      "wind",
      wild * (state.indoors ? 0.35 : 0.8),
      0,
      state.indoors ? 380 : 1500,
    );
    const wet =
      state.weather === "rain" ? 0.5 : state.weather === "storm" ? 0.75 : 0;
    this.set(
      "rain",
      wet * (state.indoors ? 0.45 : 1),
      0,
      state.indoors ? 900 : 7000,
    );
    this.setAt("river", state.water, 0.5 * inside, 11, 2600);
    this.setAt("hum", state.hum, 0.32, 4.5, 800);
    this.setAt("alarm", state.alarm, 0.34, 32, 2300);
    this.setAt("helicopter", state.helicopter, 1.5, 30, 2400);
    this.set("heart", state.health < 38 ? 0.9 * (1 - state.health / 38) : 0);

    this.birdIn -= dt;
    if (this.birdIn <= 0) {
      this.birdIn = 2.5 + Math.random() * 8;
      const calm = state.weather === "mist" || state.weather === "clear";
      const angle = Math.random() * 6.28;
      const at = {
        x: this.ear.x + Math.cos(angle) * 22,
        y: this.ear.y + 8,
        z: this.ear.z + Math.sin(angle) * 22,
      };
      if (calm && state.daylight > 0.3 && state.tension < 0.6)
        this.play(Math.random() < 0.5 ? "bird-a" : "bird-b", {
          at,
          gain: 0.5 * inside,
          rate: 0.8 + Math.random() * 0.5,
          reach: 20,
          echo: 0.5,
        });
      else if (calm && state.daylight < 0.3)
        this.play("cricket", { at, gain: 0.4 * inside, reach: 20 });
    }
    this.distantIn -= dt;
    if (this.distantIn <= 0) {
      this.distantIn = 14 + Math.random() * 30;
      const angle = Math.random() * 6.28;
      const at = {
        x: this.ear.x + Math.cos(angle) * 190,
        y: this.ear.y,
        z: this.ear.z + Math.sin(angle) * 190,
      };
      if (Math.random() < 0.55)
        for (let k = 0; k < 3; k += 1)
          this.play("bark", {
            at,
            gain: 0.7 * inside,
            rate: 0.85 + Math.random() * 0.1,
            delay: k * 0.42,
            reach: 90,
            echo: 0.6,
          });
      else
        this.play("shot-far", {
          at,
          gain: 0.7 * inside,
          rate: 0.5,
          reach: 90,
          echo: 0.4,
        });
    }

    this.tension +=
      (state.tension - this.tension) *
      Math.min(1, dt * (state.tension > this.tension ? 2.2 : 0.35));
    const now = context.currentTime;
    padFilter.frequency.setTargetAtTime(
      170 + this.tension * 760 + Math.sin(now * 0.24) * 55,
      now,
      0.3,
    );
    this.pads.forEach(({ gain, oscillator, root }, k) => {
      gain.gain.setTargetAtTime(
        (k < 2 ? 0.1 : 0.03 + this.tension * 0.075) *
          (0.8 + 0.2 * Math.sin(now * (0.17 + k * 0.06))),
        now,
        0.5,
      );
      // The top voice slides to a tighter chord as danger rises.
      if (k === 4)
        oscillator.frequency.setTargetAtTime(
          root * (this.tension > 0.55 ? 1.0595 : 1),
          now,
          0.8,
        );
    });
    if (this.nextBeat < now - 0.5) this.nextBeat = now + 0.05;
    while (this.nextBeat < now + 0.12) {
      this.drum(this.nextBeat);
      this.nextBeat += this.tension > 0.65 ? 0.235 : 0.47;
      this.beat += 1;
    }
  }

  private drum(at: number) {
    const { context, tension } = this;
    if (!context || tension < 0.22) return;
    const accent =
      this.beat % 8 === 0 ||
      this.beat % 8 === 3 ||
      (tension > 0.65 && this.beat % 8 === 6);
    const tone = context.createOscillator();
    const gain = context.createGain();
    const loud = (accent ? 0.55 : tension > 0.65 ? 0.2 : 0) * tension;
    if (loud <= 0) return;
    tone.frequency.setValueAtTime(accent ? 92 : 150, at);
    tone.frequency.exponentialRampToValueAtTime(accent ? 38 : 80, at + 0.14);
    gain.gain.setValueAtTime(loud, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + (accent ? 0.42 : 0.13));
    tone.connect(gain).connect(this.musicBus);
    tone.start(at);
    tone.stop(at + 0.45);
  }

  // --- speech ----------------------------------------------------------------

  private get speech() {
    return this.volumes.speech &&
      this.volumes.master > 0 &&
      typeof window !== "undefined" &&
      "speechSynthesis" in window
      ? window.speechSynthesis
      : null;
  }

  private voiceFor(kind: "radio" | "guard", index = 0) {
    const voices = (this.speech?.getVoices() ?? []).filter((voice) =>
      voice.lang.startsWith("en"),
    );
    if (!voices.length) return null;
    const men = voices.filter(
      (voice) =>
        /daniel|alex|fred|david|mark|george|guy|ryan|james|arthur|male/i.test(
          voice.name,
        ) && !/female/i.test(voice.name),
    );
    const list = men.length ? men : voices;
    return list[kind === "radio" ? 0 : (index + 1) % list.length];
  }

  /** Radio and briefing lines wait for each other. */
  speak(text: string, done?: () => void) {
    this.queue.push({ text, done });
    if (!this.speaking) this.next();
  }

  private next() {
    if (this.timer) clearTimeout(this.timer);
    const item = this.queue.shift();
    if (!item) {
      this.speaking = false;
      this.duck(false);
      return;
    }
    this.speaking = true;
    this.duck(true);
    this.play("radio-on");
    const ticket = (this.spoken += 1);
    const finish = () => {
      if (ticket !== this.spoken) return;
      this.spoken += 1;
      item.done?.();
      this.next();
    };
    const { speech } = this;
    // Reading time, also used when the browser never reports the end.
    this.timer = setTimeout(
      finish,
      1200 + item.text.length * (speech ? 95 : 55),
    );
    if (!speech) return;
    speech.cancel();
    const line = new SpeechSynthesisUtterance(item.text);
    line.voice = this.voiceFor("radio");
    line.lang = line.voice?.lang ?? "en-US";
    line.rate = 1.02;
    line.pitch = 0.82;
    line.volume = Math.min(1, this.volumes.master * 1.1);
    line.onend = finish;
    speech.speak(line);
  }

  private duck(on: boolean) {
    this.ducked = on;
    if (this.context)
      this.musicBus.gain.setTargetAtTime(
        this.volumes.music * (on ? 0.22 : 0.5),
        this.context.currentTime,
        0.2,
      );
  }

  /** Soldiers only speak aloud while the radio is quiet. */
  shout(text: string, at: Point, soldier: number, calm: boolean) {
    const { speech } = this;
    const { distance } = this.place(at);
    const reach = calm ? 16 : 42;
    if (!speech || this.speaking || speech.speaking || distance > reach) return;
    const line = new SpeechSynthesisUtterance(text);
    line.voice = this.voiceFor("guard", soldier);
    line.lang = line.voice?.lang ?? "en-US";
    line.pitch = 0.6 + ((soldier * 37) % 10) * 0.05;
    line.rate = calm ? 0.98 : 1.25;
    line.volume = Math.min(
      1,
      this.volumes.master *
        (1 - distance / reach) *
        (this.blocked(at) ? 0.5 : 0.9),
    );
    speech.speak(line);
  }

  stopSpeech() {
    this.queue = [];
    this.spoken += 1;
    this.speaking = false;
    if (this.timer) clearTimeout(this.timer);
    this.duck(false);
    if (typeof window !== "undefined" && "speechSynthesis" in window)
      window.speechSynthesis.cancel();
  }

  dispose() {
    this.stopSpeech();
    void this.context?.close().catch(() => undefined);
    this.context = null;
    this.buffers.clear();
    this.loops.clear();
  }
}

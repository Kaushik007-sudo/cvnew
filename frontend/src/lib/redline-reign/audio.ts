const GEARS = [0, 14, 27, 41, 56, 72, 200];
const MUSIC_ROOTS = [45, 45, 41, 43];
const ARPEGGIO = [0, 12, 7, 12, 15, 12, 7, 10];

function frequency(note: number) {
  return 440 * 2 ** ((note - 69) / 12);
}

/** All sound is synthesised, so the game downloads no audio files. */
export class GameAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineOscillators: OscillatorNode[] = [];
  private noise: AudioBuffer | null = null;
  private loops: Record<string, { gain: GainNode; filter: BiquadFilterNode }> =
    {};
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private nextNote = 0;
  private step = 0;
  private enabled = true;
  private lastGear = 1;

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
      // Sound is optional: keep the race running without it.
      this.context = null;
    }
  }

  private build(context: AudioContext) {
    this.context = context;
    const compressor = context.createDynamicsCompressor();
    compressor.connect(context.destination);
    this.master = context.createGain();
    this.master.gain.value = this.enabled ? 0.7 : 0;
    this.master.connect(compressor);
    this.musicBus = context.createGain();
    this.musicBus.gain.value = 0.3;
    this.musicBus.connect(this.master);

    this.noise = context.createBuffer(
      1,
      context.sampleRate,
      context.sampleRate,
    );
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;

    this.engineFilter = context.createBiquadFilter();
    this.engineFilter.type = "lowpass";
    this.engineFilter.Q.value = 3;
    this.engineGain = context.createGain();
    this.engineGain.gain.value = 0;
    this.engineFilter.connect(this.engineGain).connect(this.master);
    const layers: Array<[OscillatorType, number]> = [
      ["sawtooth", 0.5],
      ["square", 0.28],
      ["sawtooth", 0.3],
    ];
    this.engineOscillators = layers.map(([type, level]) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      gain.gain.value = level;
      oscillator.connect(gain);
      if (this.engineFilter) gain.connect(this.engineFilter);
      oscillator.start();
      return oscillator;
    });

    for (const [name, type, cutoff] of [
      ["wind", "lowpass", 700],
      ["skid", "bandpass", 1500],
      ["nitro", "highpass", 900],
      ["scrape", "bandpass", 2600],
    ] as const) {
      const source = context.createBufferSource();
      source.buffer = this.noise;
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = cutoff;
      filter.Q.value = type === "bandpass" ? 2.5 : 0.7;
      const gain = context.createGain();
      gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(this.master);
      source.start();
      this.loops[name] = { gain, filter };
    }
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (this.context && this.master)
      this.master.gain.setTargetAtTime(
        enabled ? 0.7 : 0,
        this.context.currentTime,
        0.05,
      );
  }

  /** Called every frame while racing. */
  update(state: {
    speed: number;
    throttle: number;
    skid: number;
    nitro: boolean;
    scraping: boolean;
  }) {
    const { context, engineFilter, engineGain } = this;
    if (!context || !engineFilter || !engineGain) return;
    const now = context.currentTime;
    const speed = Math.abs(state.speed);
    let gear = 1;
    while (gear < GEARS.length - 1 && speed > GEARS[gear]) gear += 1;
    const low = GEARS[gear - 1];
    const high = Math.min(GEARS[gear], 95);
    const revs =
      0.35 + 0.65 * Math.min(1, (speed - low * 0.55) / (high - low * 0.55));
    const pitch = 38 + revs * 92 + (state.nitro ? 10 : 0);
    this.engineOscillators.forEach((oscillator, index) =>
      oscillator.frequency.setTargetAtTime(
        pitch * [1, 0.5, 2.01][index],
        now,
        gear > this.lastGear ? 0.09 : 0.035,
      ),
    );
    this.lastGear = gear;
    engineFilter.frequency.setTargetAtTime(
      260 + revs * 1100 + state.throttle * 700,
      now,
      0.06,
    );
    engineGain.gain.setTargetAtTime(0.1 + state.throttle * 0.09, now, 0.06);
    const level = (name: string, value: number) =>
      this.loops[name]?.gain.gain.setTargetAtTime(value, now, 0.07);
    level("wind", Math.min(0.16, (speed / 90) ** 2 * 0.16));
    level("skid", Math.min(0.2, state.skid * 0.2));
    level("nitro", state.nitro ? 0.12 : 0);
    level("scrape", state.scraping ? 0.14 : 0);
  }

  /** Fades the race sounds out for menus and pause. */
  silence() {
    if (!this.context) return;
    const now = this.context.currentTime;
    this.engineGain?.gain.setTargetAtTime(0, now, 0.08);
    for (const loop of Object.values(this.loops))
      loop.gain.gain.setTargetAtTime(0, now, 0.08);
  }

  beep(note: number, length = 0.18) {
    this.tone(frequency(note), length, "square", 0.16, this.master);
  }

  crash(strength: number) {
    this.burst(Math.min(0.5, 0.12 + strength * 0.025), 0.3, 500, this.master);
  }

  fanfare(won: boolean) {
    const notes = won ? [69, 73, 76, 81] : [64, 62, 60, 57];
    notes.forEach((note, index) =>
      this.tone(
        frequency(note),
        0.35,
        "triangle",
        0.3,
        this.master,
        index * 0.14,
      ),
    );
  }

  private tone(
    pitch: number,
    length: number,
    type: OscillatorType,
    level: number,
    output: AudioNode | null,
    delay = 0,
    at?: number,
  ) {
    if (!this.context || !output) return;
    const start = (at ?? this.context.currentTime) + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = pitch;
    gain.gain.setValueAtTime(level, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + length);
    oscillator.connect(gain).connect(output);
    oscillator.start(start);
    oscillator.stop(start + length + 0.02);
  }

  private burst(
    level: number,
    length: number,
    cutoff: number,
    output: AudioNode | null,
    at?: number,
    type: BiquadFilterType = "lowpass",
  ) {
    if (!this.context || !this.noise || !output) return;
    const start = at ?? this.context.currentTime;
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    const filter = this.context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = cutoff;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(level, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + length);
    source.connect(filter).connect(gain).connect(output);
    source.start(start);
    source.stop(start + length);
  }

  startMusic() {
    if (!this.context || this.musicTimer) return;
    this.nextNote = this.context.currentTime + 0.1;
    this.step = 0;
    this.musicTimer = setInterval(() => this.scheduleMusic(), 60);
  }

  stopMusic() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
  }

  private scheduleMusic() {
    const { context, musicBus } = this;
    if (!context || !musicBus || context.state !== "running") return;
    const sixteenth = 60 / 124 / 4;
    // After a stall, skip ahead instead of playing a burst of missed notes.
    if (this.nextNote < context.currentTime)
      this.nextNote = context.currentTime + 0.02;
    while (this.nextNote < context.currentTime + 0.16) {
      const beat = this.step % 16;
      const root = MUSIC_ROOTS[Math.floor(this.step / 32) % 4];
      const at = this.nextNote;
      if (beat % 4 === 0) {
        this.tone(58, 0.16, "sine", 0.9, musicBus, 0, at);
        this.burst(0.2, 0.03, 1800, musicBus, at);
      }
      if (beat % 8 === 4)
        this.burst(0.35, 0.14, 1500, musicBus, at, "bandpass");
      if (beat % 2 === 0)
        this.burst(0.09, 0.04, 7000, musicBus, at, "highpass");
      if (beat % 4 !== 0)
        this.tone(frequency(root - 12), 0.13, "sawtooth", 0.2, musicBus, 0, at);
      this.tone(
        frequency(root + 12 + ARPEGGIO[this.step % 8]),
        0.12,
        "triangle",
        0.16,
        musicBus,
        0,
        at,
      );
      this.nextNote += sixteenth;
      this.step += 1;
    }
  }

  suspend() {
    void this.context?.suspend().catch(() => undefined);
  }

  dispose() {
    this.stopMusic();
    void this.context?.close().catch(() => undefined);
    this.context = null;
  }
}

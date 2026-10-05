/**
 * Sound of the universe (Web Audio API):
 * - the void: a soft, slowly gusting wind, always on and very quiet (space itself is silent);
 * - a hyperspace "whoosh" that follows the scroll speed through the star tunnel;
 * - while zoomed into a black hole: an organ theme with a ticking clock and a gravitational
 *   rumble (the mood of Interstellar: time dilation near Gargantua);
 * - while zoomed into a galaxy: a piano and orchestra build-up (the mood of Interstellar too).
 *
 * Music: licensed recordings for the black holes and the galaxies (THEME_TRACKS,
 * public/audio/); original themes synthesised live are the fallback if a file is missing.
 *
 * Browsers only allow audio after a user gesture: `unlock()` runs on the first click,
 * tap or key press. The mute choice is remembered (localStorage). While a YouTube
 * documentary plays, the universe goes quiet (`setExternalAudio`).
 * Kept free of three.js imports: the header's sound button never pulls the 3D bundle.
 */

type Theme = "blackHole" | "galaxy";
type Listener = () => void;

const STORAGE_KEY = "einstein:sound-muted";
const VOLUME_KEY = "einstein:sound-volume";
const DEFAULT_VOLUME = 0.8;
const MASTER_VOLUME = 0.85;
const VOID_VOLUME = 0.6;
const SCHEDULE_AHEAD = 0.5; // seconds of notes queued in advance
const TICK_MS = 120;

/** Optional recordings (looped) - drop the files in public/audio/ to replace the synth themes */
const THEME_TRACKS: Record<Theme, string | null> = {
  // "Interstellar" by QuentinGaming - Pixabay Content License (see README › Music)
  blackHole: "/audio/interstellar-quentingaming.mp3",
  // "Interstellar Piano" by Ivan_Luzan - Pixabay Content License
  galaxy: "/audio/interstellar-piano-ivan-luzan.mp3",
};
/** Recordings are mixed a little lower than the synth (they are mastered louder) */
const TRACK_VOLUME = 0.8;

/** Note number → frequency (A4 = 69 = 440 Hz) */
const hz = (note: number): number => 440 * Math.pow(2, (note - 69) / 12);

/*
 * Black hole theme (organ), A minor: Am · F · Dm · E, 8 beats per chord at 66 BPM.
 * Builds up over the cycles: pedal + swelling chord, then a clock-like ostinato, then
 * the same ostinato an octave higher - the longer you stay, the bigger it gets.
 */
const ORGAN_CHORDS = [
  [33, 45, 57, 60, 64],
  [29, 41, 57, 60, 65],
  [26, 38, 57, 62, 65],
  [28, 40, 56, 59, 64],
];
const ORGAN_BEAT = 60 / 66;
const ORGAN_BEATS = 8;
/** Ostinato over each chord (indexes in the chord): a slow, rocking pendulum */
const ORGAN_OSTINATO = [4, 3, 4, 2, 4, 3, 4, 2];

/*
 * Galaxy theme: Am · Em · G · D, 4 beats per chord at 60 BPM. Piano and bass first,
 * then swelling strings, then high strings and a warm brass pad.
 */
const GALAXY_CHORDS = [
  [33, 57, 60, 64, 69],
  [28, 55, 59, 64, 67],
  [31, 55, 59, 62, 67],
  [26, 54, 57, 62, 66],
];
const GALAXY_BEATS = 4;
/** Piano notes (beat, note) over each chord: a slow, descending figure */
const PIANO_FIGURE: [number, number][][] = [
  [
    [0, 64],
    [1, 69],
    [2, 72],
    [3, 69],
  ],
  [
    [0, 64],
    [1, 67],
    [2, 71],
    [3, 67],
  ],
  [
    [0, 62],
    [1, 67],
    [2, 71],
    [3, 67],
  ],
  [
    [0, 62],
    [1, 66],
    [2, 69],
    [3, 66],
  ],
];

const readVolume = (): number => {
  try {
    const stored = Number(window.localStorage.getItem(VOLUME_KEY));
    return window.localStorage.getItem(VOLUME_KEY) !== null &&
      stored >= 0 &&
      stored <= 1
      ? stored
      : DEFAULT_VOLUME;
  } catch {
    return DEFAULT_VOLUME;
  }
};

const readMuted = (): boolean => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
};

/** Looping noise buffer (brown = deep, soft rumble; white = airy hiss) */
const noiseBuffer = (
  ctx: AudioContext,
  kind: "white" | "brown",
  seconds = 4,
): AudioBuffer => {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i += 1) {
    const white = Math.random() * 2 - 1;
    if (kind === "white") data[i] = white;
    else {
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    }
  }
  return buffer;
};

class CosmicSound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private silence!: GainNode;
  private void!: GainNode;
  private warpGain!: GainNode;
  private warpFilter!: BiquadFilterNode;
  private engine!: OscillatorNode;
  private engineGain!: GainNode;
  private rumbleGain!: GainNode;
  private themeGains!: Record<Theme, GainNode>;
  private reverb!: ConvolverNode;
  private brown!: AudioBuffer;
  private white!: AudioBuffer;

  private muted = typeof window === "undefined" ? false : readMuted();
  private volume =
    typeof window === "undefined" ? DEFAULT_VOLUME : readVolume();
  private external = 0;
  private listeners = new Set<Listener>();
  private theme: Theme | null = null;
  private closeness = 0;
  private warp = 0;
  private gravity = 0;
  private sequencer = 0;
  private nextBeat = 0;
  private beat = 0;
  /** Decoded recordings (null = not available, synth instead) */
  private tracks: Partial<Record<Theme, Promise<AudioBuffer | null>>> = {};
  private playing: Partial<Record<Theme, AudioBufferSourceNode>> = {};

  /** The browser can play Web Audio (hidden button otherwise) */
  readonly supported =
    typeof window !== "undefined" &&
    ("AudioContext" in window || "webkitAudioContext" in window);

  /* ------------------------------------------------------------ public API */

  isMuted = (): boolean => this.muted;

  /** Silent right now: muted by the visitor, or quiet while a documentary plays */
  isSilenced = (): boolean => this.muted || this.external > 0;

  /** Volume chosen by the visitor (0..1), remembered for the next visits */
  getVolume = (): number => this.volume;

  setVolume = (volume: number): void => {
    this.volume = Math.min(1, Math.max(0, volume));
    try {
      window.localStorage.setItem(VOLUME_KEY, String(this.volume));
    } catch {
      // Private mode: the choice lasts for this visit only
    }
    if (this.ctx)
      this.ramp(this.master.gain, MASTER_VOLUME * this.volume, 0.15);
    this.listeners.forEach((listener) => listener());
  };

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Creates (or resumes) the audio graph - must run inside a user gesture */
  unlock = (): void => {
    if (!this.supported || this.muted) return;
    if (!this.ctx) this.build();
    this.resume();
  };

  setMuted = (muted: boolean): void => {
    this.muted = muted;
    try {
      window.localStorage.setItem(STORAGE_KEY, muted ? "1" : "0");
    } catch {
      // Private mode: the choice lasts for this visit only
    }
    if (muted) this.fadeOutAndSuspend();
    else this.unlock();
    this.listeners.forEach((listener) => listener());
  };

  /**
   * Another sound source plays (a YouTube documentary): the universe goes quiet until
   * every source is done. Does not change the visitor's mute choice.
   */
  setExternalAudio = (active: boolean): void => {
    this.external = Math.max(0, this.external + (active ? 1 : -1));
    this.listeners.forEach((listener) => listener());
    if (!this.ctx) return;
    if (this.external) this.fadeOutAndSuspend();
    else if (!this.muted) this.resume();
  };

  /** Scroll speed through the star tunnel (0 = still, 1 = full hyperspace) */
  setWarp = (intensity: number): void => {
    if (!this.ctx || Math.abs(intensity - this.warp) < 0.01) return;
    this.warp = intensity;
    const shaped = Math.pow(intensity, 1.3);
    this.ramp(this.warpGain.gain, shaped * 0.32, 0.08);
    this.ramp(this.warpFilter.frequency, 280 + intensity * 2600, 0.1);
    this.ramp(this.engineGain.gain, shaped * 0.08, 0.1);
    this.ramp(this.engine.frequency, 38 + intensity * 70, 0.15);
  };

  /** Zoomed into a black hole / a galaxy (null = back to the page) */
  setFocus = (theme: Theme | null): void => {
    if (theme === this.theme) return;
    const previous = this.theme;
    this.theme = theme;
    if (!this.ctx) return;
    (Object.keys(this.themeGains) as Theme[]).forEach((key) => {
      this.ramp(this.themeGains[key].gain, key === theme ? 1 : 0, 1.4);
    });
    // The wind steps aside while the music plays
    this.ramp(this.void.gain, theme ? VOID_VOLUME * 0.4 : VOID_VOLUME, 1.5);
    if (previous) this.stopTrack(previous);
    if (theme) void this.startTheme(theme);
  };

  /** How close the zoom is (0..1): the music swells as the visitor dives in */
  setCloseness = (closeness: number): void => {
    if (!this.ctx || Math.abs(closeness - this.closeness) < 0.02) return;
    this.closeness = closeness;
    if (this.theme)
      this.ramp(this.themeGains[this.theme].gain, 0.7 + closeness * 0.45, 1.2);
  };

  /** Gravity felt near a black hole (0..1): a deep rumble, in sync with the camera shake */
  setGravity = (gravity: number): void => {
    if (!this.ctx || Math.abs(gravity - this.gravity) < 0.01) return;
    this.gravity = gravity;
    this.ramp(this.rumbleGain.gain, gravity * 0.6, 0.2);
  };

  /* -------------------------------------------------------------- graph */

  private build(): void {
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;
    this.brown = noiseBuffer(ctx, "brown");
    this.white = noiseBuffer(ctx, "white", 2);

    // master → silence (mute / documentaries) → gentle limiter → speakers
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 6;
    limiter.connect(ctx.destination);
    this.silence = ctx.createGain();
    this.silence.gain.value = 0;
    this.silence.connect(limiter);
    this.master = ctx.createGain();
    this.master.gain.value = MASTER_VOLUME * this.volume;
    this.master.connect(this.silence);

    // Long, dark reverb: the vastness of space
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulse(5);
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    this.reverb.connect(wet).connect(this.master);

    this.buildVoid();
    this.buildWarp();
    this.buildThemes();

    document.addEventListener("visibilitychange", this.handleVisibility);
  }

  private impulse(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const length = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel += 1) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < length; i += 1)
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3.2);
    }
    return buffer;
  }

  private noise(buffer: AudioBuffer): AudioBufferSourceNode {
    const source = this.ctx!.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.start(0, Math.random() * buffer.duration);
    return source;
  }

  private lfo(frequency: number, depth: number, target: AudioParam): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.frequency.value = frequency;
    const gain = ctx.createGain();
    gain.gain.value = depth;
    osc.connect(gain).connect(target);
    osc.start();
  }

  /**
   * The void: a cosmic wind of dust - no tones, nothing to get tired of.
   * Three layers of filtered noise, each in its own slow, out-of-step gusts:
   * a soft body (audible on laptop and phone speakers too), a hollow whistle that
   * drifts in pitch, and a very fine hiss of dust grains
   */
  private buildVoid(): void {
    const ctx = this.ctx!;
    this.void = ctx.createGain();
    this.void.gain.value = VOID_VOLUME;
    this.void.connect(this.master);

    const layer = (
      buffer: AudioBuffer,
      type: BiquadFilterType,
      frequency: number,
      q: number,
      level: number,
      pan: number,
      gust: [number, number],
      sweep: [number, number],
    ): void => {
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = frequency;
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = level;
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      this.noise(buffer).connect(filter).connect(gain).connect(panner);
      panner.connect(this.void);
      this.lfo(gust[0], level * gust[1], gain.gain);
      this.lfo(sweep[0], sweep[1], filter.frequency);
    };

    // Body: deep, soft rush (left / right drift apart)
    layer(
      this.brown,
      "lowpass",
      520,
      0.6,
      0.15,
      -0.5,
      [0.05, 0.6],
      [0.03, 200],
    );
    layer(
      this.brown,
      "lowpass",
      620,
      0.6,
      0.15,
      0.5,
      [0.037, 0.6],
      [0.041, 220],
    );
    // Whistle: hollow, resonant gusts slowly gliding in pitch
    layer(
      this.white,
      "bandpass",
      760,
      5,
      0.03,
      -0.3,
      [0.06, 0.9],
      [0.023, 320],
    );
    layer(
      this.white,
      "bandpass",
      1150,
      6,
      0.018,
      0.35,
      [0.044, 0.9],
      [0.017, 420],
    );
    // Dust: a very fine, faint hiss
    layer(
      this.white,
      "highpass",
      4200,
      0.5,
      0.006,
      0,
      [0.09, 0.7],
      [0.05, 900],
    );
  }

  /** Hyperspace: band-passed air rushing past + a low engine hum */
  private buildWarp(): void {
    const ctx = this.ctx!;
    this.warpFilter = ctx.createBiquadFilter();
    this.warpFilter.type = "bandpass";
    this.warpFilter.frequency.value = 280;
    this.warpFilter.Q.value = 0.9;
    this.warpGain = ctx.createGain();
    this.warpGain.gain.value = 0;
    this.noise(this.white).connect(this.warpFilter).connect(this.warpGain);
    this.warpGain.connect(this.master);
    this.warpGain.connect(this.reverb);

    this.engine = ctx.createOscillator();
    this.engine.type = "sawtooth";
    this.engine.frequency.value = 38;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 160;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engine.connect(engineFilter).connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engine.start();
  }

  private buildThemes(): void {
    const ctx = this.ctx!;
    const theme = (): GainNode => {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(this.master);
      gain.connect(this.reverb);
      return gain;
    };
    this.themeGains = { blackHole: theme(), galaxy: theme() };

    // Gravitational rumble of the black hole (sub-bass)
    const rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = "lowpass";
    rumbleFilter.frequency.value = 90;
    this.rumbleGain = ctx.createGain();
    this.rumbleGain.gain.value = 0;
    this.noise(this.brown).connect(rumbleFilter).connect(this.rumbleGain);
    const sub = ctx.createOscillator();
    sub.frequency.value = 29;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.35;
    sub.connect(subGain).connect(this.rumbleGain);
    sub.start();
    this.rumbleGain.connect(this.master);
  }

  /* ------------------------------------------------- music: recordings */

  /** Downloads and decodes a recording once (null when the file is not there) */
  private loadTrack(theme: Theme): Promise<AudioBuffer | null> {
    const url = THEME_TRACKS[theme];
    if (!url) return Promise.resolve(null);
    this.tracks[theme] ??= fetch(url)
      .then((response) =>
        // A missing file falls back to index.html (SPA): only real audio counts
        response.ok &&
        response.headers.get("content-type")?.startsWith("audio/")
          ? response.arrayBuffer()
          : null,
      )
      .then((data) => (data ? this.ctx!.decodeAudioData(data) : null))
      .catch(() => null);
    return this.tracks[theme];
  }

  private async startTheme(theme: Theme): Promise<void> {
    const buffer = await this.loadTrack(theme);
    if (this.theme !== theme || !this.ctx) return; // left meanwhile
    if (!buffer) {
      this.startSequencer();
      return;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const level = this.ctx.createGain();
    level.gain.value = TRACK_VOLUME;
    source.connect(level).connect(this.themeGains[theme]);
    source.start();
    this.playing[theme] = source;
  }

  private stopTrack(theme: Theme): void {
    const source = this.playing[theme];
    if (!source || !this.ctx) return;
    delete this.playing[theme];
    source.stop(this.ctx.currentTime + 2); // after the fade out
  }

  /* -------------------------------------------- music: synthesised themes */

  /** Each theme starts from its first bar (no burst of late notes after a quick re-zoom) */
  private startSequencer(): void {
    this.beat = 0;
    this.nextBeat = this.ctx!.currentTime + 0.15;
    if (!this.sequencer)
      this.sequencer = window.setInterval(this.schedule, TICK_MS);
  }

  private schedule = (): void => {
    const ctx = this.ctx;
    if (!ctx) return;
    // Theme faded out (or a recording plays instead): stop queuing notes
    const synth = this.theme && !this.playing[this.theme];
    if (!synth) {
      if (ctx.currentTime > this.nextBeat + 2) {
        window.clearInterval(this.sequencer);
        this.sequencer = 0;
      }
      return;
    }
    while (this.nextBeat < ctx.currentTime + SCHEDULE_AHEAD) {
      if (this.theme === "blackHole") this.organBeat(this.nextBeat);
      else this.galaxyBeat(this.nextBeat);
      this.nextBeat += this.theme === "blackHole" ? ORGAN_BEAT : 1;
      this.beat += 1;
    }
  };

  /** One beat of the organ theme */
  private organBeat(time: number): void {
    const out = this.themeGains.blackHole;
    const bar = Math.floor(this.beat / ORGAN_BEATS);
    const chord = ORGAN_CHORDS[bar % ORGAN_CHORDS.length];
    const cycle = Math.floor(bar / ORGAN_CHORDS.length);
    const inBar = this.beat % ORGAN_BEATS;
    const length = ORGAN_BEAT * ORGAN_BEATS;
    if (inBar === 0) {
      // Pedal and a chord that swells over the whole bar
      chord.forEach((note, i) =>
        this.organ(out, hz(note), time, length, i < 2 ? 0.045 : 0.026, true),
      );
    }
    // Ostinato from the 2nd cycle, doubled an octave up from the 3rd
    if (cycle >= 1 || bar >= 2) {
      const note = chord[ORGAN_OSTINATO[inBar]] + 12;
      this.organ(out, hz(note), time, ORGAN_BEAT * 0.9, 0.02, false);
      if (cycle >= 2)
        this.organ(out, hz(note + 12), time, ORGAN_BEAT * 0.9, 0.011, false);
    }
    // Tick… tock: every hour there is seven years on Earth
    this.tick(out, time, inBar % 2 === 0);
  }

  /** One beat of the galaxy theme */
  private galaxyBeat(time: number): void {
    const out = this.themeGains.galaxy;
    const bar = Math.floor(this.beat / GALAXY_BEATS);
    const index = bar % GALAXY_CHORDS.length;
    const chord = GALAXY_CHORDS[index];
    const cycle = Math.floor(bar / GALAXY_CHORDS.length);
    const beat = this.beat % GALAXY_BEATS;
    if (beat === 0) {
      this.piano(out, hz(chord[0] + 12), time, 0.06); // bass octave
      this.piano(out, hz(chord[0] + 24), time, 0.035);
      if (cycle >= 1)
        chord
          .slice(1)
          .forEach((note) => this.strings(out, hz(note), time, 4.6, 0.02));
      if (cycle >= 2) {
        this.strings(out, hz(chord[3] + 12), time, 4.6, 0.012);
        this.strings(out, hz(chord[0] + 12), time, 4.6, 0.03, true);
      }
    }
    PIANO_FIGURE[index]
      .filter(([offset]) => offset === beat)
      .forEach(([, note]) => this.piano(out, hz(note), time, 0.045));
  }

  /** Pipe organ: a few harmonics (ranks), optionally swelling over its length */
  private organ(
    out: AudioNode,
    frequency: number,
    time: number,
    length: number,
    volume: number,
    swell: boolean,
  ): void {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(
      swell ? volume * 0.45 : volume,
      time + 0.1,
    );
    gain.gain.linearRampToValueAtTime(
      volume,
      time + length * (swell ? 0.8 : 1),
    );
    gain.gain.setValueAtTime(volume, time + length);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + length + 1.2);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 2400;
    filter.connect(gain).connect(out);
    [
      [1, 1],
      [2, 0.55],
      [3, 0.16],
      [4, 0.24],
      [8, 0.06],
    ].forEach(([harmonic, level]) => {
      const osc = ctx.createOscillator();
      osc.frequency.value = frequency * harmonic;
      const partial = ctx.createGain();
      partial.gain.value = level;
      osc.connect(partial).connect(filter);
      osc.start(time);
      osc.stop(time + length + 1.3);
    });
  }

  /** Clock tick: a very short, dry click (tock is a little lower) */
  private tick(out: AudioNode, time: number, accent: boolean): void {
    const ctx = this.ctx!;
    const source = ctx.createBufferSource();
    source.buffer = this.white;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = accent ? 3000 : 2200;
    filter.Q.value = 7;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(accent ? 0.3 : 0.2, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.035);
    source.connect(filter).connect(gain).connect(out);
    source.start(time, Math.random());
    source.stop(time + 0.05);
  }

  /** String ensemble (or a warm brass pad): detuned saws, slow swell */
  private strings(
    out: AudioNode,
    frequency: number,
    time: number,
    length: number,
    volume: number,
    brass = false,
  ): void {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + length * 0.5);
    gain.gain.linearRampToValueAtTime(0, time + length);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(brass ? 300 : 500, time);
    filter.frequency.linearRampToValueAtTime(
      brass ? 900 : 1600,
      time + length * 0.5,
    );
    filter.connect(gain).connect(out);
    (brass ? [-4, 4] : [-7, 0, 7]).forEach((cents) => {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = frequency;
      osc.detune.value = cents;
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + length + 0.1);
    });
  }

  /** Soft felt piano: triangle + quiet octave, quick attack, long decay */
  private piano(
    out: AudioNode,
    frequency: number,
    time: number,
    volume: number,
  ): void {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 3.2);
    gain.connect(out);
    [
      [1, 1],
      [2, 0.22],
      [3, 0.06],
    ].forEach(([harmonic, level]) => {
      const osc = ctx.createOscillator();
      osc.type = harmonic === 1 ? "triangle" : "sine";
      osc.frequency.value = frequency * harmonic;
      const partial = ctx.createGain();
      partial.gain.value = level;
      osc.connect(partial).connect(gain);
      osc.start(time);
      osc.stop(time + 3.3);
    });
  }

  /* ------------------------------------------------------------- helpers */

  private ramp(param: AudioParam, value: number, seconds: number): void {
    const now = this.ctx!.currentTime;
    param.cancelScheduledValues(now);
    param.setTargetAtTime(value, now, seconds / 3);
  }

  private resume(): void {
    const ctx = this.ctx;
    if (!ctx || this.muted || this.external || document.hidden) return;
    void ctx.resume();
    this.ramp(this.silence.gain, 1, 1.5); // fades in, never a sudden start
  }

  private fadeOutAndSuspend(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.ramp(this.silence.gain, 0, 0.3);
    window.setTimeout(() => {
      if (this.muted || this.external) void ctx.suspend();
    }, 450);
  }

  /** Silent (and idle) while the tab is hidden */
  private handleVisibility = (): void => {
    if (!this.ctx) return;
    if (document.hidden) void this.ctx.suspend();
    else this.resume();
  };
}

export const cosmicSound = new CosmicSound();

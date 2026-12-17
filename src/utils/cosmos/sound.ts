/**
 * Sound of the universe (Web Audio API):
 * - the void: cosmic dust drifting in a soft, slowly gusting wind - always on and very
 *   quiet (space itself is silent), from the loading screen on;
 * - a hyperspace "whoosh" that follows the scroll speed through the star tunnel;
 * - the universe view (landscape mode) and the close-up of a galaxy: an ambient sci-fi
 *   piece, mixed low under the dust;
 * - zoomed into a black hole: the "Interstellar" theme alone (every other music fades out),
 *   with a gravitational rumble in sync with the camera shake;
 * - sound effects: interface clicks, the zoom in / out of galaxies and black holes, the
 *   air of the camera turning, and the chirp of a gravitational wave.
 *
 * Music: licensed recordings (MUSIC_TRACKS, public/audio/); the black hole theme falls back
 * to an organ synthesised live if its file is missing.
 *
 * Browsers only allow audio after a user gesture: `start()` begins right away when the
 * browser allows it (the dust of the loading screen), otherwise it waits, without creating
 * an AudioContext (that would log "The AudioContext was not allowed to start"), and
 * `unlock()` starts it on the first click, tap or key press. The mute
 * choice is remembered (localStorage). While a YouTube documentary plays, the universe and
 * every sound effect go quiet (`setExternalAudio`).
 * Kept free of three.js imports: the header's sound button never pulls the 3D bundle.
 */

type Music = "blackHole" | "landscape";
type Listener = () => void;

/** Interface and universe sound effects */
export type SoundEffect =
  | "click"
  | "select"
  | "toggleOn"
  | "toggleOff"
  | "open"
  | "close"
  | "save"
  | "enterUniverse"
  | "exitUniverse"
  | "home"
  | "zoomIn"
  | "zoomOut"
  | "focusIn"
  | "focusOut"
  | "wave";

const STORAGE_KEY = "einstein:sound-muted";
const VOLUME_KEY = "einstein:sound-volume";
const DEFAULT_VOLUME = 0.8;
const MASTER_VOLUME = 0.85;
const VOID_VOLUME = 0.5;
/** Effects sit clearly above the dust and the music: they answer the visitor's actions */
const SFX_VOLUME = 1.5;
const SCHEDULE_AHEAD = 0.5; // seconds of notes queued in advance
const TICK_MS = 120;

/** Looped recordings (Pixabay Content License, see README › Music) */
const MUSIC_TRACKS: Record<Music, string> = {
  // "Interstellar" by QuentinGaming
  blackHole: "/audio/interstellar-quentingaming.mp3",
  // "Sci-Fi Ambient" by AtlasAudio
  landscape: "/audio/sci-fi-ambient-atlasaudio.mp3",
};
/** Mix of each recording: the ambient piece stays a subtle bed under the dust */
const TRACK_LEVEL: Record<Music, number> = { blackHole: 0.62, landscape: 0.34 };
/** How loud the dust stays under each music (share of its normal level) */
const VOID_UNDER: Record<Music, number> = { blackHole: 0.4, landscape: 0.8 };

/** Note number → frequency (A4 = 69 = 440 Hz) */
const hz = (note: number): number => 440 * Math.pow(2, (note - 69) / 12);

/*
 * Black hole theme (organ, the fallback of the recording), A minor: Am · F · Dm · E,
 * 8 beats per chord at 66 BPM. Builds up over the cycles: pedal + swelling chord, then a
 * clock-like ostinato, then the same ostinato an octave higher.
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

/** Shortest gap between two plays of the same effect (a held key or a fast wheel) */
const EFFECT_GAP_MS: Partial<Record<SoundEffect, number>> = {
  zoomIn: 140,
  zoomOut: 140,
  select: 50,
  click: 50,
};

const readVolume = (): number => {
  try {
    const stored = window.localStorage.getItem(VOLUME_KEY);
    const value = Number(stored);
    return stored !== null && value >= 0 && value <= 1 ? value : DEFAULT_VOLUME;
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

/**
 * Whether an AudioContext may start without a gesture. Firefox says so directly
 * (getAutoplayPolicy); Chrome and Safari 16.4+ tell whether the visitor has interacted yet
 * (userActivation). Older browsers: try, as before
 */
const autoplayAllowed = (): boolean => {
  const nav = navigator as Navigator & {
    getAutoplayPolicy?: (type: "audiocontext") => string;
    userActivation?: { hasBeenActive: boolean };
  };
  if (typeof nav.getAutoplayPolicy === "function")
    return nav.getAutoplayPolicy("audiocontext") === "allowed";
  if (nav.userActivation) return nav.userActivation.hasBeenActive;
  return true;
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
  private turnGain!: GainNode;
  private turnFilter!: BiquadFilterNode;
  private turnPan!: StereoPannerNode;
  private effects!: GainNode;
  private musicGains!: Record<Music, GainNode>;
  private reverb!: ConvolverNode;
  private brown!: AudioBuffer;
  private white!: AudioBuffer;

  private muted = typeof window === "undefined" ? false : readMuted();
  private volume =
    typeof window === "undefined" ? DEFAULT_VOLUME : readVolume();
  private external = 0;
  private listeners = new Set<Listener>();
  /** What is explored (zoomed into) and whether the universe view is on */
  private focus: "blackHole" | "galaxy" | null = null;
  private landscape = false;
  private music: Music | null = null;
  private closeness = 0;
  private warp = 0;
  private gravity = 0;
  private turn = 0;
  private sequencer = 0;
  private nextBeat = 0;
  private beat = 0;
  private lastEffect: Partial<Record<SoundEffect, number>> = {};
  /** Decoded recordings (null = not available, synth or silence instead) */
  private tracks: Partial<Record<Music, Promise<AudioBuffer | null>>> = {};
  private playing: Partial<Record<Music, AudioBufferSourceNode>> = {};
  private synthOrgan = false;
  /** start() was asked for, but the browser allows sound only after a gesture */
  private waiting = false;

  /** The browser can play Web Audio (hidden button otherwise) */
  readonly supported =
    typeof window !== "undefined" &&
    ("AudioContext" in window || "webkitAudioContext" in window);

  /* ------------------------------------------------------------ public API */

  isMuted = (): boolean => this.muted;

  /** Silent right now: muted by the visitor, or quiet while a documentary plays */
  isSilenced = (): boolean => this.muted || this.external > 0;

  /** The browser holds the sound back until the visitor interacts (autoplay policy) */
  isBlocked = (): boolean =>
    !this.muted &&
    (this.waiting || (this.ctx !== null && this.ctx.state === "suspended"));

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

  /**
   * Starts the universe as early as possible (the dust of the loading screen). Without a
   * gesture the browser may keep it suspended: `unlock()` resumes it on the first one
   */
  start = (): void => {
    if (!this.supported || this.muted || this.ctx) return;
    if (!autoplayAllowed()) {
      this.waiting = true;
      this.listeners.forEach((listener) => listener());
      return;
    }
    this.build();
    this.resume();
  };

  /** Creates (or resumes) the audio graph - inside a user gesture it always works */
  unlock = (): void => {
    // A scroll (wheel) is no gesture for the browser: wait for a real one
    if (!this.supported || this.muted || !autoplayAllowed()) return;
    if (!this.ctx) this.build();
    this.resume();
    if (this.waiting) {
      this.waiting = false;
      this.listeners.forEach((listener) => listener());
    }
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
   * Another sound source plays (a YouTube documentary): the universe and its effects go
   * quiet until every source is done. Does not change the visitor's mute choice.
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
    // A soft, deep rush of air (never a hiss): dark filtered noise and a faint low hum
    this.ramp(this.warpGain.gain, shaped * 0.13, 0.25);
    this.ramp(this.warpFilter.frequency, 180 + intensity * 650, 0.3);
    this.ramp(this.engineGain.gain, shaped * 0.025, 0.3);
    this.ramp(this.engine.frequency, 38 + intensity * 70, 0.15);
  };

  /**
   * How fast the visitor turns the camera (0..1, sign = direction): the air of the turn,
   * brighter and wider the faster it spins
   */
  setTurn = (speed: number): void => {
    if (!this.ctx) return;
    const level = Math.min(1, Math.abs(speed));
    if (Math.abs(level - this.turn) < 0.015) return;
    this.turn = level;
    this.ramp(this.turnGain.gain, Math.pow(level, 1.4) * 0.16, 0.12);
    this.ramp(this.turnFilter.frequency, 380 + level * 1500, 0.15);
    this.ramp(this.turnPan.pan, Math.sign(speed) * level * 0.55, 0.2);
  };

  /** Zoomed into a black hole / a galaxy (null = back to the page or the sky) */
  setFocus = (kind: "blackHole" | "galaxy" | null): void => {
    if (kind === this.focus) return;
    this.focus = kind;
    this.updateMusic();
  };

  /** Universe view on / off (its ambient music) */
  setLandscape = (active: boolean): void => {
    if (active === this.landscape) return;
    this.landscape = active;
    this.updateMusic();
  };

  /** How close the zoom is (0..1): the black hole theme swells as the visitor dives in */
  setCloseness = (closeness: number): void => {
    if (!this.ctx || Math.abs(closeness - this.closeness) < 0.02) return;
    this.closeness = closeness;
    if (this.music === "blackHole")
      this.ramp(this.musicGains.blackHole.gain, 0.7 + closeness * 0.45, 1.2);
  };

  /** Gravity felt near a black hole (0..1): a deep rumble, in sync with the camera shake */
  setGravity = (gravity: number): void => {
    if (!this.ctx || Math.abs(gravity - this.gravity) < 0.01) return;
    this.gravity = gravity;
    this.ramp(this.rumbleGain.gain, gravity * 0.6, 0.2);
  };

  /** Plays a sound effect (silent while muted, during a documentary or before a gesture) */
  play = (effect: SoundEffect): void => {
    if (!this.supported || this.muted) return;
    // A click is a gesture: the very first one also turns the universe on
    if (!this.ctx) this.unlock();
    const ctx = this.ctx;
    if (!ctx || this.external || ctx.state !== "running") return;
    const now = performance.now();
    const gap = EFFECT_GAP_MS[effect] ?? 90;
    if (now - (this.lastEffect[effect] ?? -Infinity) < gap) return;
    this.lastEffect[effect] = now;
    const t = ctx.currentTime + 0.01;
    switch (effect) {
      case "click":
        this.blip(t, 1650, 1250, 0.05, 0.16, "sine");
        break;
      case "select":
        this.blip(t, 880, 880, 0.07, 0.11, "triangle");
        this.blip(t + 0.055, 1320, 1320, 0.09, 0.09, "triangle");
        break;
      case "toggleOn":
        this.blip(t, 660, 990, 0.12, 0.12, "triangle");
        break;
      case "toggleOff":
        this.blip(t, 990, 600, 0.12, 0.1, "triangle");
        break;
      case "open":
        this.whoosh(t, 0.45, 300, 2600, 0.18, 1.2);
        this.chime(t + 0.12, [76, 83], 0.05, 1.4);
        break;
      case "close":
        this.whoosh(t, 0.35, 2200, 320, 0.13, 1.2);
        break;
      case "save":
        this.chime(t, [72, 76, 79, 84], 0.06, 1.6, 0.07);
        break;
      case "enterUniverse":
        // Lifting off into the universe: a deep swell rising into a bright shimmer
        this.whoosh(t, 1.6, 140, 3400, 0.32, 0.9);
        this.sweep(t, 1.4, 55, 110, 0.22);
        this.chime(t + 0.9, [69, 76, 81, 88], 0.045, 3.2, 0.11);
        break;
      case "exitUniverse":
        this.whoosh(t, 1.1, 3000, 180, 0.26, 0.9);
        this.chime(t + 0.35, [81, 76, 69], 0.04, 2.2, 0.1);
        break;
      case "home":
        // Back home through space-time: a warp whoosh and a rising arpeggio
        this.whoosh(t, 1.2, 200, 3000, 0.3, 0.9);
        this.chime(t + 0.25, [64, 69, 72, 76, 81], 0.05, 2.4, 0.08);
        break;
      case "zoomIn":
        this.whoosh(t, 0.42, 420, 2400, 0.17, 2.2);
        break;
      case "zoomOut":
        this.whoosh(t, 0.42, 2200, 380, 0.15, 2.2);
        break;
      case "focusIn":
        // The long glide into a black hole or a galaxy
        this.whoosh(t, 1.5, 160, 2800, 0.3, 1.1);
        this.sweep(t, 1.6, 70, 38, this.focus === "blackHole" ? 0.3 : 0.12);
        break;
      case "focusOut":
        this.whoosh(t, 1.1, 2600, 200, 0.24, 1.1);
        break;
      case "wave":
        this.chirp(t);
        break;
    }
  };

  /* -------------------------------------------------------------- graph */

  private build(): void {
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    // Phones and tablets: larger audio buffers ("playback" latency) so a busy or weak CPU
    // never starves the audio thread (crackles and dropouts); a few more milliseconds of
    // latency do not matter for an ambient soundscape
    const handheld = window.matchMedia("(pointer: coarse)").matches;
    const ctx = new AudioCtx({
      latencyHint: handheld ? "playback" : "interactive",
    });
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

    // Long, dark reverb: the vastness of space. Its 5 s impulse is the costliest part of
    // the whole engine (~0.5 s of main thread on a phone, more at 96 kHz): it is filled
    // in once the browser is idle, so the loading screen never freezes. Until then the
    // reverb is just silent - the sounds themselves start right away
    this.reverb = ctx.createConvolver();
    const fillReverb = (): void => {
      // A shorter tail on phones: convolving it is the heaviest work of the audio thread
      if (this.ctx === ctx)
        this.reverb.buffer = this.impulse(handheld ? 2.5 : 5);
    };
    if (typeof window.requestIdleCallback === "function")
      window.requestIdleCallback(fillReverb, { timeout: 3000 });
    else window.setTimeout(fillReverb, 1500);
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    this.reverb.connect(wet).connect(this.master);

    // Sound effects: their own bus, with a touch of the reverb
    this.effects = ctx.createGain();
    this.effects.gain.value = SFX_VOLUME;
    this.effects.connect(this.master);
    const send = ctx.createGain();
    send.gain.value = 0.35;
    this.effects.connect(send).connect(this.reverb);

    this.buildVoid();
    this.buildWarp();
    this.buildTurn();
    this.buildMusic();

    document.addEventListener("visibilitychange", this.handleVisibility);
    ctx.addEventListener("statechange", () =>
      this.listeners.forEach((listener) => listener()),
    );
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
    this.warpFilter.type = "lowpass";
    this.warpFilter.frequency.value = 180;
    this.warpFilter.Q.value = 0.5;
    this.warpGain = ctx.createGain();
    this.warpGain.gain.value = 0;
    this.noise(this.brown).connect(this.warpFilter).connect(this.warpGain);
    this.warpGain.connect(this.master);
    this.warpGain.connect(this.reverb);

    this.engine = ctx.createOscillator();
    this.engine.type = "sine";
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

  /** The camera turning: soft air panned towards the direction of the turn */
  private buildTurn(): void {
    const ctx = this.ctx!;
    this.turnFilter = ctx.createBiquadFilter();
    this.turnFilter.type = "bandpass";
    this.turnFilter.frequency.value = 380;
    this.turnFilter.Q.value = 1.4;
    this.turnGain = ctx.createGain();
    this.turnGain.gain.value = 0;
    this.turnPan = ctx.createStereoPanner();
    this.noise(this.brown)
      .connect(this.turnFilter)
      .connect(this.turnGain)
      .connect(this.turnPan);
    this.turnPan.connect(this.effects);
  }

  private buildMusic(): void {
    const ctx = this.ctx!;
    const bus = (): GainNode => {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(this.master);
      gain.connect(this.reverb);
      return gain;
    };
    this.musicGains = { blackHole: bus(), landscape: bus() };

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
    this.updateMusic();
  }

  /* --------------------------------------------------------------- music */

  /**
   * One music at a time: a black hole plays only its theme (the ambient piece fades out,
   * never on top of it); the universe view and the close-up of a galaxy share the
   * ambient piece
   */
  private updateMusic(): void {
    const ambient = this.landscape || this.focus === "galaxy";
    const next: Music | null =
      this.focus === "blackHole" ? "blackHole" : ambient ? "landscape" : null;
    if (!this.ctx) {
      this.music = next;
      return;
    }
    const previous = this.music;
    this.music = next;
    (Object.keys(this.musicGains) as Music[]).forEach((key) =>
      this.ramp(this.musicGains[key].gain, key === next ? 1 : 0, 1.6),
    );
    this.ramp(
      this.void.gain,
      next ? VOID_VOLUME * VOID_UNDER[next] : VOID_VOLUME,
      1.8,
    );
    // The black hole theme restarts each visit; the ambient piece keeps playing (at zero)
    // while the universe view is on, so it comes back where it was
    if (previous === "blackHole" && next !== "blackHole")
      this.stopTrack("blackHole");
    if (!ambient) this.stopTrack("landscape");
    if (next) void this.startTrack(next);
  }

  /** Downloads and decodes a recording once (null when the file is not there) */
  private loadTrack(music: Music): Promise<AudioBuffer | null> {
    this.tracks[music] ??= fetch(MUSIC_TRACKS[music])
      .then((response) =>
        // A missing file falls back to index.html (SPA): only real audio counts
        response.ok &&
        response.headers.get("content-type")?.startsWith("audio/")
          ? response.arrayBuffer()
          : null,
      )
      .then((data) => (data ? this.ctx!.decodeAudioData(data) : null))
      .catch(() => null);
    return this.tracks[music];
  }

  private async startTrack(music: Music): Promise<void> {
    if (this.playing[music]) return;
    const buffer = await this.loadTrack(music);
    const ctx = this.ctx;
    if (!ctx || this.music !== music || this.playing[music]) return; // left meanwhile
    if (!buffer) {
      if (music === "blackHole") this.startOrgan();
      return;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const level = ctx.createGain();
    level.gain.value = TRACK_LEVEL[music];
    source.connect(level).connect(this.musicGains[music]);
    source.start();
    this.playing[music] = source;
  }

  private stopTrack(music: Music): void {
    if (music === "blackHole") this.synthOrgan = false;
    const source = this.playing[music];
    if (!source || !this.ctx) return;
    delete this.playing[music];
    source.stop(this.ctx.currentTime + 2); // after the fade out
  }

  /* ------------------------------------------ black hole theme: the organ */

  /** The theme starts from its first bar (no burst of late notes after a quick re-zoom) */
  private startOrgan(): void {
    this.synthOrgan = true;
    this.beat = 0;
    this.nextBeat = this.ctx!.currentTime + 0.15;
    if (!this.sequencer)
      this.sequencer = window.setInterval(this.schedule, TICK_MS);
  }

  private schedule = (): void => {
    const ctx = this.ctx;
    if (!ctx) return;
    if (!this.synthOrgan || this.music !== "blackHole") {
      if (ctx.currentTime > this.nextBeat + 2) {
        window.clearInterval(this.sequencer);
        this.sequencer = 0;
      }
      return;
    }
    while (this.nextBeat < ctx.currentTime + SCHEDULE_AHEAD) {
      this.organBeat(this.nextBeat);
      this.nextBeat += ORGAN_BEAT;
      this.beat += 1;
    }
  };

  /** One beat of the organ theme */
  private organBeat(time: number): void {
    const out = this.musicGains.blackHole;
    const bar = Math.floor(this.beat / ORGAN_BEATS);
    const chord = ORGAN_CHORDS[bar % ORGAN_CHORDS.length];
    const cycle = Math.floor(bar / ORGAN_CHORDS.length);
    const inBar = this.beat % ORGAN_BEATS;
    const length = ORGAN_BEAT * ORGAN_BEATS;
    if (inBar === 0) {
      chord.forEach((note, i) =>
        this.organ(out, hz(note), time, length, i < 2 ? 0.045 : 0.026, true),
      );
    }
    if (cycle >= 1 || bar >= 2) {
      const note = chord[ORGAN_OSTINATO[inBar]] + 12;
      this.organ(out, hz(note), time, ORGAN_BEAT * 0.9, 0.02, false);
      if (cycle >= 2)
        this.organ(out, hz(note + 12), time, ORGAN_BEAT * 0.9, 0.011, false);
    }
    // Tick… tock: every hour there is seven years on Earth
    this.tick(out, time, inBar % 2 === 0);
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

  /* ------------------------------------------------------ sound effects */

  /** A short tone gliding between two pitches (interface clicks and switches) */
  private blip(
    time: number,
    from: number,
    to: number,
    length: number,
    volume: number,
    type: OscillatorType,
  ): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, time);
    osc.frequency.exponentialRampToValueAtTime(to, time + length);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
    osc.connect(gain).connect(this.effects);
    osc.start(time);
    osc.stop(time + length + 0.02);
  }

  /** Air rushing past: band-passed noise sweeping from one pitch to another */
  private whoosh(
    time: number,
    length: number,
    from: number,
    to: number,
    volume: number,
    q: number,
  ): void {
    const ctx = this.ctx!;
    const source = ctx.createBufferSource();
    source.buffer = this.white;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, time);
    filter.frequency.exponentialRampToValueAtTime(to, time + length);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + length * 0.45);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(from < to ? -0.3 : 0.3, time);
    panner.pan.linearRampToValueAtTime(from < to ? 0.3 : -0.3, time + length);
    source.connect(filter).connect(gain).connect(panner).connect(this.effects);
    source.start(time, Math.random());
    source.stop(time + length + 0.05);
  }

  /** A deep sine swelling and gliding (the body under the big transitions) */
  private sweep(
    time: number,
    length: number,
    from: number,
    to: number,
    volume: number,
  ): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(from, time);
    osc.frequency.exponentialRampToValueAtTime(to, time + length);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + length * 0.4);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
    osc.connect(gain).connect(this.effects);
    osc.start(time);
    osc.stop(time + length + 0.05);
  }

  /** A few soft bell notes (glass-like: sine + a high partial), arpeggiated */
  private chime(
    time: number,
    notes: number[],
    volume: number,
    decay: number,
    spread = 0,
  ): void {
    const ctx = this.ctx!;
    notes.forEach((note, index) => {
      const start = time + index * spread;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + decay);
      gain.connect(this.effects);
      [
        [1, 1],
        [2.76, 0.18],
      ].forEach(([ratio, level]) => {
        const osc = ctx.createOscillator();
        osc.frequency.value = hz(note) * ratio;
        const partial = ctx.createGain();
        partial.gain.value = level;
        osc.connect(partial).connect(gain);
        osc.start(start);
        osc.stop(start + decay + 0.05);
      });
    });
  }

  /**
   * Gravitational wave: the "chirp" of two black holes spiralling together, as LIGO's
   * signals sound when played as audio - a deep tone rising in pitch and loudness ever
   * faster, cut off at the merger, then the spacetime around it rings down
   */
  private chirp(time: number): void {
    const ctx = this.ctx!;
    const length = 1.9;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    // f(t) ∝ (t_c - t)^(-3/8): sampled as a curve rising faster and faster
    const curve = new Float32Array(64);
    for (let i = 0; i < curve.length; i += 1) {
      const remaining = 1 - (i / (curve.length - 1)) * 0.985;
      curve[i] = 34 * Math.pow(remaining, -3 / 8);
    }
    osc.frequency.setValueCurveAtTime(curve, time, length);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.06, time + length * 0.55);
    gain.gain.exponentialRampToValueAtTime(0.32, time + length);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + length + 0.5);
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 900;
    osc.connect(tone).connect(gain).connect(this.effects);
    osc.start(time);
    osc.stop(time + length + 0.6);
    // The ripple sweeping past: a soft, very low swell of the whole sky
    this.sweep(time + length - 0.1, 2.6, 46, 30, 0.3);
    this.whoosh(time + length - 0.2, 2.2, 1200, 160, 0.09, 0.8);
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
    void ctx.resume().catch(() => undefined);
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

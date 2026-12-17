/**
 * Graphics settings of the site, like the video options of a game. A preset sets every
 * option at once; each option can then be tuned on its own ("custom"):
 * - universe: detail of the 3D sky (particles, textures, raytracing steps); the low level
 *   freezes it (nothing turns or twinkles)
 * - resolution: how many pixels the 3D sky is rendered with; the low level scales a few
 *   big pixels up crisply, like a retro game
 * - effects: shooting stars, meteor showers, gravitational waves, hyperspace tunnel
 * - motion: the scroll animations of the page (full, a simple fade, or none)
 * - fps: frame-rate cap of the 3D sky
 * - glass: the blur behind the glass panels
 * Lower settings keep the same universe and content, rendered with less work, so weaker
 * phones stay fluid. Saved in this browser; "auto" picks a preset from the device.
 */

export type Level = "high" | "balanced" | "low";
export type QualityPreset = "auto" | Level | "custom";
export type EffectsLevel = "full" | "reduced" | "off";
export type MotionLevel = "full" | "reduced" | "off";
export type FpsCap = 0 | 60 | 30;

export type QualityOptions = {
  universe: Level;
  resolution: Level;
  effects: EffectsLevel;
  motion: MotionLevel;
  /** 0 = the display's own rate */
  fps: FpsCap;
  glass: boolean;
};

export type QualitySettings = QualityOptions & {
  preset: QualityPreset;
  /** Small frames-per-second counter in the corner */
  showFps: boolean;
};

/** What the 3D scene is built with */
export type QualityProfile = {
  /** Share of the stars, dust and galaxy particles */
  density: number;
  maxPixelRatio: number;
  /** Raymarching steps of the black holes (the costliest pixels) */
  blackHoleSteps: number;
  /** 0 = the display's own rate */
  maxFps: number;
  distantGalaxies: number;
  tunnelStars: number;
  twinklingStars: number;
  /** Size of the baked sky textures (Milky Way; nebulae get their own, finer one) */
  skyTexture: number;
  nebulaTexture: number;
  /** Meteors per shower */
  showerSize: [number, number];
  /** Points per hyperspace streak and per meteor trail (rewritten on the CPU every frame) */
  tunnelTrail: number;
  meteorTrail: number;
  maxMeteors: number;
  /** Animated sky events */
  effects: EffectsLevel;
  /**
   * A frozen universe: galaxies and black holes stop turning, stars stop twinkling and
   * the camera only moves with the scroll (no automatic drift)
   */
  still: boolean;
  /** Rendered at a low resolution and scaled up with hard pixels, like a retro game */
  pixelated: boolean;
};

/** Detail of the 3D universe for each level */
const UNIVERSE: Record<
  Level,
  Omit<QualityProfile, "maxFps" | "effects" | "maxPixelRatio" | "pixelated">
> = {
  high: {
    density: 1,
    blackHoleSteps: 80,
    distantGalaxies: 46,
    tunnelStars: 1800,
    twinklingStars: 2200,
    skyTexture: 2048,
    nebulaTexture: 2048,
    showerSize: [6, 10],
    tunnelTrail: 10,
    meteorTrail: 30,
    maxMeteors: 100,
    still: false,
  },
  balanced: {
    density: 0.45,
    blackHoleSteps: 56,
    distantGalaxies: 28,
    tunnelStars: 700,
    twinklingStars: 900,
    skyTexture: 1024,
    nebulaTexture: 1024,
    showerSize: [4, 7],
    tunnelTrail: 7,
    meteorTrail: 18,
    maxMeteors: 50,
    still: false,
  },
  low: {
    density: 0.2,
    blackHoleSteps: 32,
    distantGalaxies: 14,
    tunnelStars: 300,
    twinklingStars: 450,
    skyTexture: 1024,
    nebulaTexture: 512,
    showerSize: [3, 5],
    tunnelTrail: 4,
    meteorTrail: 10,
    maxMeteors: 24,
    still: true,
  },
};

/** Render resolution of the 3D sky for each level (pixels per CSS pixel, at most) */
const RESOLUTION: Record<
  Level,
  Pick<QualityProfile, "maxPixelRatio" | "pixelated">
> = {
  high: { maxPixelRatio: 1.5, pixelated: false },
  balanced: { maxPixelRatio: 1, pixelated: false },
  low: { maxPixelRatio: 0.45, pixelated: true },
};

/** What each preset sets */
export const PRESET_OPTIONS: Record<Level, QualityOptions> = {
  high: {
    universe: "high",
    resolution: "high",
    effects: "full",
    motion: "full",
    fps: 0,
    glass: true,
  },
  balanced: {
    universe: "balanced",
    resolution: "balanced",
    effects: "reduced",
    motion: "reduced",
    fps: 60,
    glass: true,
  },
  low: {
    universe: "low",
    resolution: "low",
    effects: "off",
    motion: "off",
    fps: 30,
    glass: false,
  },
};

export const DEFAULT_SETTINGS: QualitySettings = {
  preset: "auto",
  ...PRESET_OPTIONS.balanced,
  showFps: false,
};

const STORAGE_KEY = "einstein:graphics";
const NO_GLASS_CLASS = "no-glass";
const MOTION_OFF_CLASS = "motion-off";
const LEVELS: Level[] = ["high", "balanced", "low"];

type Hardware = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};

/** Steps the automatic preset down this visit (not saved) */
let downgrades = 0;

type Gpu = "software" | "weak" | "capable" | "unknown";

/** Drawn on the CPU (no graphics driver, a remote desktop, a virtual machine) */
const SOFTWARE_GPU =
  /swiftshader|llvmpipe|softpipe|software|basic render driver|mesa offscreen/i;
/** Entry-level and older phone / laptop GPUs: the raytraced black holes are too heavy */
const WEAK_GPU =
  /mali-(4\d\d|t[6-8]\d\d|g31|g51|g52)|adreno \(tm\) [2-5]\d\d|powervr|intel.*\bhd graphics( [2-5]\d{2,3})?\b|gma \d/i;

const GPU_KEY = "einstein:gpu";
const GPUS: Gpu[] = ["software", "weak", "capable", "unknown"];

/**
 * The class of the GPU, remembered from an earlier visit (asking the driver costs a
 * WebGL context: never done while the page loads, see `classifyGpu`)
 */
let gpu: Gpu = ((): Gpu => {
  try {
    const saved = window.localStorage.getItem(GPU_KEY);
    return GPUS.includes(saved as Gpu) ? (saved as Gpu) : "unknown";
  } catch {
    return "unknown";
  }
})();

/**
 * Classifies the GPU from a WebGL context the caller already made (the 3D sky checks for
 * WebGL anyway, once the page is shown and the browser is idle), remembers it for the
 * next visits and, on the automatic preset, applies a lower level right away
 */
export const classifyGpu = (
  gl: WebGLRenderingContext | WebGL2RenderingContext,
): void => {
  let found: Gpu = "unknown";
  try {
    let name = String(gl.getParameter(gl.RENDERER) ?? "");
    // Chrome and Safari only name the GPU through this extension (Firefox in RENDERER)
    if (/^webkit webgl$/i.test(name)) {
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      if (info) name = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
    }
    found = SOFTWARE_GPU.test(name)
      ? "software"
      : WEAK_GPU.test(name)
        ? "weak"
        : "capable";
  } catch {
    return; // decide from the CPU and memory alone
  }
  if (found === gpu) return;
  gpu = found;
  try {
    window.localStorage.setItem(GPU_KEY, found);
  } catch {
    // Not remembered (storage blocked): classified again next visit
  }
  if (settings.preset === "auto") notify();
};

/**
 * Automatic preset from the device: laptops and desktops get the full universe, phones and
 * tablets the balanced one, and weak hardware (few CPU cores, little memory or an
 * entry-level GPU, like budget Android phones and old laptops) one level lower. Software
 * rendering (no GPU) and the browser's data saver go straight to the light one. Then,
 * while the page runs, a device that still cannot keep up steps down further (`degrade`)
 * for the rest of the visit.
 */
export const autoPreset = (): Level => {
  if (typeof window === "undefined") return "balanced";
  const hardware = navigator as Hardware;
  const weakCpu =
    (hardware.hardwareConcurrency ?? 8) <= 4 ||
    (hardware.deviceMemory ?? 8) <= 3;
  const graphics = gpu;
  const desktop = window.matchMedia(
    "(min-width: 1024px) and (pointer: fine)",
  ).matches;
  const start =
    graphics === "software" || hardware.connection?.saveData
      ? LEVELS.length - 1
      : (desktop ? 0 : 1) + (weakCpu ? 1 : 0) + (graphics === "weak" ? 1 : 0);
  return LEVELS[Math.min(LEVELS.length - 1, start + downgrades)];
};

/** The options actually used: the automatic preset follows the device */
export const resolveOptions = (settings: QualitySettings): QualityOptions =>
  settings.preset === "auto"
    ? PRESET_OPTIONS[autoPreset()]
    : {
        universe: settings.universe,
        resolution: settings.resolution,
        effects: settings.effects,
        motion: settings.motion,
        fps: settings.fps,
        glass: settings.glass,
      };

/** The 3D scene profile for the given options */
export const profileFor = (options: QualityOptions): QualityProfile => ({
  ...UNIVERSE[options.universe],
  ...RESOLUTION[options.resolution],
  maxFps: options.fps,
  effects: options.effects,
});

/**
 * Estimated rendering load of a set of options (0..1, the high preset = 1), for the meter
 * of the settings: weighted by what each option really costs (the 3D sky's pixels and
 * particles first, then its effects, the glass blur and the page animations)
 */
export const estimateLoad = (options: QualityOptions): number => {
  const level = { high: 1, balanced: 0.5, low: 0.18 } as const;
  const effects = { full: 1, reduced: 0.45, off: 0 } as const;
  const fps = { 0: 1, 60: 0.85, 30: 0.5 } as const;
  const load =
    level[options.universe] * 0.32 +
    level[options.resolution] * 0.3 +
    effects[options.effects] * 0.12 +
    effects[options.motion] * 0.06 +
    (options.glass ? 1 : 0) * 0.08 +
    fps[options.fps] * 0.12;
  return Math.round(load * 100) / 100;
};

const pick = <T>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

/** The settings saved in this browser (defaults when missing, invalid or blocked) */
export const loadSettings = (): QualitySettings => {
  try {
    const saved = JSON.parse(
      window.localStorage.getItem(STORAGE_KEY) ?? "null",
    ) as Record<string, unknown> | null;
    if (!saved || typeof saved !== "object") return DEFAULT_SETTINGS;
    const preset = pick<QualityPreset>(
      saved.preset,
      ["auto", "high", "balanced", "low", "custom"],
      "auto",
    );
    // Settings saved before the options existed: take them from the preset
    const base =
      preset === "auto" || preset === "custom"
        ? PRESET_OPTIONS.balanced
        : PRESET_OPTIONS[preset];
    return {
      preset,
      universe: pick(saved.universe, LEVELS, base.universe),
      resolution: pick(saved.resolution, LEVELS, base.resolution),
      effects: pick<EffectsLevel>(
        saved.effects,
        ["full", "reduced", "off"],
        base.effects,
      ),
      motion: pick<MotionLevel>(
        saved.motion,
        ["full", "reduced", "off"],
        base.motion,
      ),
      fps: pick<FpsCap>(saved.fps, [0, 60, 30], base.fps),
      glass:
        typeof saved.glass === "boolean"
          ? saved.glass
          : saved.lightInterface === true
            ? false
            : base.glass,
      showFps: saved.showFps === true,
    };
  } catch {
    return DEFAULT_SETTINGS; // storage blocked (private mode): defaults, nothing breaks
  }
};

const listeners = new Set<() => void>();
let settings: QualitySettings =
  typeof window === "undefined" ? DEFAULT_SETTINGS : loadSettings();
let resolved: QualityOptions = resolveOptions(settings);

/** The options in use right now (the same object until something changes) */
export const currentOptions = (): QualityOptions => resolved;

const apply = (): void => {
  resolved = resolveOptions(settings);
  if (typeof document === "undefined") return;
  // No glass blur: the costliest effect while scrolling on weak phones
  document.documentElement.classList.toggle(NO_GLASS_CLASS, !resolved.glass);
  // No page animations: CSS loops of the content stop as well
  document.documentElement.classList.toggle(
    MOTION_OFF_CLASS,
    resolved.motion === "off",
  );
};
apply();

const notify = (): void => {
  apply();
  listeners.forEach((listener) => listener());
};

export const quality = {
  get: (): QualitySettings => settings,
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  /** Applies and remembers new settings */
  save: (next: QualitySettings): void => {
    settings = { ...next };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Not remembered (storage blocked), still applied for this visit
    }
    notify();
  },
  reset: (): void => quality.save(DEFAULT_SETTINGS),
  /**
   * The device keeps dropping frames even at the lowest resolution: on the automatic
   * preset, step down one level for the rest of this visit. Returns false at the bottom
   */
  degrade: (): boolean => {
    if (settings.preset !== "auto" || autoPreset() === "low") return false;
    downgrades += 1;
    settings = { ...settings };
    notify();
    return true;
  },
};

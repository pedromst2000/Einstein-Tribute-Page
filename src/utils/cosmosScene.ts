import {
  Group,
  Mesh,
  Object3D,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { COSMOS_INTERACT_EVENT, isEmptySpace } from "./emptySpace";
import {
  DEG,
  DynamicPoints,
  SKY_RADIUS,
  clamp,
  createSkyBackdrop,
  gaussian,
  random,
  randomTint,
  skyPoint,
} from "./cosmos/shared";
import { BLACK_HOLE_PROFILES, createBlackHole } from "./cosmos/blackHole";
import {
  createConstellations,
  createCosmicWeb,
  createOpenCluster,
  createPleiades,
  createStarCluster,
  createStarDust,
  createStarField,
  createTwinklingStars,
} from "./cosmos/sky";
import {
  createAndromeda,
  createCentaurusA,
  createDistantGalaxy,
  createMilkyWayGalaxy,
  createPinwheel,
  createSombrero,
  createTriangulum,
  createWhirlpool,
  tintGalaxy,
  type Galaxy,
  type GalaxyArchetype,
} from "./cosmos/galaxies";
import {
  GALACTIC_CENTRE,
  createMilkyWay,
  type MilkyWay,
} from "./cosmos/milkyWay";
import { createNebulae, type Nebulae } from "./cosmos/nebulae";
import { GravitationalWave } from "./cosmos/gravitationalWave";
import { cosmicSound } from "./cosmos/sound";
import type { QualityProfile } from "./cosmos/quality";
import {
  COSMOS_EXIT_EVENT,
  COSMOS_FOCUS_EVENT,
  COSMOS_HOVER_EVENT,
  COSMOS_LANDSCAPE_EVENT,
  COSMOS_ZOOM_EVENT,
  type CosmosAccent,
  type CosmosGalaxyShape,
  type CosmosLandscapeDetail,
  type CosmosObject,
  type CosmosObjectDetail,
  type CosmosZoomDetail,
} from "./cosmos/events";

type CosmosOptions = {
  /** false ⇒ one still frame (prefers-reduced-motion) */
  animate: boolean;
  /** Phones/tablets: low-power GPU, device tilt to look around */
  lowPower: boolean;
  /** Graphics settings: particles, resolution, raytracing steps, frame rate */
  profile: QualityProfile;
  /**
   * Called once if frames stay slow even at the lowest resolution: the device cannot keep
   * up with this level of detail (the app then steps the automatic preset down)
   */
  onStruggle?: () => void;
};

/* ================================================================ settings */

/** Camera travel per scrolled pixel and idle drift per second */
const SCROLL_TRAVEL = 0.7;
const IDLE_DRIFT = 8;

/** Look around (full sphere, like a VR headset) */
const AUTO_YAW = 0.035; // rad/s when nobody interacts
const IDLE_AFTER_MS = 2500;
const LOOK_YAW = 0.6; // mouse look range (rad)
const LOOK_PITCH = 0.42;
const EDGE_X = 0.8; // beyond this (-1..1) the view keeps turning sideways…
const EDGE_Y = 0.72; // …and up / down
const EDGE_SPEED = 0.9; // rad/s at the very edge
const DRAG_SPEED = 0.005;
const MAX_PITCH = 1.45; // almost straight up / down
const SMOOTHING = 6; // camera easing (higher = snappier)
/** Phones / tablets: gentler swipes, a softer glide and half the device tilt */
const TOUCH_SPEED = 0.75;
const TOUCH_SMOOTHING = 3.2;
const GYRO_SCALE = 0.5;

/** Zoom into black holes and galaxies */
/** Default view: as wide as the landscape mode's widest zoom - the sky feels far away */
const BASE_FOV = 70;
/**
 * Portrait screens (phones): the vertical field of view widens so the sky keeps a
 * comfortable horizontal span - otherwise a narrow screen crops the view and every
 * galaxy and black hole looks oversized
 */
const PORTRAIT_SPAN = 58; // horizontal field of view kept on portrait screens (degrees)
const PORTRAIT_MAX_FOV = 96;
const MIN_FOV = 0.6;
const MAX_ZOOM_FOV = 45;
/** Landscape mode (only the universe): free zoom range of the whole sky */
const LANDSCAPE_MIN_FOV = 8;
const LANDSCAPE_MAX_FOV = 80;
/** Phones / small screens: the explore card covers the bottom, the object rises above it */
const COMPACT_WIDTH = 768;
const COMPACT_MAX_FOV = 80;
const COMPACT_LIFT = 0.26; // share of the half view the object is raised by (compact card)
/** Phones in landscape orientation: the object moves right, beside the explore card */
const SHORT_HEIGHT = 520;
const SHORT_SHIFT = 0.46; // share of the half width the object is moved by
const CLICK_TOLERANCE = 6; // px: a click, not a drag
/**
 * Camera shake near a black hole, as a share of the field of view (~8-10 px on screen
 * for the heaviest), plus sudden gravitational jolts every few seconds
 */
const SHAKE = 0.036;
const JOLT = 2;
/** Black holes: the view is slowly, rhythmically pulled in (share of the field of view) */
const PULL = 0.06;

/** Gravitational waves: first one after a while, then rare */
const FIRST_WAVE_MS = 14000;
const WAVE_INTERVAL: [number, number] = [38, 58]; // seconds between waves

/**
 * Distant galaxies: share of each archetype (roughly as observed) and how many at most -
 * rings and collisions stay rare and special
 */
const GALAXY_MIX: [GalaxyArchetype, number, number][] = [
  ["grandDesign", 0.12, 5],
  ["multiArm", 0.09, 4],
  ["flocculent", 0.09, 4],
  ["edgeOn", 0.1, 4],
  ["barred", 0.15, 6],
  ["elliptical", 0.14, 6],
  ["lenticular", 0.08, 3],
  ["irregular", 0.1, 4],
  ["ring", 0.05, 2],
  ["interacting", 0.06, 2],
];
/** Size of each archetype relative to an ordinary spiral */
const ARCHETYPE_SCALE: Record<GalaxyArchetype, number> = {
  grandDesign: 1,
  multiArm: 1.05,
  flocculent: 0.9,
  edgeOn: 1.1,
  barred: 1,
  elliptical: 1,
  lenticular: 0.85,
  irregular: 0.65,
  ring: 0.8,
  interacting: 0.75,
};
/** How far the light reaches, relative to the radius (tidal tails reach far out) */
const ARCHETYPE_REACH: Record<GalaxyArchetype, number> = {
  grandDesign: 1,
  multiArm: 1,
  flocculent: 1,
  edgeOn: 1,
  barred: 1,
  elliptical: 0.7,
  lenticular: 1,
  irregular: 1,
  ring: 1,
  interacting: 2.3,
};
/** Translated type of each archetype in the explore card */
const ARCHETYPE_SHAPE: Record<GalaxyArchetype, CosmosGalaxyShape> = {
  grandDesign: "spiral",
  multiArm: "spiral",
  flocculent: "spiral",
  edgeOn: "spiral",
  barred: "barred",
  elliptical: "elliptical",
  lenticular: "lenticular",
  irregular: "irregular",
  ring: "ring",
  interacting: "interacting",
};
/** Real galaxies of each archetype (catalogue names are the same in every language) */
const GALAXY_NAMES: Record<GalaxyArchetype, string[]> = {
  grandDesign: ["M74", "M100", "M99", "NGC 6946", "NGC 5364", "NGC 3184"],
  multiArm: ["M83", "NGC 1232", "M61", "NGC 2997", "NGC 5584"],
  flocculent: ["NGC 2841", "M63", "NGC 4414", "NGC 7793", "NGC 3521"],
  edgeOn: ["NGC 4565", "NGC 891", "NGC 5907", "NGC 4631", "NGC 3628"],
  barred: [
    "NGC 1300",
    "NGC 1365",
    "NGC 1097",
    "M95",
    "M109",
    "NGC 2903",
    "NGC 1672",
    "M91",
    "NGC 1512",
  ],
  elliptical: [
    "M49",
    "M60",
    "M89",
    "NGC 4889",
    "M105",
    "M59",
    "NGC 1316",
    "IC 1101",
    "NGC 1399",
  ],
  lenticular: ["NGC 5866", "NGC 3115", "NGC 2787", "M85"],
  irregular: ["NGC 4449", "NGC 6822", "IC 10", "NGC 1427A", "NGC 4214"],
  ring: ["Cartwheel Galaxy", "Hoag's Object", "AM 0644-741", "NGC 922"],
  interacting: [
    "Antennae Galaxies",
    "The Mice (NGC 4676)",
    "Arp 273",
    "NGC 2207 & IC 2163",
  ],
};
/** Accents alternate like the timeline (the amber of the CTA is never used for objects) */
const ACCENTS: CosmosAccent[] = ["purple", "blue"];

/* =============================================================== the scene */

type Meteor = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  length: number;
  size: number;
  age: number;
  life: number;
  tint: readonly [number, number, number];
};

type Focusable = {
  object: CosmosObject;
  /** Unit vector from the viewer to the object */
  direction: Vector3;
  /** Apparent radius (radians) */
  angularRadius: number;
  /** Closest zoom (field of view, degrees): galaxies are particles, black holes are raytraced */
  minFov: number;
  /** Black holes: how violently the camera shakes up close (0..1) */
  gravity: number;
  /** Physical size and distance, to rescale the object on small screens */
  radius: number;
  distance: number;
  closest: number;
};

type TunnelStar = {
  angle: number;
  radius: number;
  z: number;
  brightness: number;
  tint: readonly [number, number, number];
};

const TUNNEL_DEPTH = 1600;
const METEOR_TINTS = [
  [1, 1, 1],
  [0.8, 0.88, 1],
  [1, 0.9, 0.72],
  [0.78, 1, 0.85],
] as const;

/**
 * Cinematic 360° universe (WebGL / three.js), inspired by Interstellar & Einstein's relativity.
 * Ordinary matter (stars, the Milky Way, Andromeda and other galaxies, star clusters,
 * constellations), dark matter
 * (cosmic web), dark energy (the web slowly expands), raytraced black holes bending light,
 * frequent shooting stars and meteor showers - spread all around the viewer.
 *
 * Look around like in VR: the view follows the mouse and keeps turning near the screen
 * edges (sideways and up / down), drag / swipe spins it, phones follow the device tilt,
 * and it rotates on its own when nobody interacts.
 * Scroll: a subtle hyperspace - stars stream past the camera in the scroll direction.
 * Click a black hole or a galaxy to zoom into it; now and then a gravitational wave
 * (predicted by Einstein in 1916) ripples across the whole sky.
 * @returns cleanup function
 */
const createCosmosScene = (
  canvas: HTMLCanvasElement,
  { animate, lowPower, profile, onStruggle }: CosmosOptions,
): (() => void) => {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false,
      powerPreference: lowPower ? "low-power" : "high-performance",
    });
  } catch {
    return () => undefined; // No WebGL: the CSS universe gradient stays
  }

  // Capped pixel ratio: the raytraced black holes are the costliest pixels
  const pixelRatio = Math.min(
    window.devicePixelRatio || 1,
    profile.maxPixelRatio,
  );
  const { density, still } = profile;
  renderer.setPixelRatio(pixelRatio);
  // Low quality: a few big pixels scaled up crisply (retro look) instead of a blurry upscale
  canvas.style.imageRendering = profile.pixelated ? "pixelated" : "";
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(60, 1, 1, 4500);
  camera.rotation.order = "YXZ";
  scene.add(camera);
  // Opaque sky first: the canvas never holds half-transparent light (see createSkyBackdrop)
  scene.add(createSkyBackdrop());

  /* --------------------------------------------------- ordinary matter */

  const stars = createStarField(Math.round(16500 * density), pixelRatio);
  scene.add(stars);
  const starMaterial = stars.material as ShaderMaterial;
  // Far stars that twinkle and flare (the brightest with diffraction spikes)
  const twinklingStars = createTwinklingStars(
    profile.twinklingStars,
    pixelRatio,
  );
  scene.add(twinklingStars);
  const twinkleMaterial = twinklingStars.material as ShaderMaterial;

  const sky = new Group();

  // Heavy point clouds are built progressively (one per task) after the first frame,
  // so creating the universe never blocks the main thread in one long task
  const buildQueue: (() => unknown)[] = [
    () => sky.add(createStarDust(Math.round(16000 * density), pixelRatio)),
    () => {
      sky.add(createConstellations(pixelRatio));
      sky.add(createPleiades(pixelRatio));
    },
  ];
  const galaxyMaterials: ShaderMaterial[] = [];
  const addGalaxy = (galaxy: Galaxy): void => {
    galaxy.group.scale.setScalar(objectScale);
    scalables.push(galaxy.group);
    sky.add(galaxy.group);
    galaxyMaterials.push(...galaxy.materials);
  };
  const focusables: Focusable[] = [];
  const addFocusable = (
    object: CosmosObject,
    position: Vector3,
    radius: number,
    closest: number,
    gravity = 0,
  ): void => {
    const angularRadius = Math.atan((radius * objectScale) / position.length());
    focusables.push({
      object,
      direction: position.clone().normalize(),
      angularRadius,
      minFov: Math.max(MIN_FOV, (angularRadius * 2 * closest) / DEG),
      gravity,
      radius,
      distance: position.length(),
      closest,
    });
  };

  /**
   * Small screens: black holes and galaxies shrink (down to ~55 % on a phone), so the sky
   * keeps its scale instead of a few huge objects filling the view. Their click areas
   * and closest zoom follow
   */
  const scalables: Object3D[] = [];
  const screenScale = (): number =>
    clamp(
      Math.min(window.innerWidth, window.innerHeight * 1.2) / 1100,
      0.55,
      1,
    );
  let objectScale = screenScale();
  const applyObjectScale = (): void => {
    objectScale = screenScale();
    scalables.forEach((object) => object.scale.setScalar(objectScale));
    focusables.forEach((item) => {
      item.angularRadius = Math.atan(
        (item.radius * objectScale) / item.distance,
      );
      item.minFov = Math.max(
        MIN_FOV,
        (item.angularRadius * 2 * item.closest) / DEG,
      );
    });
  };

  // Famous galaxies: zoom in to see their arms, dust lanes and star-forming regions
  const famous: {
    id: CosmosObject["key"] & string;
    accent: CosmosAccent;
    yaw: number;
    pitch: number;
    radius: number;
    create: (center: Vector3, density: number, pixelRatio: number) => Galaxy;
  }[] = [
    {
      id: "andromeda",
      accent: "blue",
      yaw: 5.35,
      pitch: 0.38,
      radius: 560,
      create: createAndromeda,
    },
    {
      id: "triangulum",
      accent: "purple",
      yaw: 2.6,
      pitch: 0.16,
      radius: 300,
      create: createTriangulum,
    },
    {
      id: "whirlpool",
      accent: "blue",
      yaw: 4.05,
      pitch: -0.4,
      radius: 340,
      create: createWhirlpool,
    },
    {
      id: "sombrero",
      accent: "purple",
      yaw: 0.3,
      pitch: -0.32,
      radius: 260,
      create: createSombrero,
    },
    {
      id: "pinwheel",
      accent: "blue",
      yaw: 1.6,
      pitch: 0.78,
      radius: 420,
      create: createPinwheel,
    },
    {
      id: "centaurusA",
      accent: "purple",
      yaw: 5.95,
      pitch: -0.78,
      radius: 300,
      create: createCentaurusA,
    },
  ];
  const galaxyNodes: Vector3[] = [];
  famous.forEach(({ id, accent, yaw, pitch, radius, create }) => {
    const center = skyPoint(yaw, pitch, SKY_RADIUS * 0.92);
    galaxyNodes.push(center);
    addFocusable({ id, kind: "galaxy", key: id, accent }, center, radius, 0.25);
    buildQueue.push(() => addGalaxy(create(center, density, pixelRatio)));
  });

  // Directions already taken by a big object (no distant galaxy is drawn over them)
  const occupied: Vector3[] = famous.map(({ yaw, pitch }) =>
    skyPoint(yaw, pitch, 1),
  );

  // Star clusters: dense old globulars and loose young open clusters (+ the Pleiades)
  for (let i = 0; i < 18; i += 1) {
    const center = skyPoint(
      random(0, Math.PI * 2),
      random(-0.9, 0.9),
      SKY_RADIUS * 0.7,
    );
    buildQueue.push(() =>
      sky.add(
        createStarCluster(
          center,
          random(40, 75),
          Math.round(random(500, 900) * density),
          pixelRatio,
        ),
      ),
    );
  }
  for (let i = 0; i < 15; i += 1) {
    const center = skyPoint(
      random(0, Math.PI * 2),
      gaussian() * 0.25,
      SKY_RADIUS * 0.75,
    );
    buildQueue.push(() =>
      sky.add(
        createOpenCluster(
          center,
          random(50, 110),
          Math.round(random(50, 110)),
          pixelRatio,
        ),
      ),
    );
  }

  /* ---------------------------------------- dark matter + dark energy */

  let cosmicWeb: Points | null = null;
  buildQueue.push(() => {
    cosmicWeb = createCosmicWeb(galaxyNodes, pixelRatio, density);
    sky.add(cosmicWeb);
  });

  // Each new object waits off-stage until its shaders are compiled (in parallel where the
  // driver allows): drawing it before would compile them synchronously in the frame,
  // a long freeze on phones and software GPUs
  const stage = new Group();
  let buildTimer = 0;
  const scheduleBuild = (): void => {
    buildTimer =
      typeof window.requestIdleCallback === "function"
        ? // Real idle time only (not forced in the middle of a scroll on a phone)
          window.requestIdleCallback(buildNext, { timeout: 2500 })
        : window.setTimeout(buildNext, 16);
  };
  const cancelBuild = (): void => {
    if (typeof window.cancelIdleCallback === "function")
      window.cancelIdleCallback(buildTimer);
    window.clearTimeout(buildTimer);
  };
  const buildNext = (): void => {
    const job = buildQueue.shift();
    if (!job) {
      if (!animate) renderStill(); // reduced motion: one last still frame, complete
      return;
    }
    const before = new Set([...sky.children, ...scene.children]);
    let fresh: { parent: Object3D; child: Object3D }[] = [];
    Promise.resolve(job())
      .then(() => {
        fresh = [sky, scene].flatMap((parent) =>
          parent.children
            .filter((child) => !before.has(child))
            .map((child) => ({ parent, child })),
        );
        fresh.forEach(({ child }) => stage.add(child));
        return renderer.compileAsync(stage, camera, scene);
      })
      .catch(() => undefined)
      .then(() => {
        fresh.forEach(({ parent, child }) => parent.add(child));
        if (!disposed) scheduleBuild();
        else
          // Closed while compiling: the scene was already freed without these
          fresh.forEach(({ child }) =>
            child.traverse((object) => {
              if (object instanceof Points || object instanceof Mesh) {
                object.geometry.dispose();
                (object.material as { dispose: () => void }).dispose();
              }
            }),
          );
      });
  };

  /* ------------------------------------------------------- black holes */

  const steps = profile.blackHoleSteps;
  const blackHoles = (
    [
      // Sizes and tilts differ, as the real ones do: M87's huge disk and jet, the quasar
      // TON 618, our own Sgr A*, and the small stellar Cygnus X-1 nearly edge-on
      {
        id: "sgrA",
        yaw: 0.95,
        pitch: 0.12,
        size: 640,
        incline: 0.3,
        accent: "purple",
        gravity: 1,
      },
      {
        id: "m87",
        yaw: 3.1,
        pitch: 0.3,
        size: 1000,
        incline: 0.16,
        accent: "blue",
        gravity: 1,
      },
      {
        id: "ton618",
        yaw: 2.1,
        pitch: -0.95,
        size: 820,
        incline: 0.24,
        accent: "blue",
        gravity: 1,
      },
      {
        id: "cygX1",
        yaw: 4.7,
        pitch: 0.55,
        size: 380,
        incline: 0.2,
        accent: "purple",
        gravity: 0.8,
      },
    ] as const
  ).map(({ id, yaw, pitch, size, incline, accent, gravity }) => {
    const position = skyPoint(yaw, pitch, SKY_RADIUS * 0.9);
    addFocusable(
      { id, kind: "blackHole", key: id, accent },
      position,
      size * 0.42,
      0.5,
      gravity,
    );
    return createBlackHole(
      position,
      size,
      incline,
      steps,
      BLACK_HOLE_PROFILES[id],
    );
  });
  // The raytraced black holes have by far the largest shader (seconds to compile on some
  // GPUs): they compile on their own and join the sky when ready, so the rest of the
  // universe never waits for them
  const blackHoleStage = new Group();
  blackHoles.forEach(({ mesh }) => {
    mesh.scale.setScalar(objectScale);
    scalables.push(mesh);
    blackHoleStage.add(mesh);
  });
  scene.add(sky);

  /* ------------------------------------------- the Milky Way (from inside) */

  // Our galaxy seen from outside, towards the galactic centre: zoom in to see it turning
  const milkyWayCenter = GALACTIC_CENTRE.clone().multiplyScalar(
    SKY_RADIUS * 0.95,
  );
  const milkyWayRadius = 620;
  addFocusable(
    { id: "milkyWay", kind: "galaxy", key: "milkyWay", accent: "cosmic" },
    milkyWayCenter,
    milkyWayRadius,
    0.3,
  );
  buildQueue.push(() =>
    addGalaxy(
      createMilkyWayGalaxy(milkyWayCenter, milkyWayRadius, density, pixelRatio),
    ),
  );

  occupied.push(
    milkyWayCenter.clone().normalize(),
    ...blackHoles.map(({ mesh }) => mesh.position.clone().normalize()),
  );

  /* ------------------------------------------------ distant galaxies */

  // Like the real sky: galaxies gather along a few large-scale structures (clusters and
  // filaments of the cosmic web, like Virgo or Coma), in small groups of 2-4 (the Leo
  // Triplet, Stephan's Quintet), with others scattered in between - never a regular grid.
  // Many small, faint ones far away and a few bigger, closer ones, never overlapping;
  // the farthest are dimmer and slightly redder (their light is redshifted)
  const galaxyCount = profile.distantGalaxies;
  const fewGalaxies = galaxyCount < 30;
  const fieldSpacing = (fewGalaxies ? 8 : 5.5) * DEG;
  const groupSpacing = 0.6 * DEG;
  const counts = Object.fromEntries(
    GALAXY_MIX.map(([archetype]) => [archetype, 0]),
  ) as Record<GalaxyArchetype, number>;
  const names = Object.fromEntries(
    Object.entries(GALAXY_NAMES).map(([key, list]) => [key, [...list]]),
  ) as Record<GalaxyArchetype, string[]>;
  let lastArchetype: GalaxyArchetype | null = null;

  /** Weighted pick of the next archetype: never twice in a row, rare ones capped */
  const pickArchetype = (): GalaxyArchetype => {
    const options = GALAXY_MIX.filter(
      ([archetype, , max]) =>
        archetype !== lastArchetype && counts[archetype] < max,
    );
    let roll = Math.random() * options.reduce((sum, [, w]) => sum + w, 0);
    for (const [archetype, weight] of options) {
      roll -= weight;
      if (roll <= 0) return archetype;
    }
    return "barred";
  };

  const angleBetween = (a: Vector3, b: Vector3): number =>
    Math.acos(clamp(a.dot(b), -1, 1));
  const placed: { direction: Vector3; reach: number }[] = [];
  const isFree = (direction: Vector3, reach: number, spacing: number) =>
    occupied.every(
      (other) => angleBetween(other, direction) > 9 * DEG + reach,
    ) &&
    placed.every(
      (other) =>
        angleBetween(other.direction, direction) >
        other.reach + reach + spacing,
    );
  /** Uniform over the sphere (sin of the pitch uniform), away from the zenith / nadir */
  const randomDirection = (): Vector3 =>
    skyPoint(random(0, Math.PI * 2), Math.asin(random(-0.94, 0.94)), 1);
  /** A direction `angle` away from `center`, towards a random side */
  const around = (center: Vector3, angle: number): Vector3 => {
    const side = new Vector3(0, 1, 0).cross(center).normalize();
    const top = center.clone().cross(side).normalize();
    const turn = random(0, Math.PI * 2);
    return center
      .clone()
      .multiplyScalar(Math.cos(angle))
      .addScaledVector(side, Math.cos(turn) * Math.sin(angle))
      .addScaledVector(top, Math.sin(turn) * Math.sin(angle))
      .normalize();
  };

  let galaxyIndex = 0;
  const addDistantGalaxy = (
    direction: Vector3,
    size: number,
    distanceFactor: number,
    spacing: number,
  ): boolean => {
    if (galaxyIndex >= galaxyCount) return false;
    const archetype = pickArchetype();
    const radius =
      ARCHETYPE_SCALE[archetype] * (70 + size * (fewGalaxies ? 190 : 230));
    const distance = SKY_RADIUS * distanceFactor;
    const reach = Math.atan((radius * ARCHETYPE_REACH[archetype]) / distance);
    if (!isFree(direction, reach, spacing)) return false;
    placed.push({ direction, reach });
    counts[archetype] += 1;
    lastArchetype = archetype;

    const center = direction.clone().multiplyScalar(distance);
    galaxyNodes.push(center);
    // Farther and smaller: dimmer and redder; every galaxy has its own luminosity
    const redshift = (1 - size) * random(0.3, 1);
    const luminosity = random(0.7, 1.15) * (0.82 + size * 0.3);
    // Enough stars to stay rich when zoomed right in
    const stars = Math.round(
      radius * random(20, 25) * density * ARCHETYPE_REACH[archetype],
    );
    const pool = names[archetype];
    const name = pool.length
      ? pool.splice(Math.floor(Math.random() * pool.length), 1)[0]
      : `PGC ${Math.floor(random(10000, 99999))}`;
    addFocusable(
      {
        id: `galaxy-${galaxyIndex}`,
        kind: "galaxy",
        name,
        shape: ARCHETYPE_SHAPE[archetype],
        accent: ACCENTS[galaxyIndex % ACCENTS.length],
      },
      center,
      radius * ARCHETYPE_REACH[archetype] * 0.85,
      0.3,
    );
    buildQueue.push(() => {
      const galaxy = createDistantGalaxy(
        archetype,
        center,
        radius,
        stars,
        pixelRatio,
      );
      tintGalaxy(galaxy, luminosity, redshift);
      addGalaxy(galaxy);
    });
    galaxyIndex += 1;
    return true;
  };

  // The large-scale structures: a few directions where galaxies crowd together
  const structures = Array.from({ length: fewGalaxies ? 3 : 5 }, () =>
    randomDirection(),
  );
  for (let tries = 0; galaxyIndex < galaxyCount && tries < 4000; tries += 1) {
    if (Math.random() < 0.35) {
      // Inside a structure: concentrated towards its centre, mostly small and far
      const structure =
        structures[Math.floor(Math.random() * structures.length)];
      const size = Math.pow(Math.random(), 2.6) * 0.6;
      addDistantGalaxy(
        around(structure, Math.abs(gaussian()) * 6 * DEG),
        size,
        random(0.9, 0.99) - size * 0.08,
        groupSpacing * 2,
      );
      continue;
    }
    if (Math.random() < 0.25 && galaxyCount - galaxyIndex >= 2) {
      // A small group: galaxies of similar distance, a few degrees apart
      const groupCenter = randomDirection();
      const members = Math.floor(random(2, 5));
      const distance = random(0.86, 0.98);
      for (let m = 0, attempt = 0; m < members && attempt < 40; attempt += 1) {
        const direction =
          m === 0 ? groupCenter : around(groupCenter, random(2.5, 7) * DEG);
        const size = Math.pow(Math.random(), 1.6) * 0.45;
        if (addDistantGalaxy(direction, size, distance, groupSpacing)) m += 1;
        else if (m === 0) break; // the group's spot is taken
      }
      continue;
    }
    const size = Math.pow(Math.random(), 2.2);
    addDistantGalaxy(
      randomDirection(),
      size,
      0.98 - size * 0.16 + random(-0.03, 0.03),
      fieldSpacing,
    );
  }

  // Baked on the GPU in its own task, right after the first frames
  let milkyWay: MilkyWay | null = null;
  let nebulae: Nebulae | null = null;
  buildQueue.unshift(
    async () => {
      const created = await createMilkyWay(
        renderer,
        profile.skyTexture,
        lowPower,
      );
      if (disposed) return created.dispose();
      milkyWay = created;
      scene.add(created.mesh);
    },
    async () => {
      const created = await createNebulae(renderer, profile.nebulaTexture);
      if (disposed) return created.dispose();
      nebulae = created;
      scene.add(created.mesh);
    },
  );

  /* ------------------------------------- gravitational waves (the "wow") */

  const gravitationalWave = new GravitationalWave(renderer);

  /* ------------------------------- shooting stars & meteor showers */

  // Trails are rewritten point by point on the CPU every frame: their length and number
  // come from the quality profile (the main cost on weak phones)
  const TRAIL = profile.meteorTrail;
  const MAX_METEORS = profile.maxMeteors;
  const TUNNEL_TRAIL = profile.tunnelTrail;
  const trails = new DynamicPoints(MAX_METEORS * TRAIL, pixelRatio);
  camera.add(trails.points);

  /* -------------------------------------------- scroll warp (subtle) */

  // Hyperspace-like streaks (Star Wars), kept faint so the content stays readable
  const tunnelCount = profile.tunnelStars;
  const tunnel: TunnelStar[] = Array.from({ length: tunnelCount }, () => ({
    angle: random(0, Math.PI * 2),
    // More stars towards the edges of the view, few in the middle (behind the content)
    radius: 90 + Math.pow(Math.random(), 0.6) * 820,
    z: random(-TUNNEL_DEPTH, -60),
    brightness: random(0.45, 1.15),
    tint: randomTint(),
  }));
  const tunnelStars = new DynamicPoints(tunnelCount * TUNNEL_TRAIL, pixelRatio);
  camera.add(tunnelStars.points);

  /* ------------------------------------------------------- events */

  const meteors: Meteor[] = [];

  /** Half width / height of the view at depth z (camera space) */
  const viewHalf = (z: number): [number, number] => {
    const halfHeight = Math.tan((camera.fov * DEG) / 2) * Math.abs(z);
    return [halfHeight * camera.aspect, halfHeight];
  };

  const addMeteor = (
    x: number,
    y: number,
    z: number,
    angle: number,
    speed: number,
  ): void => {
    if (meteors.length >= MAX_METEORS) return;
    const tint = METEOR_TINTS[Math.floor(Math.random() * METEOR_TINTS.length)];
    const glow = random(0.55, 1);
    meteors.push({
      x,
      y,
      z,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      // Like real meteors: most are faint and quick, a few long and bright
      length: random(70, 150) * (Math.random() < 0.15 ? 1.8 : 1),
      size: random(3.5, 6.5),
      age: 0,
      life: random(0.45, 1),
      tint: [tint[0] * glow, tint[1] * glow, tint[2] * glow],
    });
  };

  const spawnShootingStar = (): void => {
    const z = random(-800, -500);
    const [halfWidth, halfHeight] = viewHalf(z);
    const angle =
      (Math.random() > 0.5 ? random(200, 235) : random(-55, -20)) * DEG;
    addMeteor(
      random(-0.9, 0.9) * halfWidth,
      random(-0.2, 0.95) * halfHeight,
      z,
      angle,
      random(750, 1100),
    );
  };

  /** Meteor shower: many meteors radiating from one point of the sky (the radiant) */
  const showerTimers = new Set<number>();
  const spawnMeteorShower = (): void => {
    const z = -700;
    const [halfWidth, halfHeight] = viewHalf(z);
    const radiantX = random(-0.7, 0.7) * halfWidth;
    const radiantY = random(0.35, 0.9) * halfHeight;
    const count = Math.round(random(...profile.showerSize));
    for (let i = 0; i < count; i += 1) {
      const timer = window.setTimeout(
        () => {
          showerTimers.delete(timer);
          const angle = random(190, 350) * DEG;
          const distance = random(60, 420);
          addMeteor(
            radiantX + Math.cos(angle) * distance,
            radiantY + Math.sin(angle) * distance,
            z + random(-80, 80),
            angle,
            random(700, 1150),
          );
        },
        // Spread over a few seconds, never a burst
        i * random(250, 650),
      );
      showerTimers.add(timer);
    }
  };

  const updateMeteors = (delta: number): void => {
    trails.begin();
    for (let i = meteors.length - 1; i >= 0; i -= 1) {
      const m = meteors[i];
      m.age += delta;
      m.x += m.vx * delta;
      m.y += m.vy * delta;
      if (m.age >= m.life) {
        meteors.splice(i, 1);
        continue;
      }
      const progress = m.age / m.life;
      const fade =
        progress < 0.12 ? progress / 0.12 : 1 - (progress - 0.12) / 0.88;
      const speed = Math.hypot(m.vx, m.vy);
      const dx = m.vx / speed;
      const dy = m.vy / speed;
      const length = m.length * Math.min(1, progress * 4);
      for (let k = 0; k < TRAIL; k += 1) {
        const t = k / (TRAIL - 1);
        const glow = fade * Math.pow(1 - t, 1.6);
        trails.push(
          m.x - dx * length * t,
          m.y - dy * length * t,
          m.z,
          m.tint[0] * glow,
          m.tint[1] * glow,
          m.tint[2] * glow,
          m.size * (1 - t * 0.75),
        );
      }
    }
    trails.end();
  };

  /** Field of view: zoom on a focused object, or a slight widening while warping */
  /** Default (not zoomed) field of view for the current screen shape */
  const baseFov = (): number =>
    camera.aspect >= 1
      ? BASE_FOV
      : clamp(
          (2 * Math.atan(Math.tan((PORTRAIT_SPAN / 2) * DEG) / camera.aspect)) /
            DEG,
          BASE_FOV,
          PORTRAIT_MAX_FOV,
        );
  let fov = BASE_FOV;
  const updateFov = (warpIntensity: number, delta: number): void => {
    const targetFov = focused
      ? zoomFov
      : landscape
        ? landscapeFov
        : baseFov() + warpIntensity * 5;
    fov +=
      (targetFov - fov) * Math.min(1, delta * (focused || landscape ? 2.2 : 4));
    const pulled = fov * pull;
    if (Math.abs(camera.fov - pulled) > 0.01) {
      camera.fov = pulled;
      camera.updateProjectionMatrix();
    }
  };

  /**
   * Subtle hyperspace: stars stream past the camera in the scroll direction.
   * The tunnel eases in fast and lingers as it fades (no popping when the scroll stops),
   * and the light is Doppler-shifted like at relativistic speed: blue ahead when flying
   * forward, red when backing away
   */
  let warpLevel = 0;
  let warpDirection = 1;
  const BLUE_SHIFT = [0.62, 0.78, 1] as const;
  const RED_SHIFT = [1, 0.62, 0.48] as const;
  const updateWarp = (warp: number, delta: number): void => {
    const target = Math.min(1, Math.abs(warp));
    warpLevel +=
      (target - warpLevel) *
      Math.min(1, delta * (target > warpLevel ? 7 : 2.4));
    if (Math.abs(warp) > 0.05) warpDirection = Math.sign(warp);
    const intensity = warpLevel;
    tunnelStars.points.visible = intensity > 0.02;
    if (!tunnelStars.points.visible) return;

    const speed =
      warpDirection * Math.max(Math.abs(warp), intensity * 0.6) * 2400;
    // Streaks stretch with the speed (hyperspace), brightness stays gentle
    const streak = 14 + Math.pow(intensity, 1.2) * 280;
    const shift = warpDirection > 0 ? BLUE_SHIFT : RED_SHIFT;
    const doppler = Math.min(1, intensity * 1.1) * 0.7;
    tunnelStars.begin();
    tunnel.forEach((star) => {
      star.z += speed * delta;
      star.angle += warpDirection * intensity * delta * 0.1; // gentle swirl
      if (star.z > -40) star.z -= TUNNEL_DEPTH;
      if (star.z < -TUNNEL_DEPTH) star.z += TUNNEL_DEPTH;
      const x = Math.cos(star.angle) * star.radius;
      const y = Math.sin(star.angle) * star.radius;
      // Fades in from the far distance (no popping), full brightness when close
      const depthFade = clamp((TUNNEL_DEPTH - Math.abs(star.z)) / 500, 0, 1);
      const glow =
        Math.pow(intensity, 1.2) * 0.85 * star.brightness * depthFade;
      // A bright, shifted head and a tail that tapers back to the star's own colour
      for (let k = 0; k < TUNNEL_TRAIL; k += 1) {
        const t = k / (TUNNEL_TRAIL - 1);
        const g = glow * (k === 0 ? 1.35 : 1 - t * 0.82);
        const tint = doppler * (1 - t * 0.6);
        tunnelStars.push(
          x,
          y,
          star.z - streak * t * warpDirection,
          (star.tint[0] + (shift[0] - star.tint[0]) * tint) * g,
          (star.tint[1] + (shift[1] - star.tint[1]) * tint) * g,
          (star.tint[2] + (shift[2] - star.tint[2]) * tint) * g,
          (4 + star.brightness * 2.2) * (k === 0 ? 1.25 : 1 - t * 0.55),
        );
      }
    });
    tunnelStars.end();
  };

  /**
   * Near a black hole the camera trembles with its gravity: stronger the closer the zoom
   * and the heavier the black hole, in slow pulses. A few pixels at most (scaled with the
   * field of view), so the view stays comfortable and the explore card readable.
   */
  let jolt = 0;
  let joltTarget = 0;
  let joltStart = 0;
  /** Field of view multiplier while a black hole pulls the camera in (1 = none) */
  let pull = 1;
  let nextJolt = 0;
  const applyShake = (seconds: number, delta: number): void => {
    const closeness = focused
      ? clamp((maxZoomFov() - fov) / (maxZoomFov() - minZoomFov), 0, 1)
      : 0;
    // Gentle from afar, violent right next to the event horizon
    const target =
      focused?.kind === "blackHole"
        ? Math.pow(closeness, 1.6) * focusedGravity
        : 0;
    shake += (target - shake) * Math.min(1, delta * 1.5);
    cosmicSound.setCloseness(closeness);
    cosmicSound.setGravity(shake);
    if (shake < 0.002) {
      camera.rotation.z = 0;
      pull = 1;
      return;
    }
    // Sudden jolts (tidal kicks): a hit that rings out like a spring, more frequent
    // the closer the zoom
    if (seconds > nextJolt && shake > 0.2) {
      joltTarget = 1;
      joltStart = seconds;
      nextJolt = seconds + random(1.6, 4.2) / (0.5 + shake);
    }
    // Swells in over ~0.15 s and dies away: felt as a surge, never a cut
    joltTarget *= Math.exp(-delta * 3.2);
    jolt += (joltTarget - jolt) * Math.min(1, delta * 9);
    const ring = jolt * Math.sin((seconds - joltStart) * 21);
    const amplitude = shake * fov * DEG * SHAKE;
    // Like a camera in turbulence: a heavy, slow sway, a deep rumble and a fine buzz
    // (incommensurate frequencies, so it never repeats)
    const sway = (a: number, b: number) =>
      0.55 * Math.sin(seconds * a) + 0.45 * Math.sin(seconds * b + 1.7);
    const rumble = (a: number, b: number) =>
      0.6 * Math.sin(seconds * a + 0.4) + 0.4 * Math.sin(seconds * b);
    const buzz = (a: number) => Math.sin(seconds * a + 2.1);
    camera.rotation.y +=
      amplitude *
      (0.5 * sway(0.9, 1.53) +
        0.35 * rumble(6.3, 9.7) +
        0.15 * buzz(23.3) +
        JOLT * 0.6 * ring);
    camera.rotation.x +=
      amplitude *
      (0.5 * sway(1.17, 0.71) +
        0.35 * rumble(7.9, 11.3) +
        0.15 * buzz(27.1) +
        JOLT * 0.45 * ring);
    // The colossal pull: a slow spiral twist, and the view drawn in, wave after wave
    camera.rotation.z =
      amplitude * (0.35 * sway(0.63, 1.31) + 0.3 * ring) +
      shake * 0.035 * Math.sin(seconds * 0.37);
    pull = 1 - shake * PULL * (0.55 + 0.45 * Math.sin(seconds * 0.85));
  };

  /* ------------------------------------------ look around (360°) */

  let baseYaw = 0;
  let basePitch = 0;
  let yawVelocity = 0;
  let pitchVelocity = 0;
  let cameraYaw = 0;
  let cameraPitch = 0;
  let pointerX = 0;
  let pointerY = 0;
  let pointerActive = false;
  let pointerOverSpace = false;
  let lastInteraction = -Infinity;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let hasInteracted = false;

  /* ---------------------------------------- zoom into an object (focus) */

  let focused: CosmosObject | null = null;
  let landscape = false;
  let landscapeFov = BASE_FOV;
  const isCompact = (): boolean => window.innerWidth < COMPACT_WIDTH;
  /** Phones held sideways (short and wide): the card sits on the left, the object on the right */
  const isShort = (): boolean =>
    window.innerHeight < SHORT_HEIGHT && window.innerWidth > window.innerHeight;
  const maxZoomFov = (): number =>
    isCompact() ? COMPACT_MAX_FOV : MAX_ZOOM_FOV;
  let focusedGravity = 0;
  let shake = 0;
  let zoomFov = BASE_FOV;
  let minZoomFov = MIN_FOV;
  let hovered: CosmosObject | null = null;
  let downX = 0;
  let downY = 0;
  const pointerRay = new Vector3();

  /** Zoomable object under a screen point (normalised device coordinates) */
  const objectAt = (ndcX: number, ndcY: number): CosmosObject | null => {
    pointerRay.set(ndcX, ndcY, 0.5).unproject(camera).normalize();
    let best: CosmosObject | null = null;
    let bestScore = 1;
    focusables.forEach(({ object, direction, angularRadius }) => {
      const angle = Math.acos(clamp(pointerRay.dot(direction), -1, 1));
      const reach = Math.max(
        angularRadius * 0.85,
        (2.4 * DEG * camera.fov) / baseFov(),
      );
      const score = angle / reach;
      if (score < bestScore) {
        bestScore = score;
        best = object;
      }
    });
    return best;
  };

  const setHovered = (object: CosmosObject | null): void => {
    if (object?.id === hovered?.id) return;
    hovered = object;
    document.documentElement.classList.toggle(
      "cosmos-pointer",
      object !== null,
    );
    window.dispatchEvent(
      new CustomEvent<CosmosObjectDetail>(COSMOS_HOVER_EVENT, {
        detail: { object },
      }),
    );
  };

  /** Camera angles that look straight at a direction (yaw unwrapped to the nearest turn) */
  const aimAt = (direction: Vector3): void => {
    const yaw = -Math.atan2(direction.x, -direction.z);
    const turn = Math.PI * 2;
    baseYaw =
      cameraYaw + ((((yaw - cameraYaw) % turn) + turn * 1.5) % turn) - Math.PI;
    basePitch = Math.asin(clamp(direction.y, -1, 1));
    resetTurnSound(); // the glide to an object is not a turn of the visitor
  };

  const focusOn = (object: CosmosObject): void => {
    const target = focusables.find((item) => item.object.id === object.id);
    if (!target) return;
    const { direction, angularRadius, minFov, gravity } = target;
    focusedGravity = gravity;
    minZoomFov = minFov;
    aimAt(direction);
    yawVelocity = 0;
    pitchVelocity = 0;
    // Fit the object on screen: in width on portrait screens, and above the explore
    // card on phones
    const span = angularRadius * 2.6;
    const fitWidth =
      2 * Math.atan(Math.tan(span / 2) / Math.min(1, camera.aspect));
    const fitBesideCard =
      2 * Math.atan(Math.tan(span / 2) / (0.46 * camera.aspect));
    const fit = isCompact()
      ? Math.max(fitWidth, span / 0.55)
      : isShort()
        ? Math.max(fitBesideCard, span / 0.9)
        : fitWidth;
    zoomFov = clamp(fit / DEG, minFov, maxZoomFov());
    focused = object;
    setHovered(null);
    cosmicSound.setFocus(object.kind);
    cosmicSound.play("focusIn");
    window.dispatchEvent(
      new CustomEvent<CosmosObjectDetail>(COSMOS_FOCUS_EVENT, {
        detail: { object },
      }),
    );
  };

  const exitFocus = (): void => {
    if (!focused) return;
    focused = null;
    lastInteraction = performance.now();
    cosmicSound.setFocus(null);
    if (!disposed) cosmicSound.play("focusOut");
    window.dispatchEvent(
      new CustomEvent<CosmosObjectDetail>(COSMOS_FOCUS_EVENT, {
        detail: { object: null },
      }),
    );
  };

  const zoomLandscape = (factor: number): void => {
    landscapeFov = clamp(
      landscapeFov * factor,
      LANDSCAPE_MIN_FOV,
      Math.max(LANDSCAPE_MAX_FOV, baseFov()),
    );
  };
  /** Zoom in (< 1) or out (> 1): the focused object, or the whole sky in landscape mode */
  const zoomBy = (factor: number): void => {
    if (!focused && !landscape) return;
    if (focused) zoomFov = clamp(zoomFov * factor, minZoomFov, maxZoomFov());
    else zoomLandscape(factor);
    cosmicSound.play(factor < 1 ? "zoomIn" : "zoomOut");
  };
  const handleZoom = (event: Event): void => {
    zoomBy((event as CustomEvent<CosmosZoomDetail>).detail.factor);
  };
  /** Double click on the sky (exploring or in landscape mode): zoom in */
  const handleDoubleClick = (event: MouseEvent): void => {
    if ((focused || landscape) && isEmptySpace(event.target)) zoomBy(0.6);
  };
  const handleLandscape = (event: Event): void => {
    const { active } = (event as CustomEvent<CosmosLandscapeDetail>).detail;
    if (active === landscape) return;
    landscape = active;
    landscapeFov = baseFov();
    lastInteraction = performance.now();
  };
  const setLandscape = (active: boolean): void => {
    window.dispatchEvent(
      new CustomEvent<CosmosLandscapeDetail>(COSMOS_LANDSCAPE_EVENT, {
        detail: { active },
      }),
    );
  };
  const handleWheel = (event: WheelEvent): void => {
    if (!focused && !landscape) return;
    // Exploring: the wheel zooms the object; landscape mode: the whole sky
    event.preventDefault();
    zoomBy(Math.exp(event.deltaY * 0.0012));
  };
  const handleKey = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") return;
    if (focused) exitFocus();
    else if (landscape) setLandscape(false);
  };

  const notifyInteraction = (): void => {
    lastInteraction = performance.now();
    if (hasInteracted) return;
    hasInteracted = true;
    window.dispatchEvent(new Event(COSMOS_INTERACT_EVENT));
  };

  const handlePointerMove = (event: PointerEvent): void => {
    if (event.pointerType !== "mouse") return;
    pointerX = (event.clientX / window.innerWidth) * 2 - 1;
    pointerY = (event.clientY / window.innerHeight) * 2 - 1;
    pointerActive = true;
    pointerOverSpace = isEmptySpace(event.target);
    lastInteraction = performance.now();
    if (dragging) {
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      const speed = (DRAG_SPEED * camera.fov) / baseFov(); // finer when zoomed in
      baseYaw += dx * speed;
      basePitch += dy * speed;
      yawVelocity = dx * speed * 60;
      pitchVelocity = dy * speed * 60;
      lastX = event.clientX;
      lastY = event.clientY;
      notifyInteraction();
    }
  };
  const handlePointerDown = (event: PointerEvent): void => {
    if (
      event.pointerType !== "mouse" ||
      event.button !== 0 ||
      !isEmptySpace(event.target)
    )
      return;
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    downX = event.clientX;
    downY = event.clientY;
    yawVelocity = 0;
    pitchVelocity = 0;
    document.documentElement.classList.add("cosmos-dragging");
  };
  const handlePointerUp = (event: PointerEvent): void => {
    const wasDragging = dragging;
    dragging = false;
    document.documentElement.classList.remove("cosmos-dragging");
    // A click (not a drag) on a black hole or a galaxy zooms into it
    const isClick =
      wasDragging &&
      Math.hypot(event.clientX - downX, event.clientY - downY) <
        CLICK_TOLERANCE;
    if (!isClick || focused) return;
    const object = objectAt(
      (event.clientX / window.innerWidth) * 2 - 1,
      -((event.clientY / window.innerHeight) * 2 - 1),
    );
    if (object) focusOn(object);
  };
  const handleMouseLeave = (): void => {
    pointerActive = false;
  };

  // Touch: horizontal swipes spin the universe (vertical swipes keep scrolling the page)
  let touchActive = false;
  // Pinch (two fingers) zooms while exploring or in landscape mode
  let pinchDistance = 0;
  let lastTap = 0;
  const fingersApart = (touches: TouchList): number =>
    Math.hypot(
      touches[0].clientX - touches[1].clientX,
      touches[0].clientY - touches[1].clientY,
    );
  const handleTouchStart = (event: TouchEvent): void => {
    if (event.touches.length === 2 && (focused || landscape)) {
      pinchDistance = fingersApart(event.touches);
      touchActive = false; // not a swipe, not a tap
      return;
    }
    if (event.touches.length !== 1 || !isEmptySpace(event.target)) return;
    touchActive = true;
    lastX = event.touches[0].clientX;
    lastY = event.touches[0].clientY;
    downX = lastX;
    downY = lastY;
  };
  const handleTouchMove = (event: TouchEvent): void => {
    if (pinchDistance && event.touches.length === 2) {
      const distance = fingersApart(event.touches);
      zoomBy(pinchDistance / distance);
      pinchDistance = distance;
      return;
    }
    if (!touchActive) return;
    const touch = event.touches[0];
    const dx = touch.clientX - lastX;
    const dy = touch.clientY - lastY;
    // Fingers move far more than a mouse for the same intent: a calmer rate, finer when
    // zoomed in
    const speed = (DRAG_SPEED * TOUCH_SPEED * camera.fov) / baseFov();
    if (Math.abs(dx) > Math.abs(dy)) {
      baseYaw += dx * speed;
      yawVelocity = dx * speed * 60;
      notifyInteraction();
    } else if (focused || landscape) {
      // No page to scroll here: vertical swipes look up and down
      basePitch += dy * speed;
      pitchVelocity = dy * speed * 60;
      notifyInteraction();
    }
    lastX = touch.clientX;
    lastY = touch.clientY;
  };

  // Phones / tablets: look around by moving the device (like a VR viewer)
  let gyroYaw = 0;
  let gyroPitch = 0;
  let gyroBase: { alpha: number; beta: number } | null = null;
  const gyroTarget = { yaw: 0, pitch: 0 };
  let lastGyro = { alpha: 0, beta: 0 };
  const handleOrientation = (event: DeviceOrientationEvent): void => {
    if (event.alpha === null || event.beta === null) return;
    if (!gyroBase) {
      gyroBase = { alpha: event.alpha, beta: event.beta };
      lastGyro = { ...gyroBase };
      return;
    }
    const turn = ((event.alpha - gyroBase.alpha + 540) % 360) - 180;
    // Half the device's own rotation, through a low-pass filter: the hand's tremor and the
    // sensor noise no longer shake the sky
    gyroTarget.yaw = turn * DEG * GYRO_SCALE;
    gyroTarget.pitch = clamp(
      (event.beta - gyroBase.beta) * DEG * GYRO_SCALE,
      -0.6,
      0.6,
    );
    const moved =
      Math.abs(((event.alpha - lastGyro.alpha + 540) % 360) - 180) +
      Math.abs(event.beta - lastGyro.beta);
    if (moved > 1.5) {
      lastGyro = { alpha: event.alpha, beta: event.beta };
      notifyInteraction();
    }
  };
  // iOS asks for permission (only allowed from a user gesture: the first tap on the sky)
  type OrientationPermission = { requestPermission?: () => Promise<string> };
  const orientationApi =
    typeof DeviceOrientationEvent === "undefined"
      ? undefined
      : (DeviceOrientationEvent as unknown as OrientationPermission);
  let orientationRequested = false;
  const handleTouchEnd = (event: TouchEvent): void => {
    if (
      touchActive &&
      !orientationRequested &&
      orientationApi?.requestPermission
    ) {
      orientationRequested = true;
      orientationApi.requestPermission().catch(() => undefined);
    }
    const isTap =
      touchActive &&
      Math.hypot(lastX - downX, lastY - downY) < CLICK_TOLERANCE * 2;
    // Double tap (exploring or in landscape mode) zooms in
    const now = performance.now();
    if (isTap && (focused || landscape) && now - lastTap < 320) {
      zoomBy(0.6);
      lastTap = 0;
    } else if (isTap) {
      lastTap = now;
      // A tap on a black hole or a galaxy zooms into it
      if (!focused) {
        const object = objectAt(
          (downX / window.innerWidth) * 2 - 1,
          -((downY / window.innerHeight) * 2 - 1),
        );
        if (object) focusOn(object);
      }
    }
    if (pinchDistance && event.touches.length < 2) pinchDistance = 0;
    touchActive = false;
  };

  /* ---------------------------------------------------------- loop */

  let travel = window.scrollY * SCROLL_TRAVEL;
  let idleTravel = 0;
  const cameraPosition = new Vector3();
  const forward = new Vector3();
  let frameId = 0;
  let lastTime = 0;
  const minFrameMs = profile.maxFps ? 1000 / profile.maxFps : 0;
  /** Next event times (ms, relative to the scene clock) */
  const next = {
    shootingStar: 600,
    shower: 12000,
    wave: FIRST_WAVE_MS,
  };
  const projected = new Vector3();

  /** A gravitational wave starts from a visible black hole (or somewhere on the sky) */
  const launchWave = (): void => {
    const visible = blackHoles
      .map(({ mesh }) => projected.copy(mesh.position).project(camera).clone())
      .find((p) => p.z < 1 && Math.abs(p.x) < 0.9 && Math.abs(p.y) < 0.9);
    const center = visible
      ? new Vector2((visible.x + 1) / 2, (visible.y + 1) / 2)
      : new Vector2(
          Math.random() < 0.5 ? random(0.08, 0.25) : random(0.75, 0.92),
          random(0.25, 0.8),
        );
    gravitationalWave.trigger(center);
    cosmicSound.play("wave");
  };

  const resize = (): void => {
    applyObjectScale();
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };

  /** How far the pointer is inside an edge zone (0 = not in it, 1 = at the very edge) */
  const edgeStrength = (value: number, zone: number): number =>
    Math.abs(value) > zone
      ? Math.sign(value) * ((Math.abs(value) - zone) / (1 - zone))
      : 0;

  /**
   * The air of the camera turning follows the visitor's own rotation (drag, swipe, its
   * inertia, the screen edges) - never the slow automatic drift or the glide to an object
   */
  let turnFromYaw = 0;
  let turnFromPitch = 0;
  let turnLevel = 0;
  const updateTurnSound = (delta: number): void => {
    const yaw = baseYaw - turnFromYaw;
    const moved = Math.abs(yaw) + Math.abs(basePitch - turnFromPitch);
    const speed = delta > 0 ? moved / delta : 0;
    turnLevel += (clamp(speed / 3, 0, 1) - turnLevel) * Math.min(1, delta * 8);
    cosmicSound.setTurn(turnLevel * (yaw < 0 ? -1 : 1));
  };
  const resetTurnSound = (): void => {
    turnFromYaw = baseYaw;
    turnFromPitch = basePitch;
  };

  const render = (time: number, delta: number): void => {
    // Rotation since the last frame that came from the visitor (pointer / touch handlers)
    const userYaw = baseYaw - turnFromYaw;
    const userPitch = basePitch - turnFromPitch;
    const isIdle =
      !focused &&
      performance.now() - lastInteraction > IDLE_AFTER_MS &&
      !dragging;

    // --- Rotation: auto when idle, edge turning, drag inertia, then mouse/gyro look on top
    if (isIdle && !still) {
      baseYaw += AUTO_YAW * delta;
      // Gently drifts back towards the horizon, slowly nodding up and down
      const drift = 0.18 * Math.sin(time / 9000);
      basePitch += (drift - basePitch) * Math.min(1, delta * 0.4);
    }
    // From here on, inertia and the screen edges count as the visitor's rotation too
    turnFromYaw = baseYaw - userYaw;
    turnFromPitch = basePitch - userPitch;
    if (!dragging) {
      baseYaw += yawVelocity * delta;
      basePitch += pitchVelocity * delta;
      yawVelocity *= Math.pow(0.05, delta);
      pitchVelocity *= Math.pow(0.05, delta);
    }
    // Edge turning pauses over a black hole / galaxy, so it stays under the cursor
    if (
      pointerActive &&
      !dragging &&
      pointerOverSpace &&
      !focused &&
      !hovered
    ) {
      const edgeX = edgeStrength(pointerX, EDGE_X);
      const edgeY = edgeStrength(pointerY, EDGE_Y);
      baseYaw -= edgeX * EDGE_SPEED * delta;
      basePitch -= edgeY * EDGE_SPEED * 0.75 * delta;
      if (edgeX || edgeY) notifyInteraction();
    }
    // Device tilt eases towards the sensor reading (smooth, never jittery)
    const gyroEase = 1 - Math.exp(-delta * 3);
    gyroYaw += (gyroTarget.yaw - gyroYaw) * gyroEase;
    gyroPitch += (gyroTarget.pitch - gyroPitch) * gyroEase;
    // While zoomed in, the view stays on the object (no mouse look / device tilt)
    const free = focused ? 0 : 1;
    const lookYaw = pointerActive ? -pointerX * LOOK_YAW * free : 0;
    const lookPitch = pointerActive ? -pointerY * LOOK_PITCH * free : 0;
    basePitch = clamp(basePitch, -MAX_PITCH, MAX_PITCH);

    // Phones sideways: look slightly left of the object, so it sits right of the card
    const shift =
      focused && isShort()
        ? Math.atan(SHORT_SHIFT * Math.tan((fov * DEG) / 2) * camera.aspect)
        : 0;
    if (animate) updateTurnSound(delta);
    resetTurnSound();
    const targetYaw = baseYaw + lookYaw + gyroYaw * free + shift;
    // Phones: look slightly below the focused object, so it sits above the explore card
    const lift = focused && isCompact() ? fov * DEG * 0.5 * COMPACT_LIFT : 0;
    const targetPitch = clamp(
      basePitch + lookPitch + gyroPitch * free - lift,
      -MAX_PITCH,
      MAX_PITCH,
    );
    // Cinematic glide towards a focused object, snappier otherwise
    const ease =
      delta > 0
        ? 1 -
          Math.exp(
            -delta * (focused ? 2.4 : lowPower ? TOUCH_SMOOTHING : SMOOTHING),
          )
        : 1;
    cameraYaw += (targetYaw - cameraYaw) * ease;
    cameraPitch += (targetPitch - cameraPitch) * ease;
    camera.rotation.y = cameraYaw;
    camera.rotation.x = cameraPitch;
    applyShake(time / 1000, delta);

    // --- Scroll: fly forward (or back) through the stars + warp streaks
    if (!still) idleTravel += IDLE_DRIFT * delta;
    const targetTravel = window.scrollY * SCROLL_TRAVEL + idleTravel;
    const step = (targetTravel - travel) * Math.min(1, delta * 4);
    travel += step;
    camera.getWorldDirection(forward);
    cameraPosition.addScaledVector(forward, step);
    const warp =
      delta > 0 && !focused
        ? clamp((step / delta - IDLE_DRIFT) / 1100, -1, 1)
        : 0;
    updateFov(Math.min(1, Math.abs(warp)), delta);
    if (animate) cosmicSound.setWarp(Math.min(1, Math.abs(warp)));
    // Zoomed in: the Milky Way band fades, and camera-space effects (meteors)
    // are hidden - they would be magnified by the narrow field of view
    const zoomed = fov < baseFov() - 1;
    // (and disappears while the Milky Way itself is shown from outside)
    milkyWay?.setVisibility(
      focused?.key === "milkyWay"
        ? 0
        : clamp((fov - MIN_FOV) / (baseFov() - MIN_FOV), 0.15, 1),
    );
    // Nebulae are vast and diffuse: they fade away in a close-up
    nebulae?.setVisibility(clamp((fov - 20) / (baseFov() - 20), 0, 1));
    trails.points.visible = !zoomed;

    // Hover: which black hole / galaxy is under the mouse (over empty space only)
    setHovered(
      pointerActive && pointerOverSpace && !dragging && !focused
        ? objectAt(pointerX, -pointerY)
        : null,
    );

    // A still universe keeps the time of its first frame: nothing turns or twinkles
    const seconds = still ? 0 : time / 1000;
    starMaterial.uniforms.uTime.value = seconds;
    twinkleMaterial.uniforms.uTime.value = seconds;
    (starMaterial.uniforms.uCamera.value as Vector3).copy(cameraPosition);
    blackHoles.forEach(({ material }) => {
      material.uniforms.uTime.value = seconds;
    });
    galaxyMaterials.forEach((material) => {
      material.uniforms.uTime.value = seconds;
    });

    // --- Dark energy: the cosmic web slowly expands and settles back (smooth 60s cycle)
    cosmicWeb?.scale.setScalar(
      1 + 0.03 * (1 - Math.cos((seconds * Math.PI * 2) / 60)),
    );

    // Galaxies & clusters slowly spin
    if (!still)
      sky.children.forEach((child, index) => {
        if (child instanceof Points && child !== cosmicWeb)
          child.rotateZ(delta * (0.01 + (index % 5) * 0.004));
      });

    // Sky events: full, reduced (rarer: less work for weak CPUs) or off
    if (animate && profile.effects !== "off") {
      const rarity = profile.effects === "reduced" ? 3 : 1;
      if (time >= next.shootingStar) {
        spawnShootingStar();
        next.shootingStar = time + random(1.6, 4.5) * 1000 * rarity;
      }
      if (time >= next.shower) {
        spawnMeteorShower();
        next.shower = time + random(22, 40) * 1000 * rarity;
      }
      if (time >= next.wave) {
        launchWave();
        next.wave = time + random(...WAVE_INTERVAL) * 1000 * rarity;
      }
      updateMeteors(delta);
      updateWarp(warp, delta);
    }

    if (!gravitationalWave.render(scene, camera, delta))
      renderer.render(scene, camera);
  };

  /**
   * Adaptive quality: if frames stay slow (weak GPU), lower the resolution step by step
   * so scrolling and the page itself always stay smooth
   */
  let currentRatio = pixelRatio;
  let slowTime = 0;
  let struggled = false;
  const minRatio = Math.min(0.75, pixelRatio);
  // Capped frame rates leave room before counting a frame as slow
  const slowFrame = profile.maxFps ? 1 / (profile.maxFps * 0.7) : 1 / 40;
  const adaptQuality = (delta: number): void => {
    slowTime =
      delta > slowFrame ? slowTime + delta : Math.max(0, slowTime - delta);
    if (slowTime < 2) return;
    slowTime = 0;
    if (currentRatio <= minRatio) {
      // Already at the lowest resolution and still too slow: the CPU / GPU cannot keep up
      // with this many particles - ask for a lighter preset (once)
      if (!struggled) {
        struggled = true;
        onStruggle?.();
      }
      return;
    }
    currentRatio = Math.max(minRatio, currentRatio - 0.25);
    renderer.setPixelRatio(currentRatio);
    resize();
  };

  /** Scene clock: only advances while the page is visible (no burst of events on return) */
  let clock = 0;
  const loop = (now: number): void => {
    frameId = requestAnimationFrame(loop);
    if (lastTime && now - lastTime < minFrameMs) return;
    const delta = lastTime ? Math.min((now - lastTime) / 1000, 0.1) : 0;
    lastTime = now;
    clock += delta * 1000;
    render(clock, delta);
    if (delta) adaptQuality(delta);
  };

  const start = (): void => {
    if (!animate || frameId) return;
    lastTime = 0;
    frameId = requestAnimationFrame(loop);
  };
  const stop = (): void => {
    cancelAnimationFrame(frameId);
    frameId = 0;
  };
  const handleVisibility = (): void => {
    if (document.hidden) stop();
    else start();
  };
  const renderStill = (): void => render(clock, 0);
  const handleResize = (): void => {
    resize();
    if (!animate) renderStill();
  };

  // Compile every shader in the background (parallel compile where the GPU driver allows),
  // then start: no main-thread freeze while the universe appears
  let disposed = false;
  tunnelStars.points.visible = true;
  resize();
  renderer
    .compileAsync(blackHoleStage, camera, scene)
    .catch(() => undefined)
    .then(() => {
      if (disposed) return;
      blackHoles.forEach(({ mesh }) => sky.add(mesh));
      if (!animate) renderStill();
    });
  renderer
    .compileAsync(scene, camera)
    .catch(() => undefined)
    .then(() => {
      if (disposed) return;
      tunnelStars.points.visible = false;
      renderStill();
      start();
      buildNext();
    });

  const passive = { passive: true } as const;
  window.addEventListener("resize", handleResize, passive);
  if (animate) {
    window.addEventListener("pointermove", handlePointerMove, passive);
    window.addEventListener("pointerdown", handlePointerDown, passive);
    window.addEventListener("pointerup", handlePointerUp, passive);
    window.addEventListener("dblclick", handleDoubleClick);
    document.documentElement.addEventListener("mouseleave", handleMouseLeave);
    window.addEventListener("touchstart", handleTouchStart, passive);
    window.addEventListener("touchmove", handleTouchMove, passive);
    window.addEventListener("touchend", handleTouchEnd, passive);
    if (lowPower)
      window.addEventListener("deviceorientation", handleOrientation, passive);
    window.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("keydown", handleKey);
    window.addEventListener(COSMOS_ZOOM_EVENT, handleZoom);
    window.addEventListener(COSMOS_EXIT_EVENT, exitFocus);
    window.addEventListener(COSMOS_LANDSCAPE_EVENT, handleLandscape);
  } else {
    window.addEventListener("scroll", renderStill, passive);
  }
  document.addEventListener("visibilitychange", handleVisibility);

  return () => {
    disposed = true;
    stop();
    cancelBuild();
    showerTimers.forEach((timer) => window.clearTimeout(timer));
    window.removeEventListener("resize", handleResize);
    window.removeEventListener("pointermove", handlePointerMove);
    window.removeEventListener("pointerdown", handlePointerDown);
    window.removeEventListener("pointerup", handlePointerUp);
    window.removeEventListener("dblclick", handleDoubleClick);
    document.documentElement.removeEventListener(
      "mouseleave",
      handleMouseLeave,
    );
    window.removeEventListener("touchstart", handleTouchStart);
    window.removeEventListener("touchmove", handleTouchMove);
    window.removeEventListener("touchend", handleTouchEnd);
    window.removeEventListener("deviceorientation", handleOrientation);
    window.removeEventListener("wheel", handleWheel);
    window.removeEventListener("keydown", handleKey);
    window.removeEventListener(COSMOS_ZOOM_EVENT, handleZoom);
    window.removeEventListener(COSMOS_EXIT_EVENT, exitFocus);
    window.removeEventListener(COSMOS_LANDSCAPE_EVENT, handleLandscape);
    if (landscape) setLandscape(false);
    document.documentElement.classList.remove("cosmos-pointer");
    exitFocus();
    cosmicSound.setWarp(0);
    cosmicSound.setGravity(0);
    cosmicSound.setTurn(0);
    milkyWay?.dispose();
    nebulae?.dispose();
    gravitationalWave.dispose();
    window.removeEventListener("scroll", renderStill);
    document.removeEventListener("visibilitychange", handleVisibility);
    document.documentElement.classList.remove("cosmos-dragging");
    scene.traverse((object) => {
      if (object instanceof Points || object instanceof Mesh) {
        object.geometry.dispose();
        (object.material as { dispose: () => void }).dispose();
      }
    });
    renderer.dispose();
  };
};

// Default export: a dynamic chunk keeps its export names, a default one reveals nothing
export default createCosmosScene;

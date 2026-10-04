import {
  AddEquation,
  Color,
  CustomBlending,
  Group,
  Mesh,
  OneFactor,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
  ZeroFactor,
} from "three";
import { COSMOS_INTERACT_EVENT, isEmptySpace } from "./emptySpace";
import {
  DEG,
  DynamicPoints,
  QUAD_VERTEX,
  SKY_RADIUS,
  clamp,
  gaussian,
  random,
  randomTint,
  skyPoint,
} from "./cosmos/shared";
import { createBlackHole } from "./cosmos/blackHole";
import { COMET_FRAGMENT, COMET_HEAD } from "./cosmos/comet";
import {
  createConstellations,
  createCosmicWeb,
  createGalaxy,
  createOpenCluster,
  createPleiades,
  createStarCluster,
  createStarDust,
  createStarField,
} from "./cosmos/sky";
import {
  createAndromeda,
  createDistantSpiral,
  createMilkyWayGalaxy,
  createSombrero,
  createTriangulum,
  createWhirlpool,
  type Galaxy,
} from "./cosmos/galaxies";
import {
  GALACTIC_CENTRE,
  createMilkyWay,
  type MilkyWay,
} from "./cosmos/milkyWay";
import { GravitationalWave } from "./cosmos/gravitationalWave";
import {
  COSMOS_EXIT_EVENT,
  COSMOS_FOCUS_EVENT,
  COSMOS_HOVER_EVENT,
  COSMOS_ZOOM_EVENT,
  type CosmosAccent,
  type CosmosObject,
  type CosmosObjectDetail,
  type CosmosZoomDetail,
} from "./cosmos/events";

type CosmosOptions = {
  /** false ⇒ one still frame (prefers-reduced-motion) */
  animate: boolean;
  /** Phones/tablets: fewer particles, cheaper shaders */
  lowPower: boolean;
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

/** Zoom into black holes and galaxies */
const BASE_FOV = 60;
const MIN_FOV = 2.5;
const MAX_ZOOM_FOV = 45;
const CLICK_TOLERANCE = 6; // px: a click, not a drag

/** Gravitational waves: first one after a while, then rare */
const FIRST_WAVE_MS = 14000;
const WAVE_INTERVAL: [number, number] = [38, 58]; // seconds between waves

/** Real catalogue names for the distant galaxies (the same in every language) */
const SPIRAL_NAMES = [
  "NGC 1300",
  "NGC 4414",
  "M74",
  "M81",
  "M101",
  "M63",
  "NGC 2841",
  "NGC 7331",
  "M106",
  "NGC 6744",
  "M83",
  "M77",
  "NGC 1232",
  "M61",
];
const ELLIPTICAL_NAMES = ["M49", "M60", "M89", "NGC 4889", "M105"];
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

type Comet = {
  mesh: Mesh;
  material: ShaderMaterial;
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
};

type Focusable = {
  object: CosmosObject;
  /** Unit vector from the viewer to the object */
  direction: Vector3;
  /** Apparent radius (radians) */
  angularRadius: number;
  /** Closest zoom (field of view, degrees): galaxies are particles, black holes are raytraced */
  minFov: number;
};

type TunnelStar = {
  angle: number;
  radius: number;
  z: number;
  brightness: number;
  tint: readonly [number, number, number];
};

const TRAIL = 30; // points per meteor trail
const MAX_METEORS = 60;
const MAX_COMETS = 1;
const COMET_DEPTH = -900;
const TUNNEL_DEPTH = 1600;
const TUNNEL_TRAIL = 10; // points per hyperspace streak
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
 * frequent shooting stars, meteor showers and comets - spread all around the viewer.
 *
 * Look around like in VR: the view follows the mouse and keeps turning near the screen
 * edges (sideways and up / down), drag / swipe spins it, phones follow the device tilt,
 * and it rotates on its own when nobody interacts.
 * Scroll: a subtle hyperspace - stars stream past the camera in the scroll direction.
 * Click a black hole or a galaxy to zoom into it; now and then a gravitational wave
 * (predicted by Einstein in 1916) ripples across the whole sky.
 * @returns cleanup function
 */
export const createCosmosScene = (
  canvas: HTMLCanvasElement,
  { animate, lowPower }: CosmosOptions,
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
    lowPower ? 1.25 : 1.5,
  );
  const density = lowPower ? 0.45 : 1;
  renderer.setPixelRatio(pixelRatio);
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(60, 1, 1, 4500);
  camera.rotation.order = "YXZ";
  scene.add(camera);

  /* --------------------------------------------------- ordinary matter */

  const stars = createStarField(Math.round(14000 * density), pixelRatio);
  scene.add(stars);
  const starMaterial = stars.material as ShaderMaterial;

  const sky = new Group();

  // Heavy point clouds are built progressively (one per task) after the first frame,
  // so creating the universe never blocks the main thread in one long task
  const buildQueue: (() => void)[] = [
    () => sky.add(createStarDust(Math.round(16000 * density), pixelRatio)),
    () => {
      sky.add(createConstellations(pixelRatio));
      sky.add(createPleiades(pixelRatio));
    },
  ];
  const galaxyMaterials: ShaderMaterial[] = [];
  const addGalaxy = (galaxy: Galaxy): void => {
    sky.add(galaxy.group);
    galaxyMaterials.push(...galaxy.materials);
  };
  const focusables: Focusable[] = [];
  const addFocusable = (
    object: CosmosObject,
    position: Vector3,
    radius: number,
    closest: number,
  ): void => {
    const angularRadius = Math.atan(radius / position.length());
    focusables.push({
      object,
      direction: position.clone().normalize(),
      angularRadius,
      minFov: Math.max(MIN_FOV, (angularRadius * 2 * closest) / DEG),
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
  ];
  const galaxyNodes: Vector3[] = [];
  famous.forEach(({ id, accent, yaw, pitch, radius, create }) => {
    const center = skyPoint(yaw, pitch, SKY_RADIUS * 0.92);
    galaxyNodes.push(center);
    addFocusable({ id, kind: "galaxy", key: id, accent }, center, radius, 1.1);
    buildQueue.push(() => addGalaxy(create(center, density, pixelRatio)));
  });

  // Distant galaxies all around the viewer, including overhead and below (full sphere)
  const palettes: [Color, Color][] = [
    [new Color(1, 0.88, 0.72), new Color(0.62, 0.7, 1)],
    [new Color(1, 0.95, 0.9), new Color(0.78, 0.6, 1)],
    [new Color(1, 0.8, 0.55), new Color(1, 0.62, 0.7)],
    [new Color(1, 0.9, 0.8), new Color(0.55, 0.85, 1)],
    [new Color(1, 0.86, 0.66), new Color(1, 0.86, 0.66)],
  ];
  const galaxySpots = [
    ...Array.from({ length: 12 }, (_, i) => ({
      yaw: (i / 12) * Math.PI * 2 + random(0.1, 0.4),
      pitch: random(-0.5, 0.5),
    })),
    ...Array.from({ length: 6 }, (_, i) => ({
      yaw: (i / 6) * Math.PI * 2 + random(0, 0.5),
      pitch: (i % 2 ? -1 : 1) * random(0.75, 1.25),
    })),
  ];
  // Every galaxy can be zoomed into: distant ones carry real catalogue names
  let spirals = 0;
  let ellipticals = 0;
  galaxySpots.forEach(({ yaw, pitch }, i) => {
    const center = skyPoint(yaw, pitch, SKY_RADIUS * random(0.88, 1));
    galaxyNodes.push(center);
    const palette = palettes[i % palettes.length];
    const stars = Math.round(random(2200, 4200) * density);
    const isElliptical = i % 4 === 2;
    const radius = isElliptical ? random(120, 200) : random(130, 230);
    const name = isElliptical
      ? ELLIPTICAL_NAMES[ellipticals++ % ELLIPTICAL_NAMES.length]
      : SPIRAL_NAMES[spirals++ % SPIRAL_NAMES.length];
    addFocusable(
      {
        id: `galaxy-${i}`,
        kind: "galaxy",
        name,
        shape: isElliptical ? "elliptical" : "spiral",
        accent: ACCENTS[i % ACCENTS.length],
      },
      center,
      radius * (isElliptical ? 0.7 : 1),
      1.2,
    );
    buildQueue.push(() =>
      isElliptical
        ? sky.add(
            createGalaxy(
              "elliptical",
              center,
              radius,
              palette[0],
              palette[0],
              stars,
              pixelRatio,
            ),
          )
        : addGalaxy(
            createDistantSpiral(center, stars, palette, pixelRatio, radius),
          ),
    );
  });

  // Star clusters: dense old globulars and loose young open clusters (+ the Pleiades)
  for (let i = 0; i < 12; i += 1) {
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
  for (let i = 0; i < 10; i += 1) {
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

  let buildTimer = 0;
  const buildNext = (): void => {
    const job = buildQueue.shift();
    if (!job) {
      if (!animate) renderStill(); // reduced motion: one last still frame, complete
      return;
    }
    job();
    buildTimer = window.setTimeout(buildNext, 16);
  };

  /* ------------------------------------------------------- black holes */

  const steps = lowPower ? 56 : 80;
  const blackHoles = (
    [
      {
        id: "sgrA",
        yaw: 0.95,
        pitch: 0.12,
        size: 760,
        incline: 0.24,
        accent: "purple",
      },
      {
        id: "m87",
        yaw: 3.1,
        pitch: 0.3,
        size: 920,
        incline: 0.18,
        accent: "blue",
      },
      {
        id: "cygX1",
        yaw: 4.75,
        pitch: -0.12,
        size: 660,
        incline: 0.32,
        accent: "purple",
      },
      {
        id: "ton618",
        yaw: 2.1,
        pitch: -0.95,
        size: 700,
        incline: 0.26,
        accent: "blue",
      },
    ] as const
  ).map(({ id, yaw, pitch, size, incline, accent }) => {
    const position = skyPoint(yaw, pitch, SKY_RADIUS * 0.9);
    addFocusable(
      { id, kind: "blackHole", key: id, accent },
      position,
      size * 0.42,
      0.5,
    );
    return createBlackHole(position, size, incline, steps);
  });
  blackHoles.forEach(({ mesh }) => sky.add(mesh));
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
    1.1,
  );
  buildQueue.push(() =>
    addGalaxy(
      createMilkyWayGalaxy(milkyWayCenter, milkyWayRadius, density, pixelRatio),
    ),
  );

  // Baked on the GPU in its own task, right after the first frames
  let milkyWay: MilkyWay | null = null;
  buildQueue.unshift(() => {
    milkyWay = createMilkyWay(renderer, lowPower);
    scene.add(milkyWay.mesh);
  });

  /* ------------------------------------- gravitational waves (the "wow") */

  const gravitationalWave = new GravitationalWave(renderer);

  /* ------------------------- shooting stars, meteor showers & comets */

  const trails = new DynamicPoints(MAX_METEORS * TRAIL, pixelRatio);
  camera.add(trails.points);

  const comets: Comet[] = Array.from({ length: MAX_COMETS }, () => {
    const geometry = new PlaneGeometry(1, 1);
    geometry.translate(0.5 - COMET_HEAD, 0, 0); // head at the local origin, tail along +x
    const material = new ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uFade: { value: 0 },
        uLength: { value: 600 },
        uWidth: { value: 240 },
        uBend: { value: 1 },
        uSeed: { value: random(0, 50) },
      },
      vertexShader: QUAD_VERTEX,
      fragmentShader: COMET_FRAGMENT,
      transparent: true,
      depthWrite: false,
      // Adds light without touching the canvas alpha (the CSS sky behind stays visible)
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
    });
    const mesh = new Mesh(geometry, material);
    mesh.visible = false;
    mesh.renderOrder = 5;
    mesh.frustumCulled = false;
    camera.add(mesh);
    return {
      mesh,
      material,
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      age: 0,
      life: 1,
    };
  });

  /* -------------------------------------------- scroll warp (subtle) */

  // Hyperspace-like streaks (Star Wars), kept faint so the content stays readable
  const tunnelCount = lowPower ? 480 : 1100;
  const tunnel: TunnelStar[] = Array.from({ length: tunnelCount }, () => ({
    angle: random(0, Math.PI * 2),
    // More stars towards the edges of the view, few in the middle (behind the content)
    radius: 90 + Math.pow(Math.random(), 0.7) * 760,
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
    meteors.push({
      x,
      y,
      z,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      length: random(160, 280),
      size: random(9, 13),
      age: 0,
      life: random(0.7, 1.2),
      tint: METEOR_TINTS[Math.floor(Math.random() * METEOR_TINTS.length)],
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
    const count = Math.round(lowPower ? random(9, 13) : random(16, 26));
    for (let i = 0; i < count; i += 1) {
      const timer = window.setTimeout(
        () => {
          showerTimers.delete(timer);
          const angle = random(190, 350) * DEG;
          const distance = random(30, 420);
          addMeteor(
            radiantX + Math.cos(angle) * distance,
            radiantY + Math.sin(angle) * distance,
            z + random(-80, 80),
            angle,
            random(800, 1250),
          );
        },
        i * random(80, 200),
      );
      showerTimers.add(timer);
    }
  };

  const spawnComet = (): void => {
    const comet = comets.find((c) => !c.active);
    if (!comet) return;
    const [halfWidth, halfHeight] = viewHalf(COMET_DEPTH);
    const fromLeft = Math.random() > 0.5;
    const life = random(11, 15);
    const distance = halfWidth * 2.8;
    const angle = (fromLeft ? random(-12, 6) : random(174, 192)) * DEG;
    const length = random(520, 720);
    comet.active = true;
    comet.age = 0;
    comet.life = life;
    comet.x = (fromLeft ? -1.3 : 1.3) * halfWidth;
    comet.y = random(0.05, 0.65) * halfHeight;
    comet.vx = Math.cos(angle) * (distance / life);
    comet.vy = Math.sin(angle) * (distance / life);
    comet.mesh.scale.set(length, length * 0.42, 1);
    comet.material.uniforms.uLength.value = length;
    comet.material.uniforms.uWidth.value = length * 0.42;
    comet.material.uniforms.uBend.value = Math.random() > 0.5 ? 1 : -1;
    // The tail points away from the direction of travel
    comet.mesh.rotation.z = Math.atan2(-comet.vy, -comet.vx);
    comet.mesh.visible = true;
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

  const updateComets = (delta: number, seconds: number): void => {
    comets.forEach((c) => {
      if (!c.active) return;
      c.age += delta;
      c.x += c.vx * delta;
      c.y += c.vy * delta;
      if (c.age >= c.life) {
        c.active = false;
        c.mesh.visible = false;
        return;
      }
      const progress = c.age / c.life;
      c.mesh.position.set(c.x, c.y, COMET_DEPTH);
      c.material.uniforms.uFade.value = Math.min(
        1,
        progress * 5,
        (1 - progress) * 5,
      );
      c.material.uniforms.uTime.value = seconds;
    });
  };

  /** Field of view: zoom on a focused object, or a slight widening while warping */
  let fov = BASE_FOV;
  const updateFov = (warpIntensity: number, delta: number): void => {
    const targetFov = focused ? zoomFov : BASE_FOV + warpIntensity * 5;
    fov += (targetFov - fov) * Math.min(1, delta * (focused ? 2.2 : 4));
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  };

  /** Subtle hyperspace: stars stream past the camera in the scroll direction */
  const updateWarp = (warp: number, delta: number): void => {
    const intensity = Math.min(1, Math.abs(warp));
    tunnelStars.points.visible = intensity > 0.02;
    if (!tunnelStars.points.visible) return;

    const speed = warp * 2400;
    // Streaks stretch with the speed (hyperspace), brightness stays gentle
    const streak = 14 + Math.pow(intensity, 1.2) * 260;
    const direction = Math.sign(warp || 1);
    tunnelStars.begin();
    tunnel.forEach((star) => {
      star.z += speed * delta;
      star.angle += warp * delta * 0.1; // gentle swirl
      if (star.z > -40) star.z -= TUNNEL_DEPTH;
      if (star.z < -TUNNEL_DEPTH) star.z += TUNNEL_DEPTH;
      const x = Math.cos(star.angle) * star.radius;
      const y = Math.sin(star.angle) * star.radius;
      // Fades in from the far distance (no popping), full brightness when close
      const depthFade = clamp((TUNNEL_DEPTH - Math.abs(star.z)) / 500, 0, 1);
      const glow = Math.pow(intensity, 1.2) * 0.8 * star.brightness * depthFade;
      // Head + a continuous streak behind it
      for (let k = 0; k < TUNNEL_TRAIL; k += 1) {
        const t = k / (TUNNEL_TRAIL - 1);
        const g = glow * (1 - t * 0.8);
        tunnelStars.push(
          x,
          y,
          star.z - streak * t * direction,
          star.tint[0] * g,
          star.tint[1] * g,
          star.tint[2] * g,
          (4 + star.brightness * 2) * (1 - t * 0.5),
        );
      }
    });
    tunnelStars.end();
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
        (2.4 * DEG * camera.fov) / BASE_FOV,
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

  const focusOn = (object: CosmosObject): void => {
    const target = focusables.find((item) => item.object.id === object.id);
    if (!target) return;
    const { direction, angularRadius, minFov } = target;
    minZoomFov = minFov;
    // Camera angles that look straight at it (yaw unwrapped to the nearest turn)
    const yaw = -Math.atan2(direction.x, -direction.z);
    const turn = Math.PI * 2;
    baseYaw =
      cameraYaw + ((((yaw - cameraYaw) % turn) + turn * 1.5) % turn) - Math.PI;
    basePitch = Math.asin(clamp(direction.y, -1, 1));
    yawVelocity = 0;
    pitchVelocity = 0;
    zoomFov = clamp((angularRadius * 2.6) / DEG, minFov, MAX_ZOOM_FOV);
    focused = object;
    setHovered(null);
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
    window.dispatchEvent(
      new CustomEvent<CosmosObjectDetail>(COSMOS_FOCUS_EVENT, {
        detail: { object: null },
      }),
    );
  };

  const handleZoom = (event: Event): void => {
    const { factor } = (event as CustomEvent<CosmosZoomDetail>).detail;
    zoomFov = clamp(zoomFov * factor, minZoomFov, MAX_ZOOM_FOV);
  };
  const handleWheel = (event: WheelEvent): void => {
    if (!focused) return;
    event.preventDefault();
    zoomFov = clamp(
      zoomFov * Math.exp(event.deltaY * 0.0012),
      minZoomFov,
      MAX_ZOOM_FOV,
    );
  };
  const handleKey = (event: KeyboardEvent): void => {
    if (event.key === "Escape") exitFocus();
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
      const speed = (DRAG_SPEED * camera.fov) / BASE_FOV; // finer when zoomed in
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
  const handleTouchStart = (event: TouchEvent): void => {
    if (event.touches.length !== 1 || !isEmptySpace(event.target)) return;
    touchActive = true;
    lastX = event.touches[0].clientX;
    lastY = event.touches[0].clientY;
    downX = lastX;
    downY = lastY;
  };
  const handleTouchMove = (event: TouchEvent): void => {
    if (!touchActive) return;
    const touch = event.touches[0];
    const dx = touch.clientX - lastX;
    if (Math.abs(dx) > Math.abs(touch.clientY - lastY)) {
      baseYaw += dx * DRAG_SPEED * 1.4;
      yawVelocity = dx * DRAG_SPEED * 1.4 * 60;
      notifyInteraction();
    }
    lastX = touch.clientX;
    lastY = touch.clientY;
  };

  // Phones / tablets: look around by moving the device (like a VR viewer)
  let gyroYaw = 0;
  let gyroPitch = 0;
  let gyroBase: { alpha: number; beta: number } | null = null;
  let lastGyro = { alpha: 0, beta: 0 };
  const handleOrientation = (event: DeviceOrientationEvent): void => {
    if (event.alpha === null || event.beta === null) return;
    if (!gyroBase) {
      gyroBase = { alpha: event.alpha, beta: event.beta };
      lastGyro = { ...gyroBase };
      return;
    }
    const turn = ((event.alpha - gyroBase.alpha + 540) % 360) - 180;
    gyroYaw = turn * DEG;
    gyroPitch = clamp((event.beta - gyroBase.beta) * DEG, -1, 1);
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
  const handleTouchEnd = (): void => {
    if (
      touchActive &&
      !orientationRequested &&
      orientationApi?.requestPermission
    ) {
      orientationRequested = true;
      orientationApi.requestPermission().catch(() => undefined);
    }
    // A tap on a black hole or a galaxy zooms into it
    if (
      touchActive &&
      !focused &&
      Math.hypot(lastX - downX, lastY - downY) < CLICK_TOLERANCE * 2
    ) {
      const object = objectAt(
        (downX / window.innerWidth) * 2 - 1,
        -((downY / window.innerHeight) * 2 - 1),
      );
      if (object) focusOn(object);
    }
    touchActive = false;
  };

  /* ---------------------------------------------------------- loop */

  let travel = window.scrollY * SCROLL_TRAVEL;
  let idleTravel = 0;
  const cameraPosition = new Vector3();
  const forward = new Vector3();
  let frameId = 0;
  let lastTime = 0;
  const minFrameMs = lowPower ? 1000 / 40 : 0;
  /** Next event times (ms, relative to the scene clock) */
  const next = {
    shootingStar: 600,
    comet: 9000,
    shower: 3500,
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
  };

  const resize = (): void => {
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

  const render = (time: number, delta: number): void => {
    const isIdle =
      !focused &&
      performance.now() - lastInteraction > IDLE_AFTER_MS &&
      !dragging;

    // --- Rotation: auto when idle, edge turning, drag inertia, then mouse/gyro look on top
    if (isIdle) {
      baseYaw += AUTO_YAW * delta;
      // Gently drifts back towards the horizon, slowly nodding up and down
      const drift = 0.18 * Math.sin(time / 9000);
      basePitch += (drift - basePitch) * Math.min(1, delta * 0.4);
    }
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
    // While zoomed in, the view stays on the object (no mouse look / device tilt)
    const free = focused ? 0 : 1;
    const lookYaw = pointerActive ? -pointerX * LOOK_YAW * free : 0;
    const lookPitch = pointerActive ? -pointerY * LOOK_PITCH * free : 0;
    basePitch = clamp(basePitch, -MAX_PITCH, MAX_PITCH);

    const targetYaw = baseYaw + lookYaw + gyroYaw * free;
    const targetPitch = clamp(
      basePitch + lookPitch + gyroPitch * free,
      -MAX_PITCH,
      MAX_PITCH,
    );
    // Cinematic glide towards a focused object, snappier otherwise
    const ease =
      delta > 0 ? 1 - Math.exp(-delta * (focused ? 2.4 : SMOOTHING)) : 1;
    cameraYaw += (targetYaw - cameraYaw) * ease;
    cameraPitch += (targetPitch - cameraPitch) * ease;
    camera.rotation.y = cameraYaw;
    camera.rotation.x = cameraPitch;

    // --- Scroll: fly forward (or back) through the stars + warp streaks
    idleTravel += IDLE_DRIFT * delta;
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
    // Zoomed in: the Milky Way band fades, and camera-space effects (meteors, comets)
    // are hidden - they would be magnified by the narrow field of view
    const zoomed = fov < BASE_FOV - 1;
    // (and disappears while the Milky Way itself is shown from outside)
    milkyWay?.setVisibility(
      focused?.key === "milkyWay"
        ? 0
        : clamp((fov - MIN_FOV) / (BASE_FOV - MIN_FOV), 0.15, 1),
    );
    trails.points.visible = !zoomed;
    comets.forEach((comet) => {
      comet.mesh.visible = comet.active && !zoomed;
    });

    // Hover: which black hole / galaxy is under the mouse (over empty space only)
    setHovered(
      pointerActive && pointerOverSpace && !dragging && !focused
        ? objectAt(pointerX, -pointerY)
        : null,
    );

    const seconds = time / 1000;
    starMaterial.uniforms.uTime.value = seconds;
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
    sky.children.forEach((child, index) => {
      if (child instanceof Points && child !== cosmicWeb)
        child.rotateZ(delta * (0.01 + (index % 5) * 0.004));
    });

    if (animate) {
      if (time >= next.shootingStar) {
        spawnShootingStar();
        next.shootingStar = time + random(0.35, 1.1) * 1000;
      }
      if (time >= next.comet) {
        spawnComet();
        next.comet = time + random(24, 38) * 1000; // comets are rare
      }
      if (time >= next.shower) {
        spawnMeteorShower();
        next.shower = time + random(6, 10) * 1000;
      }
      if (time >= next.wave) {
        launchWave();
        next.wave = time + random(...WAVE_INTERVAL) * 1000;
      }
      updateMeteors(delta);
      updateComets(delta, seconds);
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
  const slowFrame = lowPower ? 1 / 28 : 1 / 40; // phones are already capped at 40 fps
  const adaptQuality = (delta: number): void => {
    slowTime =
      delta > slowFrame ? slowTime + delta : Math.max(0, slowTime - delta);
    if (slowTime < 2 || currentRatio <= 0.75) return;
    slowTime = 0;
    currentRatio = Math.max(0.75, currentRatio - 0.25);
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
  comets.forEach(({ mesh }) => {
    mesh.visible = true;
  });
  tunnelStars.points.visible = true;
  resize();
  renderer
    .compileAsync(scene, camera)
    .catch(() => undefined)
    .then(() => {
      if (disposed) return;
      comets.forEach(({ mesh }) => {
        mesh.visible = false;
      });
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
  } else {
    window.addEventListener("scroll", renderStill, passive);
  }
  document.addEventListener("visibilitychange", handleVisibility);

  return () => {
    disposed = true;
    stop();
    window.clearTimeout(buildTimer);
    showerTimers.forEach((timer) => window.clearTimeout(timer));
    window.removeEventListener("resize", handleResize);
    window.removeEventListener("pointermove", handlePointerMove);
    window.removeEventListener("pointerdown", handlePointerDown);
    window.removeEventListener("pointerup", handlePointerUp);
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
    document.documentElement.classList.remove("cosmos-pointer");
    exitFocus();
    milkyWay?.dispose();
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

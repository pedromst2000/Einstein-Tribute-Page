/** Ordinary and dark matter of the sky: stars, star dust, galaxies, clusters, cosmic web, constellations */
import { BufferAttribute, BufferGeometry, Color, Points, Vector3 } from "three";
import {
  DEG,
  HALF,
  PointCloud,
  SKY_RADIUS,
  STAR_VERTEX,
  clamp,
  gaussian,
  pointsMaterial,
  random,
  randomTint,
  skyPoint,
} from "./shared";

export const createStarField = (count: number, pixelRatio: number): Points => {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const speeds = new Float32Array(count);

  for (let i = 0; i < count; i += 1) {
    positions.set(
      [random(-HALF, HALF), random(-HALF, HALF), random(-HALF, HALF)],
      i * 3,
    );
    colors.set(randomTint(), i * 3);
    sizes[i] = Math.random() < 0.04 ? random(9, 13) : random(3, 6);
    phases[i] = random(0, Math.PI * 2);
    speeds[i] = random(0.8, 2.6);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  geometry.setAttribute("aSize", new BufferAttribute(sizes, 1));
  geometry.setAttribute("aPhase", new BufferAttribute(phases, 1));
  geometry.setAttribute("aSpeed", new BufferAttribute(speeds, 1));

  const points = new Points(
    geometry,
    pointsMaterial(STAR_VERTEX, {
      uTime: { value: 0 },
      uCamera: { value: new Vector3() },
      uPixelRatio: { value: pixelRatio },
    }),
  );
  points.frustumCulled = false;
  return points;
};

/**
 * Twinkling stars on the far sky: each pulses at its own pace, flares now and then, and
 * the brightest wear the four diffraction spikes of a telescope photograph
 */
const TWINKLE_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSpikes;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    float wave = 0.5 + 0.5 * sin(uTime * aSpeed + aPhase);
    float flare = pow(max(0.0, sin(uTime * aSpeed * 0.29 + aPhase * 2.0)), 30.0);
    vColor = color;
    vAlpha = 0.25 + 0.75 * wave * wave + flare;
    vSpikes = step(9.0, aSize);
    float zoom = pow(projectionMatrix[1][1] / 1.732, 0.6);
    gl_PointSize = max(aSize * uPixelRatio * (1.0 + flare * 0.6) * (380.0 / max(-mvPosition.z, 1.0)) * zoom, 1.0);
  }
`;

const TWINKLE_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSpikes;

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    float core = 1.0 - smoothstep(0.0, 0.12, d);
    float halo = pow(1.0 - smoothstep(0.0, 0.5, d), 3.0) * 0.5;
    // Diffraction spikes: thin cross, fading towards the tips
    float spikes = (exp(-abs(p.x) * 60.0) + exp(-abs(p.y) * 60.0)) * (1.0 - smoothstep(0.1, 0.5, d)) * vSpikes * 0.55;
    gl_FragColor = vec4(vColor, (core + halo + spikes) * vAlpha);
  }
`;

export const createTwinklingStars = (
  count: number,
  pixelRatio: number,
): Points => {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    skyPoint(
      random(0, Math.PI * 2),
      Math.asin(random(-1, 1)),
      SKY_RADIUS * random(0.8, 1.05),
    ).toArray(positions, i * 3);
    colors.set(randomTint(), i * 3);
    sizes[i] = Math.random() < 0.06 ? random(9, 13) : random(3, 6.5);
    phases[i] = random(0, Math.PI * 2);
    speeds[i] = random(0.6, 2.4);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  geometry.setAttribute("aSize", new BufferAttribute(sizes, 1));
  geometry.setAttribute("aPhase", new BufferAttribute(phases, 1));
  geometry.setAttribute("aSpeed", new BufferAttribute(speeds, 1));
  const points = new Points(
    geometry,
    pointsMaterial(
      TWINKLE_VERTEX,
      { uTime: { value: 0 }, uPixelRatio: { value: pixelRatio } },
      TWINKLE_FRAGMENT,
    ),
  );
  points.frustumCulled = false;
  return points;
};

/** Distant star dust: a tilted Milky Way band plus unresolved stars all over the sphere */
export const createStarDust = (count: number, pixelRatio: number): Points => {
  const cloud = new PointCloud();
  for (let i = 0; i < count; i += 1) {
    const yaw = random(0, Math.PI * 2);
    const pitch =
      Math.random() < 0.55 ? gaussian() * 0.11 : Math.asin(random(-1, 1));
    cloud.add(
      skyPoint(yaw, pitch, SKY_RADIUS * 1.1),
      randomTint(),
      random(0.8, 1.9),
    );
  }
  const dust = cloud.build(pixelRatio, 0.6);
  dust.rotation.set(0.45, 0, 0.35); // the galactic plane crosses the sky at an angle
  return dust;
};

export type GalaxyKind = "spiral" | "elliptical" | "edge-on";

/** Galaxy made of points, oriented towards the viewer and tilted */
export const createGalaxy = (
  kind: GalaxyKind,
  center: Vector3,
  radius: number,
  core: Color,
  arms: Color,
  count: number,
  pixelRatio: number,
): Points => {
  const cloud = new PointCloud();
  const branches = Math.floor(random(2, 5));

  for (let i = 0; i < count; i += 1) {
    const point = new Vector3();
    let mix: number;

    if (kind === "elliptical") {
      point.set(
        gaussian() * radius * 0.35,
        gaussian() * radius * 0.22,
        gaussian() * 6,
      );
      mix = Math.min(1, point.length() / (radius * 0.6));
    } else {
      const r = Math.pow(Math.random(), 0.75) * radius;
      const angle =
        ((i % branches) / branches) * Math.PI * 2 + r * (4.5 / radius);
      const spread = 8 + r * 0.16;
      point.set(
        Math.cos(angle) * r + random(-1, 1) * spread,
        Math.sin(angle) * r + random(-1, 1) * spread,
        random(-6, 6),
      );
      mix = Math.min(1, r / (radius * 0.7));
    }

    const color = core.clone().lerp(arms, mix);
    const size = mix < 0.15 ? random(4, 7) : random(1.3, 3.2);
    cloud.add(point, [color.r, color.g, color.b], size);
  }

  const galaxy = cloud.build(pixelRatio, kind === "elliptical" ? 0.55 : 0.7);
  galaxy.position.copy(center);
  galaxy.lookAt(0, 0, 0);
  galaxy.rotateX(kind === "edge-on" ? random(1.35, 1.5) : random(0.2, 1.2));
  galaxy.rotateZ(random(0, Math.PI));
  return galaxy;
};

/** Globular star cluster: a dense ball of old, warm stars */
export const createStarCluster = (
  center: Vector3,
  radius: number,
  count: number,
  pixelRatio: number,
): Points => {
  const cloud = new PointCloud();
  for (let i = 0; i < count; i += 1) {
    // Concentrated core, sparse outskirts (like M13 or Omega Centauri)
    const offset = new Vector3(
      gaussian(),
      gaussian(),
      gaussian(),
    ).multiplyScalar(radius * 0.35 * Math.pow(Math.random(), 0.8));
    const warm = Math.random() < 0.6;
    cloud.add(offset, warm ? [1, 0.9, 0.78] : [0.9, 0.93, 1], random(1.2, 2.8));
  }
  const cluster = cloud.build(pixelRatio, 0.8);
  cluster.position.copy(center);
  return cluster;
};

/**
 * Open cluster: a loose group of young, hot blue-white stars (a few bright ones and
 * many faint), like the Pleiades or the Jewel Box
 */
export const createOpenCluster = (
  center: Vector3,
  radius: number,
  count: number,
  pixelRatio: number,
): Points => {
  const cloud = new PointCloud();
  for (let i = 0; i < count; i += 1) {
    const offset = new Vector3(gaussian(), gaussian(), gaussian() * 0.4)
      .multiplyScalar(radius * 0.4)
      .applyAxisAngle(new Vector3(0, 0, 1), random(0, Math.PI));
    const bright = i < count * 0.08;
    const tint: readonly [number, number, number] =
      Math.random() < 0.8 ? [0.78, 0.86, 1] : [1, 0.94, 0.85];
    cloud.add(offset, tint, bright ? random(6, 10) : random(1.6, 3.2));
  }
  const cluster = cloud.build(pixelRatio, 0.85);
  cluster.position.copy(center);
  cluster.lookAt(0, 0, 0);
  return cluster;
};

/** The Pleiades (M45, "Seven Sisters"): real positions of the brightest stars, near Orion */
const PLEIADES: [number, number, number][] = [
  [0, 0, 2.9], // Alcyone
  [-0.6, -0.05, 3.6], // Atlas
  [0.45, 0.15, 3.7], // Electra
  [0.35, 0.35, 3.9], // Maia
  [0.25, -0.2, 4.2], // Merope
  [0.5, 0.55, 4.3], // Taygeta
  [-0.6, 0.12, 5.1], // Pleione
  [0.55, 0.4, 5.4], // Celaeno
];

export const createPleiades = (pixelRatio: number): Points => {
  const cloud = new PointCloud();
  const yaw = 0.18;
  const pitch = 0.5;
  const center = skyPoint(yaw, pitch, SKY_RADIUS * 0.95);
  const right = new Vector3(Math.cos(yaw), 0, Math.sin(yaw));
  const up = new Vector3().crossVectors(right, center).normalize();
  const scale = SKY_RADIUS * 0.95 * DEG * 1.8; // a little larger than real, to read as a cluster
  const place = (x: number, y: number) =>
    center
      .clone()
      .addScaledVector(right, x * scale)
      .addScaledVector(up, y * scale);
  PLEIADES.forEach(([x, y, magnitude]) =>
    cloud.add(place(x, y), [0.8, 0.88, 1], clamp(17 - magnitude * 2.4, 5, 12)),
  );
  // Faint members and a whisper of blue reflection haze
  for (let i = 0; i < 70; i += 1) {
    cloud.add(
      place(gaussian() * 0.45, gaussian() * 0.45 + 0.15),
      [0.7, 0.8, 1],
      random(1.2, 2.4),
    );
  }
  return cloud.build(pixelRatio, 0.95);
};

/**
 * Cosmic web: faint filaments of dark matter linking the galaxies,
 * with diffuse halos at the nodes (where galaxies form).
 */
export const createCosmicWeb = (
  nodes: Vector3[],
  pixelRatio: number,
  density: number,
): Points => {
  const cloud = new PointCloud();
  const filamentColor: readonly [number, number, number] = [0.55, 0.45, 0.95];
  const haloColor: readonly [number, number, number] = [0.42, 0.5, 0.95];

  nodes.forEach((node, index) => {
    // Connect each node to its two nearest neighbours
    const neighbours = nodes
      .map((other, otherIndex) => ({
        other,
        otherIndex,
        d: node.distanceTo(other),
      }))
      .filter(({ otherIndex }) => otherIndex > index)
      .sort((a, b) => a.d - b.d)
      .slice(0, 2);

    for (const { other } of neighbours) {
      // Curved filament: quadratic Bézier bending towards the viewer
      const control = node
        .clone()
        .add(other)
        .multiplyScalar(0.5)
        .multiplyScalar(random(0.82, 0.92));
      const steps = Math.round(density * 90);
      for (let s = 0; s < steps; s += 1) {
        const t = Math.random();
        const point = node
          .clone()
          .multiplyScalar((1 - t) * (1 - t))
          .add(control.clone().multiplyScalar(2 * (1 - t) * t))
          .add(other.clone().multiplyScalar(t * t));
        point.add(
          new Vector3(gaussian(), gaussian(), gaussian()).multiplyScalar(18),
        );
        cloud.add(point, filamentColor, random(1.2, 2.6));
      }
    }

    // Dark-matter halo around the node
    for (let h = 0; h < density * 70; h += 1) {
      const point = node
        .clone()
        .add(
          new Vector3(gaussian(), gaussian(), gaussian()).multiplyScalar(110),
        );
      cloud.add(point, haloColor, random(1, 2.2));
    }
  });

  return cloud.build(pixelRatio, 0.32);
};

/* --------------------------------------------------------- constellations */

export type Constellation = {
  /** Where it sits in the sky (radians) */
  yaw: number;
  pitch: number;
  /** [x (deg, west = right), y (deg, north = up), apparent magnitude, colour] */
  stars: [number, number, number, ("blue" | "white" | "red")?][];
};

/** Well-known constellations: their real bright stars, no drawn lines (like the real sky) */
export const CONSTELLATIONS: Constellation[] = [
  {
    // Orion
    yaw: 0.5,
    pitch: 0.2,
    stars: [
      [-4.8, 7.4, 0.5, "red"], // Betelgeuse
      [2.7, 6.35, 1.6], // Bellatrix
      [-1.2, -1.94, 1.8], // Alnitak
      [0, -1.2, 1.7], // Alnilam
      [1.05, -0.3, 2.2], // Mintaka
      [-3, -9.67, 2.1], // Saiph
      [5.4, -8.2, 0.1, "blue"], // Rigel
      [0.15, 9.93, 3.4], // Meissa
    ],
  },
  {
    // Ursa Major - the Big Dipper
    yaw: 1.95,
    pitch: 0.6,
    stars: [
      [11.5, 6.75, 1.8],
      [11.8, 1.38, 2.4],
      [4.3, -1.31, 2.4],
      [1.2, 2.03, 3.3],
      [-4.3, 0.96, 1.8],
      [-8.6, -0.07, 2.2],
      [-12, -5.69, 1.9],
    ],
  },
  {
    // Cassiopeia
    yaw: 2.9,
    pitch: 0.95,
    stars: [
      [6.4, -0.85, 2.3],
      [2.4, -3.46, 2.2],
      [0.4, 0.72, 2.2],
      [-3.2, 0.24, 2.7],
      [-6.8, 3.67, 3.4],
    ],
  },
  {
    // Cygnus - the Northern Cross
    yaw: 3.75,
    pitch: 0.35,
    stars: [
      [-5.8, 7.28, 1.25, "white"], // Deneb
      [-2, 2.26, 2.2],
      [-6.7, -4.03, 2.5],
      [5.3, 7.13, 2.9],
      [8.1, -10.04, 3.1],
    ],
  },
  {
    // Lyra
    yaw: 4.3,
    pitch: 0.62,
    stars: [
      [2.2, 2.78, 0, "blue"], // Vega
      [-1.3, 0.9, 4.2],
      [-2.2, -3.31, 3.2],
      [-0.4, -2.64, 3.5],
    ],
  },
  {
    // Scorpius
    yaw: 5.0,
    pitch: -0.3,
    stars: [
      [3.9, 5.57, 1, "red"], // Antares
      [9, 12.19, 2.6],
      [10, 9.38, 2.3],
      [10.4, 5.89, 2.9],
      [5.7, 6.41, 2.9],
      [2.5, 3.78, 2.8],
      [-0.5, -2.29, 2.3],
      [-0.8, -6.05, 3],
      [-1.4, -10.36, 3.6],
      [-5.1, -11.24, 3.3],
      [-10.4, -11, 1.9],
      [-12.6, -8.13, 3],
      [-11.6, -7.03, 2.4],
      [-9.7, -5.1, 1.6],
    ],
  },
  {
    // Crux - the Southern Cross
    yaw: 1.25,
    pitch: -0.75,
    stars: [
      [0.45, -3.1, 0.8, "blue"],
      [-2.25, 0.31, 1.3, "blue"],
      [-0.15, 2.89, 1.6, "red"],
      [1.9, 1.25, 2.8],
    ],
  },
  {
    // Leo
    yaw: 5.85,
    pitch: 0.18,
    stars: [
      [9.4, -6.03, 1.35, "blue"], // Regulus
      [9.7, -1.24, 3.5],
      [6.7, 1.84, 2.1],
      [7.4, 5.42, 3.4],
      [13.2, 8, 3.9],
      [14.9, 5.77, 3],
      [-14.6, -3.43, 2.1],
      [-6.3, 2.52, 2.6],
      [-6.3, -2.57, 3.3],
    ],
  },
];

export const STAR_COLORS = {
  blue: [0.78, 0.86, 1],
  white: [1, 1, 1],
  red: [1, 0.68, 0.5],
} as const;

export const createConstellations = (pixelRatio: number): Points => {
  const cloud = new PointCloud();
  const scale = SKY_RADIUS * 0.95 * DEG; // real angular size

  CONSTELLATIONS.forEach(({ yaw, pitch, stars }) => {
    const center = skyPoint(yaw, pitch, SKY_RADIUS * 0.95);
    const right = new Vector3(Math.cos(yaw), 0, Math.sin(yaw));
    const up = new Vector3().crossVectors(right, center).normalize();
    stars.forEach(([x, y, magnitude, tint = "white"]) => {
      const position = center
        .clone()
        .addScaledVector(right, x * scale)
        .addScaledVector(up, y * scale);
      cloud.add(position, STAR_COLORS[tint], clamp(18 - magnitude * 3, 6, 18));
    });
  });

  return cloud.build(pixelRatio, 0.9);
};

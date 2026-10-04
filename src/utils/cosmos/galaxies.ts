import {
  AddEquation,
  BufferGeometry,
  Color,
  CustomBlending,
  Float32BufferAttribute,
  Group,
  OneFactor,
  OneMinusSrcAlphaFactor,
  Points,
  ShaderMaterial,
  type Vector3,
  ZeroFactor,
} from "three";
import { DEG, LIGHT_BLENDING, gaussian, random } from "./shared";

/**
 * Spiral galaxies after "Interactive Galaxy with WebGPU Compute Shaders" (threejsroadmap.com),
 * ported to WebGL: the spiral is generated once on the CPU (logarithmic arms, square-root radial
 * distribution, arm scatter, thicker centre) and the differential rotation - inner stars lapping
 * the outer ones - runs entirely in the vertex shader, so animating 100k+ stars costs no CPU.
 */
const GALAXY_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uSpin;
  uniform float uShear;
  uniform float uRotationScale;
  uniform float uPixelRatio;
  uniform float uOpacity;
  attribute float aRadius;
  attribute float aAngle;
  attribute float aHeight;
  attribute float aSize;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    // Density-wave rotation: the spiral pattern turns as a whole (visibly), and the
    // differential rotation of the article (1 / (r·k + 1), centre faster than the rim)
    // swings back and forth on top of it, so the arms shear but never wind up
    float differential = uShear * sin(uTime * 0.06) / (aRadius * uRotationScale + 1.0);
    float angle = aAngle + uTime * uSpin + differential;
    vec3 p = vec3(cos(angle) * aRadius, aHeight, sin(angle) * aRadius);
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    vColor = color;
    // Grows with the camera zoom (projectionMatrix[1][1] = 1 / tan(fov / 2))
    float zoom = pow(projectionMatrix[1][1] / 1.732, 0.7);
    // Discreet behind the page, full brightness once the visitor zooms in
    vAlpha = uOpacity * clamp(0.6 + (zoom - 1.0) * 0.4, 0.6, 1.0);
    gl_PointSize = max(aSize * uPixelRatio * (380.0 / max(-mvPosition.z, 1.0)) * zoom, 1.0);
  }
`;

/** Soft glow with a small bright core: thousands of them blend into the smooth light of a galaxy */
const GALAXY_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float glow = exp(-d * d * 5.0);
    float core = 1.0 - smoothstep(0.0, 0.14, d);
    gl_FragColor = vec4(vColor, (glow * 0.8 + core * 0.45) * vAlpha);
  }
`;

/** Dark dust: soft blobs that dim whatever is behind them (dust lanes of the spiral arms) */
export const DUST_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(0.0, 0.0, 0.0, exp(-d * d * 3.5) * vAlpha);
  }
`;

/** Darkens the colour only; the canvas alpha (CSS sky behind) is untouched */
export const DUST_BLENDING = {
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: ZeroFactor,
  blendDst: OneMinusSrcAlphaFactor,
  blendSrcAlpha: ZeroFactor,
  blendDstAlpha: OneFactor,
} as const;

type Rgb = readonly [number, number, number];

export type SpiralGalaxyOptions = {
  stars: number;
  radius: number;
  arms: number;
  /** Turns of each arm from the centre to the rim */
  tightness: number;
  /** Arm width as a fraction of the radius */
  armWidth: number;
  /** Disk half-thickness as a fraction of the radius */
  thickness: number;
  /** Share of the stars in the central bulge (0..1) */
  bulge: number;
  /** Bulge radius as a fraction of the radius */
  bulgeRadius: number;
  colors: { core: Rgb; arms: Rgb; sparse: Rgb };
  /** Dark dust blobs along the arms */
  dust: number;
  /** Pink star-forming (HII) regions and blue young clusters along the arms */
  hii: number;
  /** Dust in a ring (Sombrero) instead of along the arms */
  dustRing?: number;
  /** Central bar (half-length as a fraction of the radius), like the Milky Way */
  bar?: number;
  /** Share of disk stars doubled by a large faint glow (continuous light of the arms) */
  haze?: number;
  /** Extra share of stars spread smoothly between the arms (exponential disk) */
  diskFill?: number;
  /** Brightness of the glowing nucleus (1 = default) */
  coreGlow?: number;
  /** How far the warm core colour reaches into the arms (fraction of the radius) */
  coreBlend?: number;
  /** Angle between the line of sight and the disk axis (0 = face-on, 90° = edge-on) */
  tilt: number;
  /** Rotation of the galaxy on the sky */
  roll: number;
  brightness?: number;
};

class GalaxyBuffer {
  radius: number[] = [];
  angle: number[] = [];
  height: number[] = [];
  size: number[] = [];
  color: number[] = [];

  add(r: number, a: number, h: number, size: number, color: Rgb, k = 1): void {
    this.radius.push(Math.abs(r));
    this.angle.push(r < 0 ? a + Math.PI : a);
    this.height.push(h);
    this.size.push(size);
    this.color.push(color[0] * k, color[1] * k, color[2] * k);
  }

  /** Cartesian point (x, z in the disk plane) */
  addPoint(
    x: number,
    y: number,
    z: number,
    size: number,
    color: Rgb,
    k = 1,
  ): void {
    this.add(Math.hypot(x, z), Math.atan2(z, x), y, size, color, k);
  }

  build(material: ShaderMaterial): Points {
    const geometry = new BufferGeometry();
    // three.js needs a position attribute; the real position is computed in the shader
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(new Float32Array(this.radius.length * 3), 3),
    );
    geometry.setAttribute(
      "aRadius",
      new Float32BufferAttribute(this.radius, 1),
    );
    geometry.setAttribute("aAngle", new Float32BufferAttribute(this.angle, 1));
    geometry.setAttribute(
      "aHeight",
      new Float32BufferAttribute(this.height, 1),
    );
    geometry.setAttribute("aSize", new Float32BufferAttribute(this.size, 1));
    geometry.setAttribute("color", new Float32BufferAttribute(this.color, 3));
    const points = new Points(geometry, material);
    points.frustumCulled = false;
    return points;
  }
}

const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

export type Galaxy = { group: Group; materials: ShaderMaterial[] };

export const createSpiralGalaxy = (
  center: Vector3,
  options: SpiralGalaxyOptions,
  pixelRatio: number,
): Galaxy => {
  const { stars, radius: R, arms, tightness, armWidth, thickness } = options;
  const { core, arms: armColor, sparse } = options.colors;
  const brightness = options.brightness ?? 1;
  const light = new GalaxyBuffer();
  const dust = new GalaxyBuffer();
  const TAU = Math.PI * 2;

  /** One point on a spiral arm (article: log spiral + scatter perpendicular / along the arm) */
  const armPoint = (spread: number) => {
    const radius = Math.sqrt(Math.random()) * R;
    const normalized = radius / R;
    const armAngle = (Math.floor(Math.random() * arms) * TAU) / arms;
    // Gaussian scatter: dense, well-defined arms with soft edges
    const offsetR = gaussian() * 0.45 * armWidth * R * spread;
    const offsetA =
      ((Math.random() - 0.5) * 2 * 0.9 * spread) / (normalized * 6 + 1);
    const r = radius + offsetR;
    const angle = armAngle + normalized * tightness * TAU + offsetA;
    const sparsity = Math.min(
      1,
      (Math.abs(offsetR) / (armWidth * R * 0.5) + Math.abs(offsetA) / 0.45) *
        0.5,
    );
    const h = gaussian() * 0.35 * thickness * R * (1 - normalized * 0.7);
    return { r, angle, h, normalized, sparsity };
  };

  // Disk: stars along the arms, blue where dense (young), orange where sparse (old)
  const diskStars = Math.round(stars * (1 - options.bulge));
  for (let i = 0; i < diskStars; i += 1) {
    const { r, angle, h, normalized, sparsity } = armPoint(1);
    let color = mixRgb(armColor, sparse, sparsity);
    // Inner arms are yellowish-white (older stars), outer arms blue
    color = mixRgb(
      color,
      core,
      Math.exp(-normalized / (options.coreBlend ?? 0.3)),
    );
    const size = random(1.4, 2.8) * (sparsity < 0.25 ? 1.2 : 1);
    light.add(r, angle, h, size, color, 0.6 * brightness);
    // Haze: a few large, faint glows trace the arms as continuous light
    if (Math.random() < (options.haze ?? 1 / 9))
      light.add(r, angle, h, random(24, 46), color, 0.08 * brightness);
  }

  // Bulge: a dense, warm ellipsoid of old stars
  const bulgeStars = stars - diskStars;
  const bulgeR = options.bulgeRadius * R;
  for (let i = 0; i < bulgeStars; i += 1) {
    const x = gaussian() * bulgeR * 0.45;
    const z = gaussian() * bulgeR * 0.45;
    const y = gaussian() * bulgeR * 0.3;
    const d = Math.hypot(x, y, z) / bulgeR;
    light.addPoint(
      x,
      y,
      z,
      random(1.4, 2.8) * (d < 0.3 ? 1.4 : 1),
      mixRgb(core, [1, 0.97, 0.9], Math.max(0, 0.6 - d)),
      0.55 * brightness,
    );
  }
  // Smooth disk light between the arms (exponential profile)
  for (let i = 0; i < stars * (options.diskFill ?? 0); i += 1) {
    const r = -Math.log(1 - Math.random() * 0.97) * R * 0.3;
    const color = mixRgb(core, sparse, Math.min(1, r / R + 0.2));
    light.add(
      r,
      Math.random() * TAU,
      gaussian() * 0.3 * thickness * R,
      random(1.3, 2.6),
      color,
      0.55 * brightness,
    );
  }

  // Central bar: an elongated band of old, warm stars the arms start from
  const barLength = (options.bar ?? 0) * R;
  for (let i = 0; barLength > 0 && i < stars * 0.08; i += 1) {
    const along = (Math.random() * 2 - 1) * barLength;
    light.addPoint(
      along,
      gaussian() * bulgeR * 0.06,
      gaussian() * barLength * 0.12,
      random(1.4, 2.6),
      mixRgb(core, [1, 0.94, 0.8], 1 - Math.abs(along) / barLength),
      0.5 * brightness,
    );
  }

  // Glowing nucleus: large soft layers, brightest at the centre
  for (let i = 0; i < 14; i += 1) {
    const k = i / 13;
    light.addPoint(
      gaussian() * bulgeR * 0.05,
      gaussian() * bulgeR * 0.03,
      gaussian() * bulgeR * 0.05,
      bulgeR * (0.25 + k * 1.1),
      mixRgb([1, 0.96, 0.88], core, k),
      (0.16 - k * 0.1) * brightness * (options.coreGlow ?? 1),
    );
  }

  // Star-forming regions (pink HII) and young blue clusters, strung along the arms
  for (let i = 0; i < options.hii; i += 1) {
    const { r, angle, h } = armPoint(0.45);
    const pink = Math.random() < 0.55;
    light.add(
      r,
      angle,
      h,
      random(4, 8),
      pink ? [1, 0.32, 0.55] : [0.6, 0.75, 1],
      (pink ? 0.95 : 0.7) * brightness,
    );
  }

  // Dark dust lanes along the inner edge of the arms
  for (let i = 0; i < options.dust; i += 1) {
    const { r, angle, h } = armPoint(0.55);
    dust.add(r * 0.97, angle - 0.06, h * 0.4, random(5, 11), [0, 0, 0]);
  }
  // Dust ring (Sombrero): a thin dark band seen almost edge-on
  for (let i = 0; i < (options.dustRing ?? 0); i += 1) {
    const r = R * random(0.72, 0.95);
    dust.add(
      r,
      random(0, TAU),
      gaussian() * 0.012 * R,
      random(5, 10),
      [0, 0, 0],
    );
  }

  // One turn of the pattern every ~70-115 s: clearly alive, still calm
  const direction = Math.random() > 0.5 ? 1 : -1;
  const uniforms = (opacity: number) => ({
    uTime: { value: 0 },
    uSpin: { value: random(0.055, 0.09) * direction },
    uShear: { value: 0.35 * direction },
    uRotationScale: { value: 5 / R },
    uPixelRatio: { value: pixelRatio },
    uOpacity: { value: opacity },
  });
  const lightMaterial = new ShaderMaterial({
    uniforms: uniforms(1),
    vertexShader: GALAXY_VERTEX,
    fragmentShader: GALAXY_FRAGMENT,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    ...LIGHT_BLENDING,
  });
  const dustMaterial = new ShaderMaterial({
    uniforms: uniforms(0.32),
    vertexShader: GALAXY_VERTEX,
    fragmentShader: DUST_FRAGMENT,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    ...DUST_BLENDING,
  });
  // Dust and stars share the same rotation
  dustMaterial.uniforms.uSpin = lightMaterial.uniforms.uSpin;
  dustMaterial.uniforms.uShear = lightMaterial.uniforms.uShear;

  const group = new Group();
  const lightPoints = light.build(lightMaterial);
  group.add(lightPoints);
  const materials = [lightMaterial];
  if (dust.radius.length) {
    const dustPoints = dust.build(dustMaterial);
    dustPoints.renderOrder = 1; // over the stars of its own galaxy
    group.add(dustPoints);
    materials.push(dustMaterial);
  } else {
    dustMaterial.dispose();
  }

  // Orientation: face the viewer, rotate on the sky, then tilt the disk
  group.position.copy(center);
  group.lookAt(0, 0, 0);
  group.rotateZ(options.roll);
  group.rotateX(Math.PI / 2 - options.tilt);
  return { group, materials };
};

/** Elliptical galaxy (no arms, no dust): a smooth ball of old, warm stars */
const addElliptical = (
  buffer: GalaxyBuffer,
  offset: readonly [number, number, number],
  radius: number,
  stars: number,
  flattening: number,
  k: number,
): void => {
  for (let i = 0; i < stars; i += 1) {
    buffer.addPoint(
      offset[0] + gaussian() * radius * 0.4,
      offset[1] + gaussian() * radius * 0.4 * flattening,
      offset[2] + gaussian() * radius * 0.4,
      random(1.2, 2.6),
      [1, 0.9, 0.78],
      k,
    );
  }
};

/* ----------------------------------------------------------- famous galaxies */

const WARM_CORE: Rgb = [1, 0.86, 0.62];

/**
 * Andromeda (M31): large spiral seen at 77°, bright yellow bulge, ring-like dusty arms,
 * with its two satellites M32 (compact) and M110 (diffuse)
 */
export const createAndromeda = (
  center: Vector3,
  density: number,
  pixelRatio: number,
): Galaxy => {
  const radius = 560;
  const galaxy = createSpiralGalaxy(
    center,
    {
      stars: Math.round(70000 * density),
      radius,
      arms: 2,
      tightness: 1.6,
      armWidth: 0.14,
      thickness: 0.05,
      bulge: 0.24,
      bulgeRadius: 0.26,
      colors: { core: WARM_CORE, arms: [0.7, 0.8, 1], sparse: [1, 0.78, 0.6] },
      dust: Math.round(7000 * density),
      hii: Math.round(700 * density),
      tilt: 77 * DEG,
      roll: 38 * DEG,
      brightness: 1.25,
    },
    pixelRatio,
  );

  // Satellites (not rotating with the disk)
  const satellites = new GalaxyBuffer();
  addElliptical(
    satellites,
    [radius * 0.22, radius * 0.1, radius * 0.08],
    26,
    Math.round(1500 * density),
    0.8,
    0.6,
  );
  addElliptical(
    satellites,
    [-radius * 0.5, -radius * 0.42, radius * 0.1],
    70,
    Math.round(2600 * density),
    0.6,
    0.35,
  );
  const material = galaxy.materials[0].clone();
  material.uniforms.uSpin = { value: 0 };
  galaxy.group.add(satellites.build(material));
  galaxy.materials.push(material);
  return galaxy;
};

/** Triangulum (M33): loose, flocculent, blue spiral full of star-forming regions */
export const createTriangulum = (
  center: Vector3,
  density: number,
  pixelRatio: number,
): Galaxy =>
  createSpiralGalaxy(
    center,
    {
      stars: Math.round(30000 * density),
      radius: 300,
      arms: 3,
      tightness: 0.9,
      armWidth: 0.3,
      thickness: 0.05,
      bulge: 0.08,
      bulgeRadius: 0.16,
      colors: {
        core: [1, 0.92, 0.78],
        arms: [0.62, 0.76, 1],
        sparse: [0.9, 0.82, 0.8],
      },
      dust: Math.round(1400 * density),
      hii: Math.round(500 * density),
      tilt: 54 * DEG,
      roll: 20 * DEG,
      brightness: 1.2,
    },
    pixelRatio,
  );

/** Whirlpool (M51): grand-design face-on spiral and its small companion NGC 5195 */
export const createWhirlpool = (
  center: Vector3,
  density: number,
  pixelRatio: number,
): Galaxy => {
  const radius = 280;
  const galaxy = createSpiralGalaxy(
    center,
    {
      stars: Math.round(24000 * density),
      radius,
      arms: 2,
      tightness: 1.1,
      armWidth: 0.1,
      thickness: 0.04,
      bulge: 0.14,
      bulgeRadius: 0.2,
      colors: {
        core: WARM_CORE,
        arms: [0.66, 0.78, 1],
        sparse: [1, 0.8, 0.66],
      },
      dust: Math.round(2600 * density),
      hii: Math.round(420 * density),
      tilt: 22 * DEG,
      roll: 0,
      brightness: 0.9,
    },
    pixelRatio,
  );
  const companion = new GalaxyBuffer();
  addElliptical(
    companion,
    [radius * 1.25, 0, radius * 0.1],
    55,
    Math.round(2500 * density),
    0.8,
    0.45,
  );
  const material = galaxy.materials[0].clone();
  material.uniforms.uSpin = { value: 0 };
  galaxy.group.add(companion.build(material));
  galaxy.materials.push(material);
  return galaxy;
};

/** Sombrero (M104): huge bright bulge crossed by a dark dust ring, almost edge-on */
export const createSombrero = (
  center: Vector3,
  density: number,
  pixelRatio: number,
): Galaxy =>
  createSpiralGalaxy(
    center,
    {
      stars: Math.round(20000 * density),
      radius: 260,
      arms: 2,
      tightness: 1.3,
      armWidth: 0.2,
      thickness: 0.03,
      bulge: 0.5,
      bulgeRadius: 0.5,
      colors: {
        core: [1, 0.9, 0.74],
        arms: [0.86, 0.86, 0.92],
        sparse: [1, 0.84, 0.7],
      },
      dust: 0,
      dustRing: Math.round(5000 * density),
      hii: Math.round(60 * density),
      tilt: 84 * DEG,
      roll: -8 * DEG,
      brightness: 0.85,
    },
    pixelRatio,
  );

/** Small distant spiral with random shape (background galaxies) */
export const createDistantSpiral = (
  center: Vector3,
  stars: number,
  palette: readonly [Color, Color],
  pixelRatio: number,
  radius = random(120, 230),
): Galaxy => {
  const [core, arms] = palette;
  return createSpiralGalaxy(
    center,
    {
      stars,
      radius,
      arms: Math.floor(random(2, 5)),
      tightness: random(0.8, 1.6),
      armWidth: random(0.12, 0.25),
      thickness: 0.06,
      bulge: random(0.1, 0.25),
      bulgeRadius: random(0.15, 0.25),
      colors: {
        core: [core.r, core.g, core.b],
        arms: [arms.r, arms.g, arms.b],
        sparse: [1, 0.8, 0.65],
      },
      dust: 0,
      hii: Math.round(stars * 0.01),
      tilt: random(0, 80) * DEG,
      roll: random(0, Math.PI),
      brightness: 1.1,
    },
    pixelRatio,
  );
};

/**
 * The Milky Way seen from outside: a barred spiral like its look-alike NGC 6744 -
 * a warm elongated core, many flocculent blue arms dotted with pink star-forming
 * regions and dust, slightly inclined
 */
export const createMilkyWayGalaxy = (
  center: Vector3,
  radius: number,
  density: number,
  pixelRatio: number,
): Galaxy =>
  createSpiralGalaxy(
    center,
    {
      stars: Math.round(60000 * density),
      radius,
      arms: 2,
      tightness: 1.0,
      armWidth: 0.14,
      thickness: 0.04,
      bulge: 0.2,
      bulgeRadius: 0.3,
      bar: 0.24,
      haze: 0.22,
      diskFill: 0.25,
      coreGlow: 2.5,
      coreBlend: 0.45,
      colors: {
        core: [1, 0.84, 0.58],
        arms: [0.76, 0.83, 1],
        sparse: [0.92, 0.84, 0.9],
      },
      dust: Math.round(4000 * density),
      hii: Math.round(1600 * density),
      tilt: 32 * DEG,
      roll: 25 * DEG,
      brightness: 1.5,
    },
    pixelRatio,
  );

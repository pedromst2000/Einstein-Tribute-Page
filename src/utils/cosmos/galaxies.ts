import {
  AddEquation,
  BufferGeometry,
  CustomBlending,
  Float32BufferAttribute,
  Group,
  OneFactor,
  OneMinusSrcColorFactor,
  Points,
  ShaderMaterial,
  Vector3,
  ZeroFactor,
} from "three";
import { DEG, LIGHT_BLENDING, gaussian, random } from "./shared";
import { createBulgeGlow, createDiskGlow } from "./galaxyGlow";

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
    // Stars twinkle, each at its own pace and phase (large soft glows stay steady)
    // Sine-free hash (the same on every GPU, see NOISE_GLSL)
    vec3 h3 = fract(vec3(aAngle, aRadius, aAngle + aRadius) * 0.1031);
    h3 += dot(h3, h3.zyx + 31.32);
    float seed = fract((h3.x + h3.y) * h3.z);
    float twinkle = 0.62 + 0.38 * sin(uTime * (0.9 + seed * 2.8) + seed * 6.2832);
    vAlpha *= aSize < 4.0 ? twinkle : 1.0;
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

/**
 * Dust: soft blobs that dim whatever is behind them (dust lanes of the spiral arms).
 * The colour of each blob is how much of each channel it absorbs: like real interstellar
 * dust, it blocks blue more than red, so the lanes look reddish-brown rather than black,
 * and every cloud has its own thickness
 */
export const DUST_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = exp(-d * d * 3.5) * vAlpha;
    gl_FragColor = vec4(vColor * a, a);
  }
`;

/** Absorbs per channel (destination × (1 - colour)); the canvas alpha (CSS sky behind) is untouched */
export const DUST_BLENDING = {
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: ZeroFactor,
  blendDst: OneMinusSrcColorFactor,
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
  /** Bar thickness as a fraction of its length (thick, peanut-shaped bars ~0.3) */
  barWidth?: number;
  /** Share of the stars in the bar (default 0.08) */
  barStars?: number;
  /** Strength of the smooth light under the stars (1 = default) */
  glow?: number;
  /** Share of disk stars doubled by a large faint glow (continuous light of the arms) */
  haze?: number;
  /** Extra share of stars spread smoothly between the arms (exponential disk) */
  diskFill?: number;
  /** Brightness of the glowing nucleus (1 = default) */
  coreGlow?: number;
  /** How far the warm core colour reaches into the arms (fraction of the radius) */
  coreBlend?: number;
  /** How much each arm wanders from a perfect spiral (radians): real arms are irregular */
  armNoise?: number;
  /** Relative weight of each arm: lopsided galaxies (M101) have one dominant arm */
  armWeights?: number[];
  /** The arms start at this fraction of the radius (barred spirals: at the ends of the bar) */
  armStart?: number;
  /** Share of arm stars in short feathers / spurs branching off the arms */
  spurs?: number;
  /** Star-forming ring at this fraction of the radius (resonance rings, NGC 1300 / NGC 1097) */
  ring?: number;
  /** Dark dust lane along the mid-plane, striking when seen edge-on (NGC 891, NGC 4565) */
  midplaneDust?: number;
  /** Two long, curved tidal tails pulled out by a close encounter (the Antennae, the Mice) */
  tails?: number;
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
    // Stars (not the large soft glows) are never all alike: a few red giants and blue
    // supergiants among them, and every star slightly warmer or cooler, brighter or fainter
    const [red, green, blue] = size < 5 ? starVariety(color) : color;
    this.color.push(red * k, green * k, blue * k);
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

const RED_GIANT: Rgb = [1, 0.6, 0.38];
const BLUE_SUPERGIANT: Rgb = [0.6, 0.74, 1];

/** A star of the given population colour, with the natural scatter of real stars */
const starVariety = (color: Rgb): Rgb => {
  const roll = Math.random();
  // Warm populations (bulges, old disks) hold red giants; blue arms hold supergiants
  const warmth = color[0] - color[2];
  if (roll < 0.035 + Math.max(0, warmth) * 0.06)
    return mixRgb(color, RED_GIANT, 0.65);
  if (roll > 0.975 - Math.max(0, -warmth) * 0.05)
    return mixRgb(color, BLUE_SUPERGIANT, 0.6);
  const shift = (Math.random() - 0.5) * 0.14; // warmer (+) or cooler (-)
  const light = 0.8 + Math.random() * 0.4;
  return [
    Math.min(1, (color[0] + shift) * light),
    Math.min(1, color[1] * light),
    Math.min(1, (color[2] - shift) * light),
  ];
};

/** Absorption of a dust cloud (blue absorbed most): reddish-brown, each cloud its own depth */
const dustCloud = (): Rgb => {
  const depth = random(0.5, 1.15);
  return [depth * random(0.48, 0.66), depth * random(0.7, 0.84), depth];
};

/** Young blue clusters and old golden stars (patches across the disk) */
const YOUNG_STARS: Rgb = [0.5, 0.7, 1];
const OLD_STARS: Rgb = [1, 0.8, 0.56];
/** Hydrogen-alpha nebulae: rose, pink and deep magenta-red */
const HII_COLORS: Rgb[] = [
  [1, 0.32, 0.55],
  [1, 0.42, 0.66],
  [0.95, 0.24, 0.42],
  [0.9, 0.3, 0.7],
];

/** Pushes a colour away from grey: overlapping additive points otherwise bleach to white */
const saturate = (color: Rgb, amount: number): Rgb => {
  const grey = (color[0] + color[1] + color[2]) / 3;
  return [
    Math.max(0, Math.min(1, grey + (color[0] - grey) * amount)),
    Math.max(0, Math.min(1, grey + (color[1] - grey) * amount)),
    Math.max(0, Math.min(1, grey + (color[2] - grey) * amount)),
  ];
};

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

  // Irregular, asymmetric arms: each wanders with its own phase and starts at its own angle
  const noise = options.armNoise ?? 0;
  const wobbles = Array.from({ length: arms }, () => ({
    phase: [random(0, TAU), random(0, TAU)],
    rate: random(0.7, 1.4),
    offset: noise * random(-0.7, 0.7),
  }));
  const weights = options.armWeights ?? Array.from({ length: arms }, () => 1);
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  const pickArm = (): number => {
    let roll = Math.random() * totalWeight;
    for (let arm = 0; arm < arms; arm += 1) {
      roll -= weights[arm] ?? 1;
      if (roll <= 0) return arm;
    }
    return arms - 1;
  };
  const armStart = options.armStart ?? 0;

  /** One point on a spiral arm (article: log spiral + scatter perpendicular / along the arm) */
  const armPoint = (spread: number) => {
    const arm = pickArm();
    const along = Math.sqrt(Math.random());
    const radius = (armStart + along * (1 - armStart)) * R;
    const normalized = radius / R;
    const { phase, rate, offset } = wobbles[arm];
    const wobble =
      noise *
      (Math.sin(along * 5 * rate + phase[0]) +
        0.5 * Math.sin(along * 13 * rate + phase[1]));
    const armAngle = (arm * TAU) / arms + offset + wobble;
    // Gaussian scatter: dense, well-defined arms with soft edges
    const offsetR = gaussian() * 0.45 * armWidth * R * spread;
    const offsetA =
      ((Math.random() - 0.5) * 2 * 0.9 * spread) / (normalized * 6 + 1);
    const r = radius + offsetR;
    const angle = armAngle + along * tightness * TAU + offsetA;
    const sparsity = Math.min(
      1,
      (Math.abs(offsetR) / (armWidth * R * 0.5) + Math.abs(offsetA) / 0.45) *
        0.5,
    );
    const h = gaussian() * 0.35 * thickness * R * (1 - normalized * 0.7);
    return { r, angle, h, normalized, sparsity };
  };

  // Patches of young and old stars across the disk (like the knots of blue clusters and
  // the golden stretches of old stars in Hubble images): low-frequency waves in angle and
  // radius, each galaxy with its own pattern
  const patchPhase = [random(0, TAU), random(0, TAU)];
  const patchFreq = [Math.floor(random(2, 5)), random(4, 8)];
  const patchColor = (angle: number, normalized: number, color: Rgb): Rgb => {
    const wave =
      Math.sin(
        angle * patchFreq[0] + normalized * patchFreq[1] + patchPhase[0],
      ) * Math.cos(angle * 1.7 - normalized * 5.3 + patchPhase[1]);
    return mixRgb(
      color,
      wave > 0 ? YOUNG_STARS : OLD_STARS,
      Math.min(0.55, Math.abs(wave) * 0.75),
    );
  };

  // Disk: stars along the arms, blue where dense (young), orange where sparse (old)
  const diskStars = Math.round(stars * (1 - options.bulge));
  for (let i = 0; i < diskStars; i += 1) {
    const point = armPoint(1);
    const { h, normalized, sparsity } = point;
    let { r, angle } = point;
    // Spurs: short feathers leaving the arm outwards, like the teeth of a comb
    if (Math.random() < (options.spurs ?? 0)) {
      const t = Math.random();
      r += t * R * 0.13;
      angle -= t * 0.3 * Math.sign(tightness);
    }
    let color = mixRgb(armColor, sparse, sparsity);
    // Inner arms are yellowish-white (older stars), outer arms blue
    color = mixRgb(
      color,
      core,
      Math.exp(-normalized / (options.coreBlend ?? 0.3)),
    );
    color = saturate(patchColor(angle, normalized, color), 1.3);
    // A few much brighter stars / young clusters break the uniform grain
    const size =
      Math.random() < 0.015
        ? random(3, 4.5)
        : random(1.4, 2.8) * (sparsity < 0.25 ? 1.2 : 1);
    light.add(r, angle, h, size, color, 0.6 * brightness);
    // Haze: a few large, faint glows trace the arms as continuous light
    // (sized with the galaxy: small galaxies keep sharp arms)
    if (Math.random() < (options.haze ?? 1 / 9))
      light.add(
        r,
        angle,
        h,
        Math.min(random(24, 46), R * random(0.08, 0.16)),
        color,
        0.08 * brightness,
      );
  }

  // Ring of young blue stars and pink nebulae (resonance / collisional ring)
  if (options.ring) {
    const ringR = options.ring * R;
    for (let i = 0; i < stars * 0.16; i += 1) {
      const pink = Math.random() < 0.08;
      light.add(
        ringR + gaussian() * R * 0.035,
        random(0, TAU),
        gaussian() * thickness * R * 0.2,
        pink ? random(3, 6) : random(1.4, 2.8),
        pink ? [1, 0.35, 0.58] : mixRgb(armColor, [0.8, 0.88, 1], 0.4),
        (pink ? 0.9 : 0.6) * brightness,
      );
    }
  }

  // Tidal tails: two long arcs of stars flung out on opposite sides
  // (like the Antennae: several times longer than the galaxy, widening as they go)
  for (let side = 0; side < 2 && options.tails; side += 1) {
    const length = random(2.6, 3.6);
    for (let i = 0; i < stars * options.tails; i += 1) {
      const t = Math.pow(Math.random(), 0.9);
      const r = R * (0.9 + t * length) + gaussian() * R * (0.04 + t * 0.12);
      const angle = side * Math.PI + t * 2.1 + gaussian() * 0.03;
      const h = gaussian() * R * 0.04 + t * t * R * 0.6 * (side ? -1 : 1);
      const color = mixRgb(armColor, [1, 1, 1], 0.3);
      light.add(
        r,
        angle,
        h,
        random(1.2, 2.4),
        color,
        0.7 * (1 - t * 0.5) * brightness,
      );
      // Diffuse light along the tail
      if (Math.random() < 0.18)
        light.add(r, angle, h, R * random(0.2, 0.35), color, 0.05 * brightness);
    }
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
  for (
    let i = 0;
    barLength > 0 && i < stars * (options.barStars ?? 0.08);
    i += 1
  ) {
    const along = (Math.random() * 2 - 1) * barLength;
    light.addPoint(
      along,
      gaussian() * bulgeR * 0.06,
      gaussian() * barLength * (options.barWidth ?? 0.12),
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

  // Star-forming regions (pink HII nebulae, from rose to deep magenta-red) and young blue
  // clusters, strung along the arms in knots: each knot a few nebulae around a cluster
  for (let i = 0; i < options.hii; ) {
    const { r, angle, h } = armPoint(0.4);
    const members = Math.floor(random(1, 5));
    for (let m = 0; m < members && i < options.hii; m += 1, i += 1) {
      const pink = Math.random() < 0.6;
      light.add(
        r + gaussian() * R * 0.008,
        angle + gaussian() * 0.012,
        h,
        pink ? random(5, 10) : random(4, 7),
        pink ? pick(HII_COLORS) : [0.58, 0.74, 1],
        (pink ? 1.05 : 0.75) * brightness,
      );
    }
  }

  // Dark dust lanes along the inner edge of the arms
  for (let i = 0; i < options.dust; i += 1) {
    const { r, angle, h } = armPoint(0.55);
    dust.add(r * 0.97, angle - 0.06, h * 0.4, random(6, 15), dustCloud());
  }
  // Mid-plane dust lane: a thin dark band splitting edge-on disks in two
  for (let i = 0; i < stars * (options.midplaneDust ?? 0); i += 1) {
    dust.add(
      R * Math.sqrt(random(0.01, 0.85)),
      random(0, TAU),
      gaussian() * 0.008 * R,
      random(6, 11),
      dustCloud(),
    );
  }
  // Dust ring (Sombrero): a thin dark band seen almost edge-on
  for (let i = 0; i < (options.dustRing ?? 0); i += 1) {
    const r = R * random(0.72, 0.95);
    dust.add(
      r,
      random(0, TAU),
      gaussian() * 0.012 * R,
      random(8, 15),
      dustCloud(),
    );
  }

  // One turn of the pattern every ~70-115 s: clearly alive, still calm.
  // Like every real spiral, it turns with its arms trailing behind (never leading)
  const direction = tightness > 0 ? -1 : 1;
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
    // Reddish dust lets more red through than black did: a little denser to keep the lanes
    uniforms: uniforms(0.62),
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

  // Smooth light under the stars, as in photographs (shares the stars' rotation)
  const smoothDisk = armWidth >= 1;
  group.add(
    createDiskGlow(
      R,
      {
        arms,
        twist: tightness,
        armStart,
        armContrast: smoothDisk
          ? 0
          : arms >= 7
            ? 0.08
            : Math.min(0.75, Math.max(0.3, 0.95 - armWidth * 2.8)),
        scale: smoothDisk ? 0.24 : 0.28,
        bar: options.bar ?? 0,
        barWidth: (options.bar ?? 0) * (options.barWidth ?? 0.12) * 1.6,
        ring: options.ring ?? 0,
        core,
        armColor,
        brightness: 0.42 * brightness * (options.glow ?? 1),
      },
      lightMaterial.uniforms as never,
    ).mesh,
  );
  group.add(
    createBulgeGlow({
      size: Math.max(options.bulgeRadius * R * 2.4, R * 0.3),
      effective: 0.2,
      sersic: 2,
      flattening: 0.55,
      dustLane: options.dustRing
        ? 0.9
        : options.midplaneDust
          ? 0.85
          : options.dust
            ? 0.35
            : 0,
      color: core,
      brightness: 0.55 * brightness * Math.min(1.5, options.coreGlow ?? 1),
    }).mesh,
  );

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
      colors: {
        core: [1, 0.84, 0.6],
        arms: [0.68, 0.79, 1],
        sparse: [1, 0.8, 0.64],
      },
      dust: Math.round(9500 * density),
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

/**
 * Triangulum (M33), after the Hubble / ESO images: a tiny bright nucleus (almost no
 * bulge), loose and patchy arms, bluish light dotted with many pink star-forming regions -
 * the giant NGC 604 among them
 */
export const createTriangulum = (
  center: Vector3,
  density: number,
  pixelRatio: number,
): Galaxy => {
  const radius = 300;
  const galaxy = createSpiralGalaxy(
    center,
    {
      stars: Math.round(32000 * density),
      radius,
      arms: 2,
      armWeights: [1, 0.8],
      tightness: 0.85,
      armWidth: 0.2,
      armNoise: 0.22,
      spurs: 0.22,
      thickness: 0.05,
      bulge: 0.04,
      bulgeRadius: 0.1,
      diskFill: 0.3,
      haze: 0.18,
      coreGlow: 0.6,
      colors: {
        core: [1, 0.94, 0.84],
        arms: [0.64, 0.78, 1],
        sparse: [0.88, 0.84, 0.86],
      },
      dust: Math.round(2200 * density),
      hii: Math.round(1300 * density),
      tilt: 54 * DEG,
      roll: 20 * DEG,
      brightness: 1.2,
    },
    pixelRatio,
  );
  // NGC 604: a giant glowing pink nebula in the outer arm
  const nebula = new GalaxyBuffer();
  const angle = random(0, Math.PI * 2);
  for (let i = 0; i < 160 * density + 40; i += 1)
    nebula.add(
      radius * 0.62 + gaussian() * radius * 0.02,
      angle + gaussian() * 0.04,
      gaussian() * radius * 0.01,
      random(3, 7),
      Math.random() < 0.7 ? [1, 0.38, 0.6] : [0.7, 0.82, 1],
      0.85,
    );
  const material = galaxy.materials[0].clone();
  material.uniforms.uSpin = galaxy.materials[0].uniforms.uSpin;
  material.uniforms.uTime = galaxy.materials[0].uniforms.uTime;
  galaxy.group.add(nebula.build(material));
  return galaxy;
};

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
        core: [1, 0.93, 0.78],
        arms: [0.52, 0.7, 1],
        sparse: [0.98, 0.82, 0.7],
      },
      dust: Math.round(6800 * density),
      hii: Math.round(1500 * density),
      spurs: 0.08,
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
        core: [1, 0.95, 0.86],
        arms: [0.9, 0.9, 0.95],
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

/** Galaxies that barely turn (ellipticals, irregulars) */
const slowGalaxy = (
  buffer: GalaxyBuffer,
  center: Vector3,
  pixelRatio: number,
  roll: number,
  tilt: number,
): Galaxy => {
  const material = new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSpin: { value: random(0.004, 0.012) * (Math.random() > 0.5 ? 1 : -1) },
      uShear: { value: 0 },
      uRotationScale: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uOpacity: { value: 1 },
    },
    vertexShader: GALAXY_VERTEX,
    fragmentShader: GALAXY_FRAGMENT,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    ...LIGHT_BLENDING,
  });
  const group = new Group();
  group.add(buffer.build(material));
  group.position.copy(center);
  group.lookAt(0, 0, 0);
  group.rotateZ(roll);
  group.rotateX(Math.PI / 2 - tilt);
  return { group, materials: [material] };
};

/**
 * Elliptical galaxy (like M87 or M49): a smooth, triaxial swarm of old red-gold stars,
 * very concentrated towards a bright nucleus (de Vaucouleurs-like light profile)
 */
export const createEllipticalGalaxy = (
  center: Vector3,
  radius: number,
  stars: number,
  pixelRatio: number,
  shape: {
    flattening?: number;
    dustLane?: number;
    core?: Rgb;
    halo?: Rgb;
  } = {},
): Galaxy => {
  const buffer = new GalaxyBuffer();
  // Shapes from round (E0) to flattened (E6)
  const flattening = shape.flattening ?? random(0.4, 0.95);
  const depth = random(0.6, 1);
  const core: Rgb = shape.core ?? [1, 0.92, 0.8];
  const halo: Rgb = shape.halo ?? [1, 0.8, 0.62];
  for (let i = 0; i < stars; i += 1) {
    // Steep centre, extended faint halo
    const r = Math.pow(Math.random(), 2.4) * radius;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const t = r / radius;
    buffer.addPoint(
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.cos(phi) * flattening,
      r * Math.sin(phi) * Math.sin(theta) * depth,
      random(1.2, 2.6) * (t < 0.08 ? 1.5 : 1),
      mixRgb(core, halo, Math.min(1, t * 1.6)),
      0.55 * (1 - t * 0.5),
    );
  }
  // Glowing nucleus
  for (let i = 0; i < 10; i += 1) {
    const k = i / 9;
    buffer.addPoint(0, 0, 0, radius * (0.08 + k * 0.6), core, 0.14 - k * 0.1);
  }
  // Globular clusters orbiting in the halo (tiny bright dots)
  for (let i = 0; i < stars * 0.01; i += 1) {
    const r = radius * random(0.5, 1.3);
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    buffer.addPoint(
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.cos(phi),
      r * Math.sin(phi) * Math.sin(theta),
      random(2, 3),
      [1, 0.95, 0.85],
      0.7,
    );
  }
  const galaxy = slowGalaxy(
    buffer,
    center,
    pixelRatio,
    random(0, Math.PI),
    90 * DEG,
  );
  // Smooth golden light, very concentrated (de Vaucouleurs profile), same flattening
  galaxy.group.add(
    createBulgeGlow({
      size: radius * 1.1,
      effective: 0.24,
      sersic: 4,
      flattening,
      dustLane: shape.dustLane ?? 0,
      color: core,
      brightness: 0.9,
    }).mesh,
  );
  return galaxy;
};

/**
 * Lenticular galaxy (S0, like the Spindle NGC 5866): a big bulge and a smooth disk
 * without arms, often crossed by a thin dust lane
 */
export const createLenticularGalaxy = (
  center: Vector3,
  radius: number,
  stars: number,
  pixelRatio: number,
): Galaxy =>
  createSpiralGalaxy(
    center,
    {
      stars,
      radius,
      arms: 2,
      tightness: 0.3,
      armWidth: 1.2,
      thickness: 0.04,
      bulge: 0.38,
      bulgeRadius: 0.4,
      haze: 0.2,
      diskFill: 0.6,
      coreGlow: 1.4,
      coreBlend: 0.6,
      colors: {
        core: [1, 0.9, 0.74],
        arms: [1, 0.88, 0.76],
        sparse: [0.96, 0.84, 0.74],
      },
      dust: 0,
      dustRing: Math.random() < 0.6 ? Math.round(stars * 0.08) : 0,
      hii: 0,
      tilt: random(55, 88) * DEG,
      roll: random(0, Math.PI),
      brightness: 0.9,
    },
    pixelRatio,
  );

/**
 * Irregular galaxy (like the Magellanic Clouds or NGC 4449): no clear shape, clumps of
 * young blue stars and glowing pink star-forming regions
 */
export const createIrregularGalaxy = (
  center: Vector3,
  radius: number,
  stars: number,
  pixelRatio: number,
): Galaxy => {
  const buffer = new GalaxyBuffer();
  // Overlapping clumps along a rough, off-centre bar (like the Large Magellanic Cloud)
  const barAngle = random(0, Math.PI);
  const clumps = Array.from({ length: Math.floor(random(4, 8)) }, () => {
    const along = gaussian() * radius * 0.28;
    return {
      x: Math.cos(barAngle) * along + gaussian() * radius * 0.15,
      y: gaussian() * radius * 0.06,
      z: Math.sin(barAngle) * along + gaussian() * radius * 0.15,
      size: radius * random(0.2, 0.42),
    };
  });
  // Old stars: a faint, smooth envelope around everything
  for (let i = 0; i < stars * 0.35; i += 1)
    buffer.addPoint(
      gaussian() * radius * 0.3,
      gaussian() * radius * 0.06,
      gaussian() * radius * 0.3,
      random(1.2, 2.2),
      [1, 0.9, 0.8],
      0.4,
    );
  for (let i = 0; i < stars * 1.3; i += 1) {
    const c = clumps[Math.floor(Math.random() * clumps.length)];
    const young = Math.random() < 0.65;
    buffer.addPoint(
      c.x + gaussian() * c.size * 0.45,
      c.y + gaussian() * c.size * 0.15,
      c.z + gaussian() * c.size * 0.45,
      random(1.2, 2.6),
      young ? [0.66, 0.78, 1] : [1, 0.88, 0.76],
      0.75,
    );
  }
  // Diffuse light of each clump (soft, large glows)
  clumps.forEach((c) => {
    for (let k = 0; k < 4; k += 1)
      buffer.addPoint(
        c.x + gaussian() * c.size * 0.2,
        c.y,
        c.z + gaussian() * c.size * 0.2,
        c.size * random(0.6, 1.1),
        [0.74, 0.82, 1],
        0.11,
      );
  });
  // Pink HII regions and bright young clusters inside the clumps
  for (let i = 0; i < stars * 0.025; i += 1) {
    const c = clumps[Math.floor(Math.random() * clumps.length)];
    const pink = Math.random() < 0.6;
    buffer.addPoint(
      c.x + gaussian() * c.size * 0.3,
      c.y + gaussian() * c.size * 0.1,
      c.z + gaussian() * c.size * 0.3,
      random(4, 8),
      pink ? [1, 0.35, 0.58] : [0.62, 0.78, 1],
      pink ? 0.9 : 0.7,
    );
  }
  return slowGalaxy(
    buffer,
    center,
    pixelRatio,
    random(0, Math.PI),
    random(20, 70) * DEG,
  );
};

/**
 * The Milky Way seen from outside, modelled on the NASA/JPL-Caltech portrait: a long,
 * golden, peanut-shaped bar; two major arms (Scutum-Centaurus, Perseus) leaving its
 * ends and two fainter ones (Norma, Sagittarius); a smooth bluish-white disk; thin
 * dark dust lanes on the inner edge of the arms, dotted with pink nebulae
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
      stars: Math.round(80000 * density),
      radius,
      arms: 4,
      armWeights: [1, 0.45, 1, 0.45],
      armStart: 0.27,
      tightness: 0.85,
      armWidth: 0.13,
      armNoise: 0.05,
      spurs: 0.12,
      thickness: 0.04,
      bulge: 0.1,
      bulgeRadius: 0.2,
      bar: 0.3,
      barWidth: 0.28,
      barStars: 0.18,
      haze: 0.16,
      diskFill: 0.12,
      coreGlow: 0.35,
      coreBlend: 0.32,
      glow: 1.6,
      colors: {
        core: [1, 0.82, 0.55],
        arms: [0.7, 0.8, 1],
        sparse: [0.8, 0.84, 0.96],
      },
      dust: Math.round(9000 * density),
      hii: Math.round(3000 * density),
      tilt: 32 * DEG,
      roll: 25 * DEG,
      brightness: 1.45,
    },
    pixelRatio,
  );

/* ------------------------------------------------- distant galaxies (archetypes) */

/**
 * Looks of real galaxies, from the Hubble / JWST images they are modelled on.
 * Every distant galaxy picks one and randomises it, so no two look alike.
 */
export type GalaxyArchetype =
  | "grandDesign" // M51, M74, M100: two strong, symmetric, dusty arms
  | "multiArm" // M101, M83: several loose, lopsided arms full of pink nebulae
  | "flocculent" // NGC 2841, M63: many short, patchy arm fragments
  | "edgeOn" // NGC 4565, NGC 891: a thin needle split by a dark dust lane
  | "barred" // NGC 1300, NGC 1365: a long bar with the arms leaving its ends
  | "elliptical" // M87, M49: a smooth, golden swarm of old stars
  | "lenticular" // NGC 5866: bulge + smooth disk without arms
  | "irregular" // Magellanic Clouds, NGC 4449: clumpy, blue, shapeless
  | "ring" // Cartwheel, Hoag's Object: a blue ring around a golden core
  | "interacting"; // the Antennae, the Mice: two colliding galaxies with tidal tails

const CORE_COLORS: Rgb[] = [
  [1, 0.86, 0.62],
  [1, 0.9, 0.74],
  [1, 0.82, 0.58],
  [1, 0.94, 0.84],
  [1, 0.78, 0.55],
  [1, 0.74, 0.5], // old, metal-rich: deep gold
  [1, 0.88, 0.7],
];
const ARM_COLORS: Rgb[] = [
  [0.62, 0.74, 1],
  [0.7, 0.8, 1],
  [0.58, 0.82, 1],
  [0.78, 0.72, 1],
  [0.86, 0.88, 1],
  [0.55, 0.85, 0.98], // star-forming, young: cyan-blue
  [0.82, 0.76, 0.98], // lavender, mixed populations
  [0.94, 0.9, 0.96], // pale, quiet disks
];
/** Light between the arms: old disk stars, from gold to rose to neutral */
const SPARSE_COLORS: Rgb[] = [
  [1, 0.8, 0.65],
  [1, 0.76, 0.7],
  [0.96, 0.86, 0.78],
  [0.92, 0.84, 0.86],
];
const pick = <T>(items: readonly T[]): T =>
  items[Math.floor(Math.random() * items.length)];

/** Spiral archetypes: shared colours and orientation, archetype-specific structure */
const spiralOptions = (
  archetype: GalaxyArchetype,
  stars: number,
  radius: number,
): SpiralGalaxyOptions => {
  const base = {
    stars,
    radius,
    colors: {
      core: pick(CORE_COLORS),
      arms: pick(ARM_COLORS),
      sparse: pick(SPARSE_COLORS),
    },
    thickness: 0.045,
    haze: 0.14,
    // Random orientation (uniform on the sphere): face-on, inclined, almost edge-on
    tilt: Math.acos(Math.random()),
    roll: random(0, Math.PI),
    brightness: random(0.95, 1.25),
  };
  // Clockwise or anticlockwise arms
  const twist = Math.random() < 0.5 ? 1 : -1;
  switch (archetype) {
    case "grandDesign":
      return {
        ...base,
        arms: 2,
        tightness: twist * random(0.9, 1.3),
        armWidth: random(0.08, 0.12),
        armNoise: random(0.04, 0.1),
        spurs: random(0.05, 0.12),
        bulge: random(0.1, 0.16),
        bulgeRadius: random(0.16, 0.22),
        diskFill: 0.12,
        dust: Math.round(stars * random(0.1, 0.16)),
        hii: Math.round(stars * random(0.02, 0.03)),
      };
    case "multiArm":
      return {
        ...base,
        arms: Math.floor(random(3, 6)),
        tightness: twist * random(0.6, 1),
        armWidth: random(0.12, 0.18),
        armNoise: random(0.15, 0.3),
        armWeights: [
          random(1.6, 2.4),
          1,
          random(0.5, 1),
          random(0.4, 0.9),
          0.6,
        ],
        spurs: random(0.12, 0.2),
        bulge: random(0.04, 0.08),
        bulgeRadius: random(0.1, 0.14),
        diskFill: 0.15,
        dust: Math.round(stars * random(0.05, 0.08)),
        hii: Math.round(stars * random(0.035, 0.05)),
        brightness: random(1.05, 1.3),
      };
    case "flocculent":
      return {
        ...base,
        colors: { ...base.colors, arms: [0.92, 0.9, 1] },
        arms: Math.floor(random(7, 11)),
        tightness: twist * random(0.35, 0.6),
        armWidth: random(0.12, 0.2),
        armNoise: random(0.25, 0.45),
        spurs: 0.25,
        bulge: random(0.16, 0.24),
        bulgeRadius: random(0.2, 0.28),
        diskFill: 0.4,
        coreBlend: 0.45,
        dust: Math.round(stars * 0.07),
        hii: Math.round(stars * 0.008),
      };
    case "edgeOn":
      return {
        ...base,
        arms: 2,
        tightness: twist * random(0.8, 1.2),
        armWidth: 0.16,
        armNoise: 0.1,
        thickness: random(0.02, 0.035),
        bulge: random(0.08, 0.2),
        bulgeRadius: random(0.14, 0.26),
        diskFill: 0.35,
        dust: 0,
        midplaneDust: random(0.12, 0.2),
        hii: Math.round(stars * 0.005),
        tilt: random(84, 90) * DEG,
      };
    case "barred": {
      const bar = random(0.22, 0.38);
      return {
        ...base,
        arms: 2,
        tightness: twist * random(0.45, 0.75),
        armWidth: random(0.09, 0.14),
        armNoise: random(0.04, 0.12),
        armStart: bar,
        bar,
        ring: Math.random() < 0.5 ? bar * random(1, 1.1) : undefined,
        spurs: 0.06,
        bulge: random(0.08, 0.14),
        bulgeRadius: random(0.14, 0.2),
        diskFill: 0.12,
        dust: Math.round(stars * random(0.08, 0.12)),
        hii: Math.round(stars * random(0.015, 0.025)),
      };
    }
    default:
      throw new Error(`Not a spiral archetype: ${archetype}`);
  }
};

/** A point beside `center` on the sky (offsets perpendicular to the line of sight) */
const skyOffset = (center: Vector3, right: number, up: number): Vector3 => {
  const direction = center.clone().normalize();
  const side = new Vector3(0, 1, 0).cross(direction).normalize();
  const top = direction.clone().cross(side).normalize();
  return center.clone().addScaledVector(side, right).addScaledVector(top, up);
};

/** Two colliding spirals with tidal tails (the Antennae, the Mice) */
const createInteractingPair = (
  center: Vector3,
  radius: number,
  stars: number,
  pixelRatio: number,
): Galaxy => {
  const group = new Group();
  const materials: ShaderMaterial[] = [];
  [
    [0.3, 0.08, 1],
    [-0.3, -0.08, random(0.6, 0.9)],
  ].forEach(([right, up, scale]) => {
    const galaxyRadius = radius * 0.5 * scale;
    const galaxy = createSpiralGalaxy(
      skyOffset(center, right * radius, up * radius),
      {
        ...spiralOptions(
          "grandDesign",
          Math.round(stars * 0.42 * scale),
          galaxyRadius,
        ),
        armNoise: 0.3,
        tails: 0.45,
        tilt: random(30, 70) * DEG,
      },
      pixelRatio,
    );
    group.add(galaxy.group);
    materials.push(...galaxy.materials);
  });
  return { group, materials };
};

/**
 * Ring galaxy (the Cartwheel, Hoag's Object): a compact golden core, an empty gap and a
 * ring of young blue stars and pink nebulae, sometimes joined by faint spokes
 */
const createRingGalaxy = (
  center: Vector3,
  radius: number,
  stars: number,
  pixelRatio: number,
): Galaxy => {
  const buffer = new GalaxyBuffer();
  const TAU = Math.PI * 2;
  const coreR = radius * random(0.12, 0.2);
  const ringR = radius * random(0.75, 0.9);
  const core = pick(CORE_COLORS);
  for (let i = 0; i < stars * 0.3; i += 1) {
    const r = Math.pow(Math.random(), 2) * coreR;
    const a = random(0, TAU);
    buffer.addPoint(
      Math.cos(a) * r,
      gaussian() * coreR * 0.15,
      Math.sin(a) * r,
      random(1.4, 2.6),
      core,
      0.6,
    );
  }
  // Lumpy ring: brighter knots along it (bursts of star formation)
  const knots = Array.from({ length: Math.floor(random(5, 9)) }, () =>
    random(0, TAU),
  );
  for (let i = 0; i < stars * 0.6; i += 1) {
    const a =
      Math.random() < 0.4 ? pick(knots) + gaussian() * 0.12 : random(0, TAU);
    const pink = Math.random() < 0.06;
    buffer.add(
      ringR * (1 + gaussian() * 0.05),
      a,
      gaussian() * radius * 0.01,
      pink ? random(3, 6) : random(1.3, 2.6),
      pink ? [1, 0.35, 0.58] : [0.6, 0.76, 1],
      pink ? 0.9 : 0.6,
    );
  }
  // Faint spokes between the core and the ring (the Cartwheel)
  const spokes = Math.random() < 0.5 ? 8 : 0;
  for (let spoke = 0; spoke < spokes; spoke += 1) {
    const a = (spoke / spokes) * TAU + random(-0.1, 0.1);
    for (let i = 0; i < stars * 0.012; i += 1)
      buffer.add(
        random(coreR, ringR),
        a + gaussian() * 0.04,
        0,
        random(1.2, 2),
        [0.85, 0.85, 1],
        0.3,
      );
  }
  // Nucleus glow
  for (let i = 0; i < 6; i += 1)
    buffer.addPoint(0, 0, 0, coreR * (0.3 + i * 0.35), core, 0.12 - i * 0.015);
  const galaxy = slowGalaxy(
    buffer,
    center,
    pixelRatio,
    random(0, Math.PI),
    Math.acos(random(0.2, 1)),
  );
  // Glowing ring and core, dark gap between them
  const { uniforms } = galaxy.materials[0];
  galaxy.group.add(
    createDiskGlow(
      radius,
      {
        arms: 0,
        twist: 0,
        armStart: 0,
        armContrast: 0,
        scale: 0.06,
        bar: 0,
        ring: ringR / radius,
        core,
        armColor: [0.6, 0.76, 1],
        brightness: 0.18,
      },
      uniforms as never,
    ).mesh,
  );
  return galaxy;
};

/**
 * Own luminosity and redshift of a distant galaxy: its stars dimmed or brightened, and
 * reddened the farther it is (blue fades first). Dust (which absorbs) is left as it is
 */
export const tintGalaxy = (
  galaxy: Galaxy,
  luminosity: number,
  redshift: number,
): void => {
  const red = luminosity;
  const green = luminosity * (1 - 0.1 * redshift);
  const blue = luminosity * (1 - 0.24 * redshift);
  galaxy.group.traverse((object) => {
    if (!(object instanceof Points)) return;
    const material = object.material as ShaderMaterial;
    if (material.blendDst === OneMinusSrcColorFactor) return;
    const colors = object.geometry.getAttribute("color");
    for (let i = 0; i < colors.count; i += 1)
      colors.setXYZ(
        i,
        colors.getX(i) * red,
        colors.getY(i) * green,
        colors.getZ(i) * blue,
      );
    colors.needsUpdate = true;
  });
};

/** A distant galaxy of the given archetype, randomised */
export const createDistantGalaxy = (
  archetype: GalaxyArchetype,
  center: Vector3,
  radius: number,
  stars: number,
  pixelRatio: number,
): Galaxy => {
  switch (archetype) {
    case "elliptical":
      return createEllipticalGalaxy(center, radius, stars, pixelRatio);
    case "lenticular":
      return createLenticularGalaxy(center, radius, stars, pixelRatio);
    case "irregular":
      return createIrregularGalaxy(center, radius, stars, pixelRatio);
    case "ring":
      return createRingGalaxy(center, radius, stars, pixelRatio);
    case "interacting":
      return createInteractingPair(center, radius, stars, pixelRatio);
    default:
      return createSpiralGalaxy(
        center,
        spiralOptions(archetype, stars, radius),
        pixelRatio,
      );
  }
};

/* --------------------------------------------- more famous galaxies (NASA / ESO) */

/**
 * Pinwheel (M101), after the Hubble mosaic: face-on, a small bright nucleus and five
 * thin, lopsided arms - one much stronger, stretched by past encounters - strewn with
 * pink star-forming regions
 */
export const createPinwheel = (
  center: Vector3,
  density: number,
  pixelRatio: number,
): Galaxy =>
  createSpiralGalaxy(
    center,
    {
      stars: Math.round(50000 * density),
      radius: 420,
      arms: 5,
      armWeights: [2.2, 1, 0.8, 0.6, 0.5],
      tightness: 0.75,
      armWidth: 0.1,
      armNoise: 0.22,
      spurs: 0.2,
      thickness: 0.04,
      bulge: 0.04,
      bulgeRadius: 0.1,
      diskFill: 0.2,
      haze: 0.15,
      coreGlow: 0.8,
      colors: {
        core: [1, 0.97, 0.92],
        arms: [0.54, 0.72, 1],
        sparse: [0.9, 0.86, 0.9],
      },
      dust: Math.round(4000 * density),
      hii: Math.round(3000 * density),
      tilt: 18 * DEG,
      roll: 40 * DEG,
      brightness: 1.15,
    },
    pixelRatio,
  );

/**
 * Centaurus A (NGC 5128), after the ESO images: a giant, almost round golden elliptical
 * crossed by a thick, warped band of dark dust - the remains of a swallowed spiral -
 * fringed with glowing orange gas and young blue stars
 */
export const createCentaurusA = (
  center: Vector3,
  density: number,
  pixelRatio: number,
): Galaxy => {
  const radius = 320;
  const galaxy = createEllipticalGalaxy(
    center,
    radius,
    Math.round(26000 * density),
    pixelRatio,
    {
      flattening: 0.9,
      dustLane: 0.85,
      core: [1, 0.84, 0.58],
      halo: [1, 0.74, 0.52],
    },
  );
  const warp = (x: number): number =>
    radius * 0.07 * Math.sin((x / radius) * 3.2);
  // The dust band (darkens the stars behind it)
  const dust = new GalaxyBuffer();
  for (let i = 0; i < 4200 * density + 600; i += 1) {
    const x = (Math.random() * 2 - 1) * radius * 0.6;
    dust.addPoint(
      x,
      warp(x) + gaussian() * radius * 0.028,
      gaussian() * radius * 0.12,
      random(18, 34),
      dustCloud(),
    );
  }
  // Its glowing edges: orange gas and young blue clusters
  const edges = new GalaxyBuffer();
  for (let i = 0; i < 1400 * density + 200; i += 1) {
    const x = (Math.random() * 2 - 1) * radius * 0.55;
    const side = Math.random() < 0.5 ? -1 : 1;
    const blue = Math.random() < 0.35;
    edges.addPoint(
      x,
      warp(x) + side * radius * random(0.04, 0.07),
      gaussian() * radius * 0.1,
      random(2.2, 4.4),
      blue ? [0.68, 0.62, 1] : [1, 0.6, 0.3],
      1,
    );
  }
  const still = (fragment: string, opacity: number, blending: object) =>
    new ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSpin: { value: 0 },
        uShear: { value: 0 },
        uRotationScale: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uOpacity: { value: opacity },
      },
      vertexShader: GALAXY_VERTEX,
      fragmentShader: fragment,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      ...blending,
    });
  galaxy.group.add(edges.build(still(GALAXY_FRAGMENT, 1, LIGHT_BLENDING)));
  const dustPoints = dust.build(still(DUST_FRAGMENT, 0.42, DUST_BLENDING));
  dustPoints.renderOrder = 1;
  galaxy.group.add(dustPoints);
  return galaxy;
};

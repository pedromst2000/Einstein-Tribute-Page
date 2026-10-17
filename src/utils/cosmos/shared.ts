/** Shared constants, helpers, shaders and point-cloud builders of the 3D universe */
import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  Float32BufferAttribute,
  OneFactor,
  Points,
  ShaderMaterial,
  SrcAlphaFactor,
  Vector3,
  ZeroFactor,
} from "three";

/* ================================================================ settings */

/** Half size of the star cube that wraps around the moving camera */
export const HALF = 1600;
export const DEG = Math.PI / 180;
/** Distance of the "sky" objects (galaxies, clusters, constellations, black holes) */
export const SKY_RADIUS = 2600;
export const STAR_TINTS: readonly (readonly [
  number,
  number,
  number,
  number,
])[] = [
  [1, 1, 1, 0.55],
  [0.86, 0.9, 1, 0.18],
  [0.75, 0.82, 1, 0.08],
  [1, 0.95, 0.88, 0.12],
  [1, 0.86, 0.72, 0.07],
];

export const random = (min: number, max: number): number =>
  min + Math.random() * (max - min);

export const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

/** Approximately normal random number (mean 0, σ ≈ 1) */
export const gaussian = (): number =>
  (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.7;

export const randomTint = (): readonly [number, number, number] => {
  let roll = Math.random();
  for (const [r, g, b, weight] of STAR_TINTS) {
    roll -= weight;
    if (roll <= 0) return [r, g, b];
  }
  return [1, 1, 1];
};

/** Point on the sky sphere from yaw/pitch (radians) */
export const skyPoint = (
  yaw: number,
  pitch: number,
  radius = SKY_RADIUS,
): Vector3 =>
  new Vector3(
    Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    -Math.cos(yaw) * Math.cos(pitch),
  ).multiplyScalar(radius);

/* ================================================================= shaders */

/** Stars wrap in a cube around the moving camera and twinkle on the GPU */
export const STAR_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform vec3 uCamera;
  uniform float uPixelRatio;
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 rel = mod(position - uCamera + ${HALF.toFixed(1)}, ${(HALF * 2).toFixed(1)}) - ${HALF.toFixed(1)};
    vec4 mvPosition = modelViewMatrix * vec4(rel, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float dist = length(rel);
    float fade = (1.0 - smoothstep(${(HALF * 0.7).toFixed(1)}, ${HALF.toFixed(1)}, dist)) * smoothstep(20.0, 80.0, dist);
    // Atmospheric-like scintillation: about a third of the stars twinkle strongly, with a
    // brief sparkle now and then; the others shimmer gently
    float strong = step(0.66, fract(aPhase * 7.31));
    float wave = 0.5 + 0.5 * sin(uTime * aSpeed + aPhase);
    float sparkle = pow(max(0.0, sin(uTime * aSpeed * 0.37 + aPhase * 3.0)), 24.0);
    float twinkle = mix(0.72 + 0.28 * wave, 0.35 + 0.65 * wave + sparkle * 0.9, strong);

    vColor = color;
    vAlpha = fade * twinkle;
    gl_PointSize = clamp(aSize * uPixelRatio * (380.0 / max(-mvPosition.z, 1.0)), 1.2 * uPixelRatio, 12.0 * uPixelRatio);
  }
`;

/** Sky points (galaxies, clusters, constellations, meteors) with size attenuation */
export const SKY_VERTEX = /* glsl */ `
  uniform float uPixelRatio;
  uniform float uOpacity;
  attribute float aSize;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    vColor = color;
    vAlpha = uOpacity;
    // Grows with the camera zoom (projectionMatrix[1][1] = 1 / tan(fov / 2))
    float zoom = pow(projectionMatrix[1][1] / 1.732, 0.6);
    gl_PointSize = max(aSize * uPixelRatio * (380.0 / max(-mvPosition.z, 1.0)) * zoom, 1.0);
  }
`;

export const POINT_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    float halo = 1.0 - smoothstep(0.0, 0.5, d);
    float center = 1.0 - smoothstep(0.0, 0.16, d);
    gl_FragColor = vec4(vColor, (center + pow(halo, 3.0) * 0.6) * vAlpha);
  }
`;

/** Soft gaussian glow: meteor trails and tunnel stars blend into continuous streaks */
export const TRAIL_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(vColor, exp(-d * d * 4.0) * vAlpha);
  }
`;

export const QUAD_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** Shared hash / value-noise helpers */
export const NOISE_GLSL = /* glsl */ `
  float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec2 hash22(vec2 p) {
    return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453);
  }
  float hash31(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
               mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    vec3 u = f * f * (3.0 - 2.0 * f);
    float a = hash31(i);
    float b = hash31(i + vec3(1.0, 0.0, 0.0));
    float c = hash31(i + vec3(0.0, 1.0, 0.0));
    float d = hash31(i + vec3(1.0, 1.0, 0.0));
    float e = hash31(i + vec3(0.0, 0.0, 1.0));
    float g = hash31(i + vec3(1.0, 0.0, 1.0));
    float h = hash31(i + vec3(0.0, 1.0, 1.0));
    float k = hash31(i + vec3(1.0, 1.0, 1.0));
    return mix(mix(mix(a, b, u.x), mix(c, d, u.x), u.y),
               mix(mix(e, g, u.x), mix(h, k, u.x), u.y), u.z);
  }
  float fbm3(vec3 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 3; i++) {
      value += amplitude * noise3(p);
      p *= 2.0;
      amplitude *= 0.5;
    }
    return value;
  }
`;

/** Additive light that never touches the canvas alpha (the CSS sky behind stays visible) */
export const LIGHT_BLENDING = {
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: SrcAlphaFactor,
  blendDst: OneFactor,
  blendSrcAlpha: ZeroFactor,
  blendDstAlpha: OneFactor,
} as const;

export const pointsMaterial = (
  vertexShader: string,
  uniforms: Record<string, { value: unknown }>,
  fragmentShader = POINT_FRAGMENT,
): ShaderMaterial =>
  new ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    ...LIGHT_BLENDING,
  });

/** Collects point data and builds a Points object */
export class PointCloud {
  positions: number[] = [];
  colors: number[] = [];
  sizes: number[] = [];

  add(
    position: Vector3,
    color: readonly [number, number, number],
    size: number,
  ): void {
    this.positions.push(position.x, position.y, position.z);
    this.colors.push(...color);
    this.sizes.push(size);
  }

  build(pixelRatio: number, opacity: number): Points {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(this.positions, 3),
    );
    geometry.setAttribute("color", new Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute("aSize", new Float32BufferAttribute(this.sizes, 1));
    return new Points(
      geometry,
      pointsMaterial(SKY_VERTEX, {
        uPixelRatio: { value: pixelRatio },
        uOpacity: { value: opacity },
      }),
    );
  }
}

/** Dynamic point buffer (meteors, tunnel stars) rewritten every frame */
export class DynamicPoints {
  readonly points: Points;
  private readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private readonly sizes: Float32Array;
  private readonly capacity: number;
  private cursor = 0;

  constructor(capacity: number, pixelRatio: number) {
    this.capacity = capacity;
    this.positions = new Float32Array(capacity * 3);
    this.colors = new Float32Array(capacity * 3);
    this.sizes = new Float32Array(capacity);
    // BufferAttribute keeps a reference to the arrays (Float32BufferAttribute would copy them)
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(this.positions, 3));
    geometry.setAttribute("color", new BufferAttribute(this.colors, 3));
    geometry.setAttribute("aSize", new BufferAttribute(this.sizes, 1));
    this.points = new Points(
      geometry,
      pointsMaterial(
        SKY_VERTEX,
        { uPixelRatio: { value: pixelRatio }, uOpacity: { value: 1 } },
        TRAIL_FRAGMENT,
      ),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 5; // in front of the black holes
  }

  begin(): void {
    this.cursor = 0;
  }

  push(
    x: number,
    y: number,
    z: number,
    r: number,
    g: number,
    b: number,
    size: number,
  ): void {
    if (this.cursor >= this.capacity) return;
    const i = this.cursor;
    this.positions[i * 3] = x;
    this.positions[i * 3 + 1] = y;
    this.positions[i * 3 + 2] = z;
    this.colors[i * 3] = r;
    this.colors[i * 3 + 1] = g;
    this.colors[i * 3 + 2] = b;
    this.sizes[i] = size;
    this.cursor += 1;
  }

  end(): void {
    this.colors.fill(0, this.cursor * 3);
    this.sizes.fill(0, this.cursor);
    const { attributes } = this.points.geometry;
    attributes.position.needsUpdate = true;
    attributes.color.needsUpdate = true;
    attributes.aSize.needsUpdate = true;
  }
}

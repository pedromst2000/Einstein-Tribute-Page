import {
  DoubleSide,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type IUniform,
} from "three";
import { LIGHT_BLENDING, SAFE_MATH_GLSL } from "./shared";

/**
 * Smooth light of a galaxy - what photographs show between (and under) the resolved stars:
 * - a disk glow lying in the plane of the disk: exponential light profile, soft spiral arms,
 *   bar and ring, turning with the stars;
 * - a bulge / halo glow always facing the camera: a Sérsic light profile (very bright
 *   centre, long faint wings), squashed along the disk axis and crossed by the dust lane
 *   when the galaxy is seen edge-on (Sombrero, NGC 891).
 * Ellipticals only have the second one (de Vaucouleurs profile).
 */

type Rgb = readonly [number, number, number];

/** Grows with the camera zoom like the stars: discreet behind the page, full when zoomed */
const ZOOM_GLSL = /* glsl */ `
  float zoomVisibility() {
    float zoom = pow(projectionMatrix[1][1] / 1.732, 0.7);
    return clamp(0.5 + (zoom - 1.0) * 0.25, 0.5, 1.0);
  }
`;

const DISK_VERTEX = /* glsl */ `
  uniform float uExtent;
  varying vec2 vDisk;
  varying float vVisibility;
  ${ZOOM_GLSL}

  void main() {
    // The plane lies in the disk (x, z); coordinates in units of the galaxy radius
    vDisk = position.xz;
    vVisibility = zoomVisibility();
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position * uExtent, 1.0);
  }
`;

const DISK_FRAGMENT = /* glsl */ `
  ${SAFE_MATH_GLSL}
  uniform float uTime;
  uniform float uSpin;
  uniform float uArms;
  uniform float uTwist;
  uniform float uArmStart;
  uniform float uArmContrast;
  uniform float uScale;
  uniform float uBar;
  uniform float uBarWidth;
  uniform float uRing;
  uniform float uBrightness;
  uniform vec3 uCore;
  uniform vec3 uArmColor;
  varying vec2 vDisk;
  varying float vVisibility;

  void main() {
    float r = length(vDisk);
    if (r > 1.3) discard;
    // Same frame as the stars: the pattern turns with them
    float theta = angleOf(vDisk.y, vDisk.x) - uTime * uSpin;

    // Exponential disk, fading out at the rim
    float disk = exp(-r / uScale) * (1.0 - smoothstep(0.85, 1.25, r));

    // Spiral arms: narrow crests of light following the same logarithmic winding
    float along = clamp((r - uArmStart) / max(1.0 - uArmStart, 0.01), 0.0, 1.0);
    float crest = pow(0.5 + 0.5 * cos(uArms * (theta - uTwist * 6.2832 * along)), 3.0);
    float inArms = smoothstep(uArmStart * 0.8, uArmStart + 0.08, r);
    float arms = mix(1.0, 0.4 + 2.2 * crest, uArmContrast * inArms);

    // Bar along the axis the arms start from, and an optional ring
    vec2 local = r * vec2(cos(theta), sin(theta));
    float bar = uBar > 0.0
      ? exp(-sq(local.x / uBar) * 1.6 - sq(local.y / max(uBarWidth, 0.06))) * 0.9
      : 0.0;
    // Lumpy ring: knots of star formation, never a perfect circle
    float knots = 0.35 + 0.65 * sq(0.5 + 0.5 * sin(theta * 7.0 + 1.6 * sin(theta * 3.0)));
    float ring = uRing > 0.0 ? exp(-sq((r - uRing) / 0.035)) * 0.7 * knots : 0.0;

    // Barred galaxies: the bar has swept the inner disk, so the bar stands out
    // against a darker zone around it (NGC 1300, the Milky Way)
    float swept = uBar > 0.0 ? mix(0.2, 1.0, smoothstep(uBar * 0.5, uBar * 1.15, r)) : 1.0;
    float light = disk * arms * swept + bar + ring * (1.0 - smoothstep(0.9, 1.2, r));
    // Warm old centre, blue young arms
    vec3 color = mix(uCore, uArmColor, clamp(r * 1.3 + crest * 0.25 * uArmContrast, 0.0, 1.0));
    gl_FragColor = vec4(color, light * uBrightness * vVisibility);
  }
`;

const BULGE_VERTEX = /* glsl */ `
  uniform float uSize;
  varying vec2 vOffset;
  varying vec3 vAxis;
  varying float vVisibility;
  ${ZOOM_GLSL}

  void main() {
    // Billboard: a square around the centre, always facing the camera
    vec4 mvPosition = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    mvPosition.xy += position.xy * uSize;
    vOffset = position.xy;
    // Disk axis (local +y) in view space
    vAxis = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));
    vVisibility = zoomVisibility();
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const BULGE_FRAGMENT = /* glsl */ `
  ${SAFE_MATH_GLSL}
  uniform float uEffective;
  uniform float uSersic;
  uniform float uFlattening;
  uniform float uDustLane;
  uniform float uBrightness;
  uniform vec3 uColor;
  varying vec2 vOffset;
  varying vec3 vAxis;
  varying float vVisibility;

  void main() {
    // Coordinates along / across the projected disk axis
    vec2 axis = length(vAxis.xy) > 0.001 ? normalize(vAxis.xy) : vec2(0.0, 1.0);
    float across = dot(vOffset, axis);
    float alongDisk = dot(vOffset, vec2(-axis.y, axis.x));
    float edgeOn = 1.0 - abs(vAxis.z);
    // Squashed along the axis, more so when seen edge-on
    float squash = mix(1.0, uFlattening, edgeOn);
    float d = length(vec2(alongDisk, across / squash));
    if (d > 1.0) discard;

    // Sérsic profile, saturated softly at the centre (no hard white blob)
    float b = 2.0 * uSersic - 0.333;
    float sersic = exp(-b * (pow(d / uEffective, 1.0 / uSersic) - 1.0));
    float light = (1.0 - exp(-sersic * 0.5)) * (1.0 - smoothstep(0.6, 1.0, d));

    // Dust lane across the middle, only when the disk is seen (nearly) edge-on
    float lane = exp(-sq(across / 0.035)) * pow(edgeOn, 6.0) * uDustLane;
    light *= 1.0 - clamp(lane, 0.0, 0.92);

    gl_FragColor = vec4(uColor, light * uBrightness * vVisibility);
  }
`;

export type DiskGlowOptions = {
  arms: number;
  /** Turns of the arms from their start to the rim (sign = winding direction) */
  twist: number;
  armStart: number;
  /** 0 = smooth disk (lenticular), 1 = strong arms */
  armContrast: number;
  /** Exponential scale length (fraction of the radius) */
  scale: number;
  bar: number;
  /** Bar half-thickness (fraction of the radius) */
  barWidth?: number;
  ring: number;
  core: Rgb;
  armColor: Rgb;
  brightness: number;
};

const sharedMaterial = {
  transparent: true,
  depthWrite: false,
  ...LIGHT_BLENDING,
} as const;

/** Glow of the disk (child of the galaxy group, in the disk plane) */
export const createDiskGlow = (
  radius: number,
  options: DiskGlowOptions,
  time: { uTime: IUniform<number>; uSpin: IUniform<number> },
): { mesh: Mesh; material: ShaderMaterial } => {
  const geometry = new PlaneGeometry(2.6, 2.6);
  geometry.rotateX(-Math.PI / 2); // lie in the disk (x, z)
  const material = new ShaderMaterial({
    uniforms: {
      uTime: time.uTime,
      uSpin: time.uSpin,
      uExtent: { value: radius },
      uArms: { value: options.arms },
      uTwist: { value: options.twist },
      uArmStart: { value: options.armStart },
      uArmContrast: { value: options.armContrast },
      uScale: { value: options.scale },
      uBar: { value: options.bar },
      uBarWidth: { value: options.barWidth ?? 0.06 },
      uRing: { value: options.ring },
      uBrightness: { value: options.brightness },
      uCore: { value: options.core },
      uArmColor: { value: options.armColor },
    },
    vertexShader: DISK_VERTEX,
    fragmentShader: DISK_FRAGMENT,
    side: DoubleSide,
    ...sharedMaterial,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  return { mesh, material };
};

export type BulgeGlowOptions = {
  /** Half size of the glow (world units) */
  size: number;
  /** Effective (half-light) radius, as a share of the size */
  effective: number;
  /** Sérsic index: ~2 for bulges, 4 for ellipticals (de Vaucouleurs) */
  sersic: number;
  /** Axis ratio when seen edge-on (1 = round) */
  flattening: number;
  /** Strength of the dark lane crossing it edge-on (0..1) */
  dustLane: number;
  color: Rgb;
  brightness: number;
};

/** Glow of the bulge / halo (child of the galaxy group, always facing the camera) */
export const createBulgeGlow = (
  options: BulgeGlowOptions,
): { mesh: Mesh; material: ShaderMaterial } => {
  const material = new ShaderMaterial({
    uniforms: {
      uSize: { value: options.size },
      uEffective: { value: options.effective },
      uSersic: { value: options.sersic },
      uFlattening: { value: options.flattening },
      uDustLane: { value: options.dustLane },
      uBrightness: { value: options.brightness },
      uColor: { value: options.color },
    },
    vertexShader: BULGE_VERTEX,
    fragmentShader: BULGE_FRAGMENT,
    ...sharedMaterial,
  });
  const mesh = new Mesh(new PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  return { mesh, material };
};

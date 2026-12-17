import {
  Color,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type Vector3,
} from "three";
import { NOISE_GLSL, QUAD_VERTEX, random } from "./shared";

/**
 * Raytraced black hole, ported to GLSL from the reference implementation of
 * "Raytracing a Black Hole with WebGPU" (threejsroadmap.com, github.com/dgreenheck/webgpu-black-hole),
 * with the parameters of its demo. Every pixel of the quad marches a light ray through
 * curved spacetime:
 * - Schwarzschild bending (a = -rs/r² towards the centre, lensing 2.4): small shadow, photon
 *   ring, and the far side of the disk lensed over and under the hole
 * - Accretion disk from 4.1 to 14.5: blackbody colour from a steep temperature profile
 *   (white-hot inner edge, then orange and red), relativistic Doppler beaming (D³)
 * - Streams of hot gas: anisotropic turbulence (fbm, lacunarity 3, persistence 0.8) raised to
 *   a high power, so the disk breaks into thin arcs of matter orbiting at Keplerian speed,
 *   with a cyclic crossfade that keeps the pattern evolving without winding up
 * - Glow: light scattered by the gas is accumulated along each ray (a cheap stand-in for the
 *   bloom pass of the demo), then ACES tone mapping
 *
 * Each black hole has its own profile (BLACK_HOLE_PROFILES), after what is known of the
 * real one: shadow size, disk extent, temperature, how the gas clumps, bright knots,
 * colour, and relativistic jets. The gas also flows: it spirals inwards while it orbits
 * (domain-shifted noise), so the streams pour towards the horizon instead of just turning.
 */
const BLACK_HOLE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uIncline;
  uniform float uSpin;
  uniform float uSeed;
  uniform float uIntensity;
  uniform float uRs;            // event horizon radius (shadow size)
  uniform float uDiskIn;
  uniform float uDiskOut;
  uniform float uMaxTemperature;
  uniform float uFalloff;       // temperature falloff: white inside, then yellow, orange, red
  uniform float uBrightness;
  uniform float uSharpness;     // high: thin streams; low: thick, puffy gas
  uniform float uRotation;
  uniform float uInflow;        // how fast the gas spirals in
  uniform float uKnots;         // number of bright hot spots orbiting in the ring (0 = none)
  uniform float uJet;           // relativistic jets along the spin axis (0 = none)
  uniform float uCounterJet;    // brightness of the receding jet (Doppler-dimmed)
  uniform float uGlow;          // light scattered by the gas around the disk
  uniform float uTorus;         // quasars: thick, dusty doughnut glowing orange around the disk
  uniform float uHalo;          // quasars: the blinding core lights up the space around it
  uniform vec3 uTint;           // colour grading of the disk
  uniform float uJetLength;     // how far the jets reach before fading into space
  uniform float uJetWidth;      // opening of the jets (collimation)
  uniform float uGrain;         // size of the clumps of hot gas in the disk
  // Raymarching steps: a uniform (WebGL2 / GLSL ES 3.0 allows it as a loop bound), not a
  // constant - a constant bound makes Direct3D (Chrome / Edge on Windows) unroll all the
  // steps and compile for seconds, and every quality level would need its own program
  uniform int uSteps;
  uniform float uStepScale;     // longer steps when there are fewer (every ray still reaches the hole)
  varying vec2 vUv;

  const float CAM_DIST = 20.6;
  // Half field of view covered by the quad: wide enough for the whole disk and the jets,
  // so nothing is cut at the sides (the mesh is scaled up to match, see QUAD_SCALE)
  const float VIEW = ${(0.85 * 1.6).toFixed(3)};
  const float LENSING = 2.4;
  const float PEAK_TEMPERATURE = 30000.0;
  const float CYCLE = 5.0;

  ${NOISE_GLSL}

  /* Turbulence of the demo: 4 octaves, lacunarity 3, persistence 0.8 */
  float turbulence(vec3 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 4; i++) {
      value += amplitude * noise3(p);
      p *= 3.0;
      amplitude *= 0.8;
    }
    return value;
  }

  /* Mitchell Charity blackbody colours (CIE 1931 2-deg, sRGB), 1000 K to 40000 K */
  vec3 blackbody(float t) {
    t = clamp(t, 1000.0, 40000.0);
    if (t < 2000.0) return mix(vec3(1.0, 0.0337, 0.0), vec3(1.0, 0.2647, 0.0033), (t - 1000.0) / 1000.0);
    if (t < 3000.0) return mix(vec3(1.0, 0.2647, 0.0033), vec3(1.0, 0.487, 0.1411), (t - 2000.0) / 1000.0);
    if (t < 4000.0) return mix(vec3(1.0, 0.487, 0.1411), vec3(1.0, 0.6636, 0.3583), (t - 3000.0) / 1000.0);
    if (t < 5000.0) return mix(vec3(1.0, 0.6636, 0.3583), vec3(1.0, 0.7992, 0.6045), (t - 4000.0) / 1000.0);
    if (t < 6500.0) return mix(vec3(1.0, 0.7992, 0.6045), vec3(1.0, 0.9436, 0.9621), (t - 5000.0) / 1500.0);
    if (t < 8000.0) return mix(vec3(1.0, 0.9436, 0.9621), vec3(0.7874, 0.8187, 1.0), (t - 6500.0) / 1500.0);
    if (t < 10000.0) return mix(vec3(0.7874, 0.8187, 1.0), vec3(0.6268, 0.7039, 1.0), (t - 8000.0) / 2000.0);
    if (t < 20000.0) return mix(vec3(0.6268, 0.7039, 1.0), vec3(0.4196, 0.5339, 1.0), (t - 10000.0) / 10000.0);
    return mix(vec3(0.4196, 0.5339, 1.0), vec3(0.3563, 0.4745, 1.0), (t - 20000.0) / 20000.0);
  }

  /* Procedural star field sampled with the (bent) ray direction */
  vec3 starField(vec3 dir) {
    vec2 coord = vec2(atan(dir.z, dir.x), asin(clamp(dir.y, -1.0, 1.0))) * 60.0;
    vec2 cell = floor(coord);
    vec2 f = fract(coord);
    float present = step(0.86, hash21(cell + uSeed));
    vec2 star = hash22(cell + 42.0) * 0.8 + 0.1;
    float size = hash21(cell + 100.0) * 0.05 + 0.03;
    float d = length(f - star);
    float glow = smoothstep(size, 0.0, d) + smoothstep(size * 3.0, 0.0, d) * 0.3;
    vec3 tint = mix(vec3(0.8, 0.9, 1.0), vec3(1.0, 0.95, 0.8), hash21(cell + 200.0));
    return tint * glow * present;
  }

  /* Disk colour (premultiplied) and opacity where a ray crosses it */
  vec4 accretionDisk(vec3 p, vec3 rayDir) {
    float r = length(p.xz);
    float angle = atan(p.z, p.x);
    float norm = clamp((r - uDiskIn) / (uDiskOut - uDiskIn), 0.0, 1.0);
    float edge = smoothstep(0.0, 0.18, norm) * smoothstep(1.0, 0.5, norm);

    // T(r) = T_peak (r_in / r)^alpha
    vec3 color = blackbody(min(PEAK_TEMPERATURE * pow(uDiskIn / r, uFalloff), uMaxTemperature)) * uTint;

    // Doppler beaming D = 1 / (1 - beta cos theta), brightness proportional to D³
    vec3 velocity = vec3(-sin(angle), 0.0, cos(angle)) * uSpin;
    float beta = 0.3 / sqrt(r / uDiskIn);
    float doppler = 1.0 / (1.0 - beta * dot(velocity, rayDir));
    color *= clamp(pow(doppler, 3.0), 0.1, 5.0);

    // Keplerian rotation (omega proportional to r^-1.5) with a cyclic crossfade
    float t = mod(uTime, CYCLE);
    float omega = uSpin * uRotation / pow(r, 1.5);
    float a1 = angle + t * omega;
    float a2 = angle + (t + CYCLE) * omega;
    float stretch = 1.0 / 0.75;
    // Inflow: the radial coordinate of the pattern drifts, so the streams spiral inwards.
    // It follows the same crossfaded cycle as the rotation: an ever-growing time would
    // push the noise coordinates out of float precision and the disk would fade away
    float flow1 = t * uInflow;
    float flow2 = (t + CYCLE) * uInflow;
    float n1 = turbulence(vec3(r * 2.3 + flow1, cos(a1) * stretch, sin(a1) * stretch) + uSeed);
    float n2 = turbulence(vec3(r * 2.3 + flow2, cos(a2) * stretch, sin(a2) * stretch) + uSeed);
    float rings = pow(clamp(mix(n2, n1, t / CYCLE), 0.0, 1.0), uSharpness);
    // Fine grain: the streaks break into countless particles of hot matter, flowing faster
    // than the large streams (smaller eddies)
    float grainAngle = angle + t * omega * 1.35;
    float grain = noise3(vec3(r * 14.0 * uGrain + flow1 * 3.0, cos(grainAngle) * 9.0 * uGrain, sin(grainAngle) * 9.0 * uGrain) + uSeed);
    // A second, finer population of sparks: hot, dense clumps flaring in the stream
    float sparks = pow(noise3(vec3(r * 31.0 * uGrain - flow2 * 4.0, cos(grainAngle * 1.3) * 22.0, sin(grainAngle * 1.3) * 22.0) + uSeed * 1.7), 6.0);
    rings *= 0.6 + 0.75 * grain + sparks * 1.6;

    // Hot spots orbiting close to the horizon (the bright knots of the Sgr A* image)
    if (uKnots > 0.5) {
      float spot = pow(max(0.0, cos(uKnots * angle + mod(uTime * uSpin * 0.9, 6.2831853) + uSeed)), 8.0);
      rings *= 1.0 + 2.4 * spot * (1.0 - norm * 0.6);
    }

    float opacity = clamp(rings * edge, 0.0, 1.0);
    return vec4(color * uBrightness * opacity, opacity);
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float rho = length(p);
    if (rho > 1.0) discard;

    // Virtual camera looking at the hole, slightly above the disk plane
    float incline = uIncline + 0.03 * sin(uTime * 0.07 + uSeed);
    vec3 camPos = vec3(0.0, sin(incline), cos(incline)) * CAM_DIST;
    vec3 forward = normalize(-camPos);
    vec3 right = normalize(cross(forward, vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(right, forward);
    vec3 startDir = normalize(forward + (right * p.x + up * p.y) * VIEW);

    vec3 rayDir = startDir;
    vec3 rayPos = camPos;
    float captured = 0.0;
    // Up to 3 disk crossings (direct image + lensed images), shaded after the march:
    // keeping the loop free of noise calls keeps shader compilation fast on every GPU
    vec3 hitPos[3];
    vec3 hitDir[3];
    int hits = 0;
    float closest = CAM_DIST; // closest approach to the hole (how strongly the ray was lensed)
    vec3 glow = vec3(0.0);    // light scattered by the hot gas around the disk plane
    float torus = 0.0;        // warm dust of a quasar's torus

    // Rays that pass far from the hole (the jets and the halo out there are analytic):
    // no march at all - the quad is wide, and most of its pixels are empty space
    float impact = length(cross(camPos, startDir));
    bool far = impact > max(uDiskOut * 1.25, uRs * 6.0) + uTorus * uDiskOut * 0.6;
    for (int i = 0; i < uSteps; i++) {
      if (far) { closest = impact; break; }
      float r = length(rayPos);
      closest = min(closest, r);
      if (r < uRs * 1.01) { captured = 1.0; break; }
      if (r > CAM_DIST * 1.25 && dot(rayPos, rayDir) > 0.0) break;

      // Adaptive step: small near the hole, large far away - and longer when the quality
      // preset allows fewer steps, so every ray still reaches the hole (coarser, never cut)
      float h = clamp(r * 0.08, 0.04, 1.4) * uStepScale;
      rayDir = normalize(rayDir - rayPos / r * (uRs / (r * r)) * h * LENSING);
      vec3 prevPos = rayPos;
      rayPos += rayDir * h;

      float rxz = length(rayPos.xz);
      float density = exp(-abs(rayPos.y) * 1.8)
        * smoothstep(uDiskIn * 0.85, uDiskIn * 1.25, rxz)
        * (1.0 - smoothstep(uDiskOut * 0.45, uDiskOut * 1.05, rxz))
        * pow(uDiskIn / max(rxz, uDiskIn), 1.6);
      glow += mix(vec3(1.0, 0.9, 0.7), vec3(1.0, 0.55, 0.18), smoothstep(uDiskIn, uDiskIn * 2.4, rxz)) * density * h;
      if (uTorus > 0.0) {
        float ring = (rxz - uDiskOut * 1.15) / (uDiskOut * 0.32);
        torus += exp(-ring * ring - abs(rayPos.y) * 0.45) * h;
      }

      // Crossed the disk plane: exact hit point by interpolation
      if (prevPos.y * rayPos.y < 0.0) {
        vec3 hit = mix(prevPos, rayPos, prevPos.y / (prevPos.y - rayPos.y));
        float hitR = length(hit.xz);
        if (hitR > uDiskIn && hitR < uDiskOut) {
          hitPos[hits] = hit;
          hitDir[hits] = rayDir;
          hits++;
          if (hits > 2) break;
        }
      }
    }

    // Front-to-back compositing of the disk crossings. A loop with a dynamic bound: the
    // (large) disk shading is compiled once instead of three times, which keeps the
    // shader compiling in a moment on Direct3D (Windows) and Metal (Apple) as well
    vec3 color = vec3(0.0);
    float alpha = 0.0;
    for (int k = 0; k < hits; k++) {
      vec4 disk = accretionDisk(hitPos[k], hitDir[k]);
      color += disk.rgb * (1.0 - alpha);
      alpha += (1.0 - alpha) * disk.a;
    }

    // Background: escaped rays sample the stars with their bent direction (lensing)
    vec3 background = vec3(0.0);
    float backgroundAlpha = 1.0;
    if (captured < 0.5) {
      float bend = acos(clamp(dot(startDir, rayDir), -1.0, 1.0));
      float swirl = uTime * 0.05 * smoothstep(0.1, 1.5, bend); // stars dragged around the hole
      float c = cos(swirl);
      float s = sin(swirl);
      vec3 dir = vec3(c * rayDir.x - s * rayDir.z, rayDir.y, s * rayDir.x + c * rayDir.z);
      // Only the strongly lensed ring around the shadow replaces the real sky:
      // further out the quad is transparent, so there is no dark halo around the hole
      float lensing = 1.0 - smoothstep(uRs * 2.6, uRs * 5.0, closest);
      background = starField(dir) * smoothstep(0.1, 0.6, bend) * (0.4 + lensing);
      backgroundAlpha = lensing * 0.9;
    }

    color += background * (1.0 - alpha);
    color += glow * uGlow * uTint * (1.0 - alpha * 0.5);
    // Photon ring: light that orbited the hole before escaping, a thin bright circle hugging
    // the shadow (as in NASA's visualizations and the EHT images)
    if (captured < 0.5) {
      float photon = (closest - uRs * 1.55) / (uRs * 0.09);
      color += vec3(1.0, 0.86, 0.66) * uTint * exp(-photon * photon) * 0.55 * (1.0 - alpha * 0.6);
    }

    // Quasars: an orange glow of hot dust around the disk and a halo of light around it all.
    // Pure added light (no opacity): the stars behind stay visible, the quad has no edge,
    // and the shadow stays dark
    float outside = 1.0 - captured;
    float edge = 1.0 - smoothstep(0.3, 0.62, rho);
    color += vec3(1.0, 0.5, 0.22) * torus * uTorus * 0.022 * edge * outside * (1.0 - alpha * 0.4);
    color += vec3(0.82, 0.88, 1.0) * uHalo * exp(-rho * 7.5) * edge * outside * 0.7;

    // Jets, after Hubble's and the EHT's images of M87: launched from right next to the
    // hole, narrow at the base and opening like a paraboloid (width ∝ √height), brighter
    // along their edges (limb brightening), made of knots - shocks travelling out in the
    // plasma - and turbulent filaments twisting along a helical magnetic field, wrapped in a
    // faint sheath. The approaching jet is boosted, the receding one dimmed (Doppler), and
    // both fade into space long before the edge of the quad.
    // Computed analytically where the ray passes closest to the axis: a continuous beam,
    // free of the sampling gaps a coarse march would leave far from the hole
    float jet = 0.0;
    float sheath = 0.0;
    float jetHeight = 0.0;
    if (uJet > 0.0) {
      vec2 dxz = startDir.xz;
      float across = max(dot(dxz, dxz), 1e-4);
      float t = -dot(camPos.xz, dxz) / across;
      vec3 nearest = camPos + startDir * t;
      float height = abs(nearest.y);
      jetHeight = height;
      float width = uJetWidth * (0.16 + 0.3 * sqrt(height));
      float axis = length(nearest.xz);
      float x = axis / width;
      // Limb-brightened profile: the edges of the beam glow more than its spine
      float profile = exp(-x * x) * (0.45 + 0.55 * smoothstep(0.15, 0.85, x)) * width * 1.77 / sqrt(across);
      float outer = exp(-x * x / 6.0) * width * 4.3 / sqrt(across);
      // Knots at irregular intervals, each its own brightness, all moving outwards
      float travel = height * 0.42 - uTime * 0.9;
      float knots = 0.42 + 0.58 * smoothstep(0.42, 0.95, noise3(vec3(travel, uSeed, uSeed * 0.5)));
      float swirl = angleOf(nearest.z, nearest.x);
      float threads = 0.55 + 0.45 * noise3(vec3(height * 0.55 - uTime * 0.9, swirl * 1.6 + height * 0.25, uSeed));
      float helix = 0.78 + 0.22 * sin(height * 0.7 + swirl * 2.0 - uTime * 1.3);
      // Born at a few horizon radii, fading with height, gone well inside the quad
      float reach = exp(-height / uJetLength) * (1.0 - smoothstep(0.6, 0.92, rho));
      float base = smoothstep(uRs * 1.4, uRs * 4.0, height) * reach
        * (nearest.y > 0.0 ? 1.0 : uCounterJet) * step(0.0, t);
      jet = profile * knots * threads * helix * base;
      sheath = outer * base * (0.7 + 0.3 * threads);
    }
    // White-blue at the base, then blue synchrotron light, violet far out
    vec3 jetLight = mix(vec3(0.88, 0.94, 1.0), vec3(0.45, 0.62, 1.0), smoothstep(1.5, 8.0, jetHeight));
    jetLight = mix(jetLight, vec3(0.6, 0.45, 1.0), smoothstep(8.0, 18.0, jetHeight));
    color += (jetLight * jet * 0.55 + vec3(0.45, 0.42, 1.0) * sheath * 0.06) * uJet * (1.0 - alpha * 0.8);
    alpha = max(alpha, clamp((jet * 0.6 + sheath * 0.05) * uJet, 0.0, 0.85));

    // ACES filmic tone mapping (as in the demo), then gamma
    color = clamp((color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14), 0.0, 1.0);
    color = pow(color, vec3(1.0 / 2.2)) * uIntensity;

    float fade = 1.0 - smoothstep(0.9, 1.0, rho); // soft edge of the quad (nothing reaches it)
    float outAlpha = (alpha + (1.0 - alpha) * backgroundAlpha) * fade;
    gl_FragColor = vec4(color * fade, outAlpha);     // premultiplied
  }
`;

/** How much wider the quad is than the black hole's own frame (see VIEW in the shader) */
const QUAD_SCALE = 1.6;

export type BlackHoleProfile = {
  /** Event horizon radius: the size of the shadow (the camera stays at the same distance) */
  rs: number;
  diskIn: number;
  diskOut: number;
  /** Hottest colour reached (K): ~6000 orange-gold, ~9000 white, 15000+ blue-white */
  maxTemperature: number;
  falloff: number;
  brightness: number;
  sharpness: number;
  rotation: number;
  inflow: number;
  knots: number;
  jet: number;
  counterJet: number;
  glow: number;
  torus?: number;
  halo?: number;
  /** Jets: how far they reach (scene units) and how open they are (1 = M87-like) */
  jetLength?: number;
  jetWidth?: number;
  /** Size of the clumps of gas in the disk (1 = default; higher = finer, more particles) */
  grain?: number;
  tint: readonly [number, number, number];
  intensity: number;
};

/** After the real black holes (EHT images, X-ray and radio observations) */
export const BLACK_HOLE_PROFILES = {
  // Sagittarius A* (EHT 2022): a thick, puffy orange ring with three bright knots, a
  // relatively large and less round shadow, gas that varies within minutes, no jet
  sgrA: {
    rs: 0.95,
    diskIn: 3.6,
    diskOut: 12,
    maxTemperature: 4600,
    falloff: 1.8,
    brightness: 3.2,
    sharpness: 4.6,
    rotation: 1.6,
    inflow: 0.55,
    knots: 3,
    jet: 0,
    counterJet: 0,
    glow: 0.1,
    grain: 0.8,
    tint: [1, 0.66, 0.4],
    intensity: 0.92,
  },
  // M87* (EHT 2019): a continuous golden-orange ring, brighter on one side (beaming),
  // and the famous relativistic jet, 5000 light-years long (its counter-jet barely shows)
  m87: {
    rs: 0.85,
    diskIn: 4.1,
    diskOut: 16,
    maxTemperature: 7200,
    falloff: 2.6,
    brightness: 5,
    sharpness: 6.6,
    rotation: 1.1,
    inflow: 0.35,
    knots: 0,
    jet: 1,
    counterJet: 0.12,
    glow: 0.07,
    jetLength: 9,
    jetWidth: 1,
    grain: 1.15,
    tint: [1, 0.93, 0.8],
    intensity: 0.92,
  },
  // TON 618: one of the most massive known (~40-66 billion suns), a hyperluminous quasar
  // (NASA / ESO quasar illustrations): a blinding white-blue disk and halo, an orange torus
  // of hot dust around it, and twin relativistic jets
  ton618: {
    rs: 0.78,
    diskIn: 4.2,
    diskOut: 13,
    maxTemperature: 14000,
    falloff: 1.9,
    brightness: 7.2,
    sharpness: 4.8,
    rotation: 0.9,
    inflow: 0.4,
    knots: 0,
    jet: 1.15,
    counterJet: 0.85,
    glow: 0.22,
    torus: 1,
    halo: 0.32,
    jetLength: 7,
    jetWidth: 1.1,
    grain: 1.4,
    tint: [0.96, 0.95, 1],
    intensity: 0.96,
  },
  // Cygnus X-1: a stellar black hole of about 21 suns, the first ever identified. It pulls
  // gas off its blue supergiant companion into a small, very hot disk (X-ray bright:
  // blue-white), seen more edge-on, with a faint, narrow radio jet
  cygX1: {
    rs: 0.7,
    diskIn: 2.8,
    diskOut: 10.5,
    maxTemperature: 20000,
    falloff: 1.5,
    brightness: 4.2,
    sharpness: 7.5,
    rotation: 2.4,
    inflow: 0.7,
    knots: 0,
    jet: 0.45,
    counterJet: 0.5,
    glow: 0.16,
    jetLength: 5,
    jetWidth: 0.55,
    grain: 1.8,
    tint: [0.86, 0.92, 1],
    intensity: 0.9,
  },
} satisfies Record<string, BlackHoleProfile>;

export const createBlackHole = (
  position: Vector3,
  size: number,
  incline: number,
  steps: number,
  profile: BlackHoleProfile,
): { mesh: Mesh; material: ShaderMaterial } => {
  const material = new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIncline: { value: incline },
      uSpin: { value: Math.random() > 0.5 ? 1 : -1 },
      uSeed: { value: random(0, 50) },
      uIntensity: { value: profile.intensity },
      uRs: { value: profile.rs },
      uDiskIn: { value: profile.diskIn },
      uDiskOut: { value: profile.diskOut },
      uMaxTemperature: { value: profile.maxTemperature },
      uFalloff: { value: profile.falloff },
      uBrightness: { value: profile.brightness },
      uSharpness: { value: profile.sharpness },
      uRotation: { value: profile.rotation },
      uInflow: { value: profile.inflow },
      uKnots: { value: profile.knots },
      uJet: { value: profile.jet },
      uCounterJet: { value: profile.counterJet },
      uGlow: { value: profile.glow },
      uTorus: { value: profile.torus ?? 0 },
      uHalo: { value: profile.halo ?? 0 },
      uTint: { value: new Color(...profile.tint) },
      uJetLength: { value: profile.jetLength ?? 8 },
      uJetWidth: { value: profile.jetWidth ?? 1 },
      uGrain: { value: profile.grain ?? 1 },
      uSteps: { value: steps },
      uStepScale: { value: 80 / steps },
    },
    vertexShader: QUAD_VERTEX,
    fragmentShader: BLACK_HOLE_FRAGMENT,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
  });
  // The quad covers a wider view than the black hole itself (VIEW): scaled up to match,
  // so the hole keeps its size and its disk and jets are never cut at the sides
  const mesh = new Mesh(
    new PlaneGeometry(size * QUAD_SCALE, size * QUAD_SCALE),
    material,
  );
  mesh.renderOrder = 2;
  mesh.position.copy(position);
  mesh.lookAt(0, 0, 0);
  mesh.rotateZ(random(-0.35, 0.35));
  return { mesh, material };
};

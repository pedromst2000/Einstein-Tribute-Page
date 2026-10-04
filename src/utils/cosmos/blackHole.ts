import { Mesh, PlaneGeometry, ShaderMaterial, type Vector3 } from "three";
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
 */
const BLACK_HOLE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uIncline;
  uniform float uSpin;
  uniform float uSeed;
  uniform float uIntensity;
  varying vec2 vUv;

  const float RS = 0.8;            // event horizon (mass 0.4)
  const float DISK_IN = 4.1;
  const float DISK_OUT = 14.5;
  const float CAM_DIST = 20.6;
  const float VIEW = 0.85;         // half field of view covered by the quad
  const float LENSING = 2.4;
  const float PEAK_TEMPERATURE = 30000.0;
  const float MAX_TEMPERATURE = 9000.0;  // white-hot, without turning blue
  const float TEMPERATURE_FALLOFF = 2.8; // white inside, yellow-orange, red only at the rim
  const float BRIGHTNESS = 5.0;
  const float SHARPNESS = 7.4;
  const float ROTATION = 1.2;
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
    float norm = clamp((r - DISK_IN) / (DISK_OUT - DISK_IN), 0.0, 1.0);
    float edge = smoothstep(0.0, 0.18, norm) * smoothstep(1.0, 0.5, norm);

    // T(r) = T_peak (r_in / r)^alpha
    vec3 color = blackbody(min(PEAK_TEMPERATURE * pow(DISK_IN / r, TEMPERATURE_FALLOFF), MAX_TEMPERATURE));

    // Doppler beaming D = 1 / (1 - beta cos theta), brightness proportional to D³
    vec3 velocity = vec3(-sin(angle), 0.0, cos(angle)) * uSpin;
    float beta = 0.3 / sqrt(r / DISK_IN);
    float doppler = 1.0 / (1.0 - beta * dot(velocity, rayDir));
    color *= clamp(pow(doppler, 3.0), 0.1, 5.0);

    // Keplerian rotation (omega proportional to r^-1.5) with a cyclic crossfade
    float t = mod(uTime, CYCLE);
    float omega = uSpin * ROTATION / pow(r, 1.5);
    float a1 = angle + t * omega;
    float a2 = angle + (t + CYCLE) * omega;
    float stretch = 1.0 / 0.75;
    float n1 = turbulence(vec3(r * 2.3, cos(a1) * stretch, sin(a1) * stretch) + uSeed);
    float n2 = turbulence(vec3(r * 2.3, cos(a2) * stretch, sin(a2) * stretch) + uSeed);
    float rings = pow(clamp(mix(n2, n1, t / CYCLE), 0.0, 1.0), SHARPNESS);
    // Fine grain: the streaks break into countless particles of hot matter
    float grain = noise3(vec3(r * 14.0, cos(a1) * 9.0, sin(a1) * 9.0) + uSeed);
    rings *= 0.65 + 0.7 * grain;

    float opacity = clamp(rings * edge, 0.0, 1.0);
    return vec4(color * BRIGHTNESS * opacity, opacity);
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
    vec3 hit0 = vec3(0.0); vec3 dir0 = vec3(0.0);
    vec3 hit1 = vec3(0.0); vec3 dir1 = vec3(0.0);
    vec3 hit2 = vec3(0.0); vec3 dir2 = vec3(0.0);
    float hits = 0.0;
    float closest = CAM_DIST; // closest approach to the hole (how strongly the ray was lensed)
    vec3 glow = vec3(0.0);    // light scattered by the hot gas around the disk plane

    for (int i = 0; i < STEPS; i++) {
      float r = length(rayPos);
      closest = min(closest, r);
      if (r < RS * 1.01) { captured = 1.0; break; }
      if (r > CAM_DIST * 1.25 && dot(rayPos, rayDir) > 0.0) break;

      // Adaptive step: small near the hole, large far away
      float h = clamp(r * 0.08, 0.04, 1.4);
      rayDir = normalize(rayDir - rayPos / r * (RS / (r * r)) * h * LENSING);
      vec3 prevPos = rayPos;
      rayPos += rayDir * h;

      float rxz = length(rayPos.xz);
      float density = exp(-abs(rayPos.y) * 1.8)
        * smoothstep(DISK_IN * 0.85, DISK_IN * 1.25, rxz)
        * (1.0 - smoothstep(DISK_OUT * 0.45, DISK_OUT * 1.05, rxz))
        * pow(DISK_IN / max(rxz, DISK_IN), 1.6);
      glow += mix(vec3(1.0, 0.9, 0.7), vec3(1.0, 0.55, 0.18), smoothstep(DISK_IN, DISK_IN * 2.4, rxz)) * density * h;

      // Crossed the disk plane: exact hit point by interpolation
      if (prevPos.y * rayPos.y < 0.0) {
        vec3 hit = mix(prevPos, rayPos, prevPos.y / (prevPos.y - rayPos.y));
        float hitR = length(hit.xz);
        if (hitR > DISK_IN && hitR < DISK_OUT) {
          if (hits < 0.5) { hit0 = hit; dir0 = rayDir; }
          else if (hits < 1.5) { hit1 = hit; dir1 = rayDir; }
          else { hit2 = hit; dir2 = rayDir; }
          hits += 1.0;
          if (hits > 2.5) break;
        }
      }
    }

    // Front-to-back compositing of the disk crossings
    vec3 color = vec3(0.0);
    float alpha = 0.0;
    if (hits > 0.5) {
      vec4 disk = accretionDisk(hit0, dir0);
      color += disk.rgb;
      alpha = disk.a;
    }
    if (hits > 1.5) {
      vec4 disk = accretionDisk(hit1, dir1);
      color += disk.rgb * (1.0 - alpha);
      alpha += (1.0 - alpha) * disk.a;
    }
    if (hits > 2.5) {
      vec4 disk = accretionDisk(hit2, dir2);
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
      float lensing = 1.0 - smoothstep(RS * 2.6, RS * 5.0, closest);
      background = starField(dir) * smoothstep(0.1, 0.6, bend) * (0.4 + lensing);
      backgroundAlpha = lensing * 0.9;
    }

    color += background * (1.0 - alpha);
    color += glow * 0.06 * (1.0 - alpha * 0.5);

    // ACES filmic tone mapping (as in the demo), then gamma
    color = clamp((color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14), 0.0, 1.0);
    color = pow(color, vec3(1.0 / 2.2)) * uIntensity;

    float fade = 1.0 - smoothstep(0.82, 1.0, rho); // soft edge of the quad
    float outAlpha = (alpha + (1.0 - alpha) * backgroundAlpha) * fade;
    gl_FragColor = vec4(color * fade, outAlpha);     // premultiplied
  }
`;

export const createBlackHole = (
  position: Vector3,
  size: number,
  incline: number,
  steps: number,
): { mesh: Mesh; material: ShaderMaterial } => {
  const material = new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIncline: { value: incline },
      uSpin: { value: Math.random() > 0.5 ? 1 : -1 },
      uSeed: { value: random(0, 50) },
      uIntensity: { value: 0.9 },
    },
    defines: { STEPS: steps },
    vertexShader: QUAD_VERTEX,
    fragmentShader: BLACK_HOLE_FRAGMENT,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
  });
  const mesh = new Mesh(new PlaneGeometry(size, size), material);
  mesh.renderOrder = 2;
  mesh.position.copy(position);
  mesh.lookAt(0, 0, 0);
  mesh.rotateZ(random(-0.35, 0.35));
  return { mesh, material };
};

import {
  BackSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";
import {
  LIGHT_BLENDING,
  NOISE_GLSL,
  QUAD_VERTEX,
  SKY_RADIUS,
  random,
  skyPoint,
} from "./shared";

/**
 * Nebulae across the sky, after the natural colours and shapes of real ones (Hubble, JWST
 * and amateur narrowband images):
 * - emission nebulae (H II regions: Orion, the Lagoon, the Eagle, Carina): deep pink-red
 *   hydrogen-alpha clouds, a teal core where hot young stars doubly ionise oxygen (OIII),
 *   dark lanes and pillars of dust, and bright ionisation fronts along their edges;
 * - reflection nebulae (the Pleiades, the Witch Head): blue starlight scattered by dust,
 *   in fine, combed streaks;
 * - supernova remnants (the Veil, the Crab): a broken shell of thin filaments, teal OIII
 *   on the outside and red H-alpha behind it;
 * - planetary nebulae (the Ring, the Helix): a red shell around a teal-blue core and its
 *   white dwarf.
 * Each one has its own orientation, elongation and brightness, and an irregular edge
 * (domain-warped noise), so no two look alike.
 *
 * Painted ONCE on the GPU into an equirectangular texture (its size follows the quality
 * settings), then sampled by a sky sphere: no cost per frame. Kept subtle behind the text.
 */
const BAKE_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  ${NOISE_GLSL}

  uniform vec3 uCentres[NEBULAE];
  uniform vec4 uShapes[NEBULAE]; // x: size (rad), y: seed, z: kind, w: brightness
  uniform vec2 uForms[NEBULAE];  // x: orientation (rad), y: elongation (>= 1)
  // Loop counts as uniforms, not constants: Direct3D (Chrome / Edge on Windows) unrolls
  // constant loops - 11 nebulae x a dozen noise sums, seconds of compiling during which
  // the page is frozen. Kept as real loops, the shader compiles in a moment everywhere
  uniform int uCount;
  uniform int uOctaves;

  float fbm(vec3 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < uOctaves; i++) {
      value += amplitude * noise3(p);
      p = p * 2.03 + vec3(1.7, 9.2, 4.1);
      amplitude *= 0.5;
    }
    return value;
  }

  /* Thin bright filaments: the crests of the noise */
  float filaments(vec3 p, float sharpness) {
    return pow(1.0 - abs(2.0 * fbm(p) - 1.0), sharpness);
  }

  void main() {
    float lon = (vUv.x - 0.5) * 6.2831853;
    float lat = (vUv.y - 0.5) * 3.1415927;
    // World direction of this texel on the sky sphere (three.js SphereGeometry mapping)
    vec3 dir = vec3(cos(lat) * cos(lon), sin(lat), -cos(lat) * sin(lon));

    const vec3 H_ALPHA = vec3(0.95, 0.2, 0.34);
    const vec3 H_ALPHA_DEEP = vec3(0.62, 0.08, 0.22);
    const vec3 S_II = vec3(0.85, 0.32, 0.2);
    const vec3 OIII = vec3(0.18, 0.72, 0.78);
    const vec3 HOT_CORE = vec3(1.0, 0.86, 0.78);
    const vec3 REFLECTION = vec3(0.3, 0.48, 1.0);
    const vec3 REFLECTION_PALE = vec3(0.62, 0.74, 1.0);

    vec3 color = vec3(0.0);
    for (int i = 0; i < uCount; i++) {
      vec4 shape = uShapes[i];
      vec3 centre = uCentres[i];
      float cosAngle = dot(dir, centre);
      if (cosAngle < 0.0) continue;

      // Local plane of the nebula: rotated and stretched, so each has its own form
      vec3 side = normalize(cross(abs(centre.y) > 0.95 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), centre));
      vec3 top = cross(centre, side);
      vec2 local = vec2(dot(dir, side), dot(dir, top)) / shape.x;
      float c = cos(uForms[i].x);
      float s = sin(uForms[i].x);
      local = vec2(c * local.x - s * local.y, s * local.x + c * local.y);
      local.x /= uForms[i].y;
      float r = length(local);
      if (r > 2.6) continue;

      vec3 p = vec3(local * 2.4, shape.y);
      // Irregular outline: the edge itself is pushed in and out by the noise
      vec3 warp = vec3(fbm(p * 0.7), fbm(p * 0.7 + 5.2), fbm(p * 0.7 + 9.7));
      float edge = r * (0.75 + 0.6 * warp.z);
      float mask = exp(-edge * edge * 1.5);
      if (mask < 0.003) continue;
      float clouds = fbm(p + warp * 2.6);
      float kind = shape.z;
      vec3 light = vec3(0.0);

      if (kind < 0.5) {
        // Emission nebula (H II region)
        float density = pow(smoothstep(0.22, 0.85, clouds), 1.4);
        float core = exp(-r * r * 3.2);
        float dust = fbm(p * 1.9 + warp * 1.8 + 7.0);
        // Dark lanes and pillars: they dim the glow, never punch holes in it
        float lanes = smoothstep(0.54, 0.74, dust);
        // Ionisation fronts: soft bright rims where the clouds meet the dust
        float front = smoothstep(0.46, 0.54, dust) * (1.0 - smoothstep(0.54, 0.62, dust));
        float wisps = filaments(p * 1.6 + warp * 3.0, 7.0);
        vec3 tint = mix(H_ALPHA_DEEP, H_ALPHA, density);
        tint = mix(tint, S_II, smoothstep(0.55, 0.9, warp.x) * 0.3);
        // The hot centre: OIII teal blended into the red, never a grey patch
        tint = mix(tint, OIII, smoothstep(0.45, 0.95, core) * smoothstep(0.35, 0.75, warp.y) * 0.6);
        light = tint * (density * 0.95 + wisps * density * 0.32 + 0.06) * (1.0 - 0.55 * lanes);
        // A wide, soft glow of hydrogen around the cloud: visible, never grainy
        light += H_ALPHA * exp(-edge * edge * 0.9) * 0.16;
        light += mix(H_ALPHA, HOT_CORE, core * 0.6) * front * density * (0.35 + core * 0.5);
        light += HOT_CORE * pow(core, 4.0) * density * 0.25;
      } else if (kind < 1.5) {
        // Reflection nebula: blue streaks combed in one direction, brighter near the star
        vec3 q = vec3(local.x * 1.3, local.y * 3.4, shape.y) + warp * 1.8;
        float streaks = fbm(q);
        float glow = exp(-r * r * 2.4);
        vec3 tint = mix(REFLECTION, REFLECTION_PALE, glow);
        light = tint * (smoothstep(0.3, 0.85, streaks) * 0.75 + glow * 0.35) * (0.6 + 0.4 * clouds);
      } else if (kind < 2.5) {
        // Supernova remnant: a broken shell of filaments (teal outside, red inside)
        float shell = exp(-sq((edge - 0.85) / 0.22));
        float threads = filaments(p * 2.2 + warp * 2.0, 10.0);
        float broken = smoothstep(0.3, 0.6, fbm(p * 0.9 + 3.0));
        float outside = smoothstep(0.7, 1.0, edge);
        light = mix(H_ALPHA, OIII, outside) * shell * threads * broken * 2.2;
        light += H_ALPHA_DEEP * shell * clouds * 0.18;
        mask = 1.0;
      } else {
        // Planetary nebula: red shell, teal-blue core, a white dwarf at the centre
        // (a thick, clumpy shell fading into a faint outer halo, like JWST's Ring Nebula)
        float clumps = 0.55 + 0.9 * smoothstep(0.3, 0.8, clouds);
        float shell = exp(-sq((edge - 0.6) / 0.24));
        float halo = exp(-sq((edge - 0.95) / 0.35)) * 0.25;
        float inner = exp(-sq(edge / 0.5));
        float dwarf = exp(-r * r * 900.0);
        light = mix(H_ALPHA_DEEP, H_ALPHA, clumps * 0.6) * (shell * clumps + halo) * 1.1;
        light += mix(OIII, REFLECTION, 0.3) * inner * (0.45 + 0.4 * clouds);
        light += vec3(0.9, 0.95, 1.0) * dwarf * 1.6;
        mask = 1.0;
      }
      color += light * mask * shape.w;
    }

    // A barely visible violet-blue veil over the whole sky, so it is never flat black
    float veil = fbm(dir * 1.6 + 3.0);
    color += mix(vec3(0.16, 0.12, 0.34), vec3(0.08, 0.16, 0.3), veil) * smoothstep(0.4, 0.8, veil) * 0.3;

    gl_FragColor = vec4(color, 1.0);
  }
`;

const SKY_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uIntensity;
  varying vec2 vUv;

  void main() {
    gl_FragColor = vec4(texture2D(uMap, vUv).rgb * uIntensity, 1.0);
  }
`;

type Kind = 0 | 1 | 2 | 3; // emission, reflection, supernova remnant, planetary

/**
 * [yaw, pitch, size (rad), kind, brightness]: spread around the whole sky, a few large
 * and faint, many smaller - never two crowded together, so the sky stays calm behind the text
 */
const NEBULAE: [number, number, number, Kind, number][] = [
  [0.55, 0.12, 0.3, 0, 1], // Orion
  [5.05, -0.36, 0.24, 0, 0.9], // Lagoon & Trifid
  [2.2, -0.55, 0.3, 0, 0.8], // Carina
  [3.0, -0.15, 0.17, 0, 0.75], // the Eagle and its pillars
  [1.85, -0.2, 0.14, 0, 0.7], // the Rosette
  [4.15, 0.62, 0.2, 0, 0.7], // North America & Pelican
  [0.2, 0.52, 0.18, 1, 0.85], // Pleiades haze
  [1.45, 0.3, 0.16, 1, 0.7], // Witch Head
  [3.6, 0.42, 0.18, 2, 0.8], // the Veil
  [2.75, 0.75, 0.05, 3, 0.85], // the Ring
  [4.9, -0.75, 0.065, 3, 0.8], // the Helix
];

export type Nebulae = {
  mesh: Mesh;
  /** 1 = normal view; fades out while zoomed in */
  setVisibility: (amount: number) => void;
  dispose: () => void;
};

export const createNebulae = async (
  renderer: WebGLRenderer,
  width: number,
): Promise<Nebulae> => {
  // Mipmaps: seen small on screen, the clouds stay smooth instead of shimmering into
  // grain; the texture wraps around, so there is no seam where the sky closes
  const target = new WebGLRenderTarget(width, width / 2, {
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
    wrapS: RepeatWrapping,
    depthBuffer: false,
  });

  const bakeScene = new Scene();
  const bakeMaterial = new ShaderMaterial({
    // Finer detail on bigger textures (more octaves are only worth it there)
    // Few octaves: soft clouds rather than fine grain
    defines: { NEBULAE: NEBULAE.length },
    uniforms: {
      uCount: { value: NEBULAE.length },
      uOctaves: { value: width >= 2048 ? 5 : 4 },
      uCentres: {
        value: NEBULAE.flatMap(([yaw, pitch]) =>
          skyPoint(yaw, pitch, 1).toArray(),
        ),
      },
      uShapes: {
        value: NEBULAE.flatMap(([, , size, kind, brightness], index) => [
          size,
          index * 13.7 + random(0, 40),
          kind,
          brightness * random(0.85, 1.1),
        ]),
      },
      uForms: {
        value: NEBULAE.flatMap(([, , , kind]) => [
          random(0, Math.PI),
          // Emission and reflection clouds are elongated; shells stay round
          kind < 2 ? random(1, 1.9) : random(1, 1.15),
        ]),
      },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
    `,
    fragmentShader: BAKE_FRAGMENT,
    depthTest: false,
    depthWrite: false,
  });
  const bakeQuad = new Mesh(new PlaneGeometry(2, 2), bakeMaterial);
  bakeQuad.frustumCulled = false;
  bakeScene.add(bakeQuad);
  const bakeCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  // Its shader is compiled in the background first: compiled on the spot, it would
  // freeze the page (seconds on a phone or behind another compile)
  await renderer.compileAsync(bakeScene, bakeCamera).catch(() => undefined);
  const previous = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.render(bakeScene, bakeCamera);
  renderer.setRenderTarget(previous);
  bakeQuad.geometry.dispose();
  bakeMaterial.dispose();

  const material = new ShaderMaterial({
    uniforms: {
      uMap: { value: target.texture },
      uIntensity: { value: 0 },
    },
    vertexShader: QUAD_VERTEX,
    fragmentShader: SKY_FRAGMENT,
    side: BackSide,
    transparent: true,
    depthWrite: false,
    ...LIGHT_BLENDING,
  });
  const mesh = new Mesh(
    new SphereGeometry(SKY_RADIUS * 1.25, 64, 32),
    material,
  );
  mesh.renderOrder = -2; // behind the Milky Way band

  // Subtle: colour you notice, never a texture that fights with the text
  const intensity = 0.17;
  material.uniforms.uIntensity.value = intensity;

  return {
    mesh,
    setVisibility: (amount) => {
      material.uniforms.uIntensity.value = intensity * amount;
    },
    dispose: () => {
      target.dispose();
      mesh.geometry.dispose();
      material.dispose();
    },
  };
};

import {
  BackSide,
  Euler,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  RepeatWrapping,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";
import { LIGHT_BLENDING, NOISE_GLSL, QUAD_VERTEX, SKY_RADIUS } from "./shared";

/**
 * The Milky Way seen from inside: a glowing band along the galactic plane with the warm
 * galactic centre (Sagittarius), dark dust rifts (like the Great Rift) and a grain of
 * unresolved stars. Painted ONCE on the GPU into an equirectangular texture, then simply
 * sampled by a sky sphere - no cost per frame.
 */
const BAKE_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  ${NOISE_GLSL}
  // A uniform loop count (5): kept as a real loop, not unrolled, it compiles fast on
  // Direct3D (Windows) too - see the nebulae
  uniform int uOctaves;

  float fbm5(vec3 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < uOctaves; i++) {
      value += amplitude * noise3(p);
      p *= 2.03;
      amplitude *= 0.5;
    }
    return value;
  }

  void main() {
    float lon = (vUv.x - 0.5) * 6.2831853;   // 0 = galactic centre
    float lat = (vUv.y - 0.5) * 3.1415927;
    // Periodic in longitude (no seam)
    vec3 ring = vec3(cos(lon), sin(lon), 0.0);

    float clouds = fbm5(vec3(ring.xy * 3.0, lat * 10.0));
    float band = exp(-sq(lat / (0.1 + 0.05 * clouds)));
    float halo = exp(-sq(lat / 0.32)) * 0.22;
    float bulge = exp(-(sq(lon / 0.55) + sq(lat / 0.16)));

    float light = (band * (0.35 + 0.95 * clouds) + halo * clouds) * (0.6 + 1.1 * bulge) + bulge * 0.55;

    // Dark dust rifts hugging the plane
    // (only mildly stretched along the plane and domain-warped: soft, ragged lanes, never
    // the rectangular blocks a strongly stretched value noise would draw)
    vec3 q = vec3(ring.xy * 6.0, lat * 18.0) + 11.0;
    q += vec3(fbm5(q * 0.7), fbm5(q * 0.7 + 4.3), 0.0) * 1.6;
    float rift = smoothstep(0.44, 0.72, fbm5(q));
    light *= 1.0 - 0.75 * rift * exp(-sq((lat - 0.012) / 0.055));

    // Grain of unresolved stars, denser in the band
    float grain = pow(hash21(floor(vUv * vec2(2048.0, 1024.0))), 40.0) * band * 0.35;

    vec3 color = mix(vec3(0.62, 0.7, 1.0), vec3(1.0, 0.8, 0.58), clamp(bulge * 1.2 + 0.12, 0.0, 1.0));
    gl_FragColor = vec4(color * light + vec3(grain), 1.0);
  }
`;

const SKY_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uIntensity;
  varying vec2 vUv;

  void main() {
    vec3 color = texture2D(uMap, vUv).rgb * uIntensity;
    gl_FragColor = vec4(color, 1.0);
  }
`;

export type MilkyWay = {
  mesh: Mesh;
  /** 1 = normal view; fades out while zoomed in (a band of light is not a close-up object) */
  setVisibility: (amount: number) => void;
  dispose: () => void;
};

export const createMilkyWay = async (
  renderer: WebGLRenderer,
  width: number,
  lowPower: boolean,
): Promise<MilkyWay> => {
  // Mipmaps (smooth, never grainy when small on screen) and no seam where the sky closes
  const target = new WebGLRenderTarget(width, width / 2, {
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
    wrapS: RepeatWrapping,
    depthBuffer: false,
  });

  // Bake once
  const bakeScene = new Scene();
  const bakeMaterial = new ShaderMaterial({
    uniforms: { uOctaves: { value: 5 } },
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
  const mesh = new Mesh(new SphereGeometry(SKY_RADIUS * 1.2, 64, 32), material);
  mesh.renderOrder = -1; // the farthest layer
  // Same tilt as the star-dust band: the galactic plane crosses the sky at an angle
  mesh.rotation.copy(GALACTIC_ROTATION);

  const intensity = lowPower ? 0.18 : 0.2;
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

/* ------------------------------------------------ the galactic centre (zoomable) */

/** Orientation of the galactic plane on the sky (shared by the band texture and the core) */
export const GALACTIC_ROTATION = new Euler(0.45, 0, 0.35);

/** Direction of the galactic centre (Sagittarius) on the sky */
export const GALACTIC_CENTRE = new Vector3(1, 0, 0).applyEuler(
  GALACTIC_ROTATION,
);

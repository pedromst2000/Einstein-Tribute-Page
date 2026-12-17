import {
  Mesh,
  NoBlending,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type Camera,
  type WebGLRenderer,
} from "three";
import { GRAVITATIONAL_WAVE_EVENT } from "./events";
import { SAFE_MATH_GLSL } from "./shared";

const DURATION = 5.5; // seconds

/**
 * Gravitational wave: two black holes merge (a brief flash) and a ripple of spacetime
 * sweeps across the whole sky, stretching and squeezing it in the quadrupole pattern
 * Einstein predicted in 1916 (first detected by LIGO in 2015).
 * Only while a wave is running is the scene rendered into a texture and distorted.
 */
const RIPPLE_FRAGMENT = /* glsl */ `
  ${SAFE_MATH_GLSL}
  uniform sampler2D uScene;
  uniform vec2 uCenter;
  uniform float uAspect;
  uniform float uRadius;
  uniform float uStrength;
  uniform float uFlash;
  varying vec2 vUv;

  void main() {
    vec2 d = vUv - uCenter;
    d.x *= uAspect;
    float dist = length(d);
    vec2 dir = dist > 0.0001 ? d / dist : vec2(0.0);
    float angle = angleOf(d.y, d.x);

    // Wave packet around the expanding front, quadrupolar (stretch one axis, squeeze the other)
    float x = dist - uRadius;
    float packet = exp(-x * x * 70.0);
    float wave = sin(x * 55.0) * packet * (0.65 + 0.35 * cos(2.0 * angle));
    vec2 offset = dir * wave * uStrength;
    offset.x /= uAspect;

    vec4 color = texture2D(uScene, vUv + offset);
    // Faint shimmer on the crest + the merger flash
    float crest = max(wave, 0.0) * uStrength * 9.0;
    float flash = exp(-dist * dist * 260.0) * uFlash;
    color.rgb += vec3(0.6, 0.68, 1.0) * crest + vec3(1.0, 0.92, 0.8) * flash;
    color.a = max(color.a, min(1.0, crest + flash));
    gl_FragColor = color;
  }
`;

export class GravitationalWave {
  private readonly target = new WebGLRenderTarget(1, 1, { depthBuffer: true });
  private readonly material: ShaderMaterial;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly size = new Vector2();
  private readonly renderer: WebGLRenderer;
  private age = -1;

  constructor(renderer: WebGLRenderer) {
    this.renderer = renderer;
    this.material = new ShaderMaterial({
      uniforms: {
        uScene: { value: this.target.texture },
        uCenter: { value: new Vector2(0.5, 0.5) },
        uAspect: { value: 1 },
        uRadius: { value: 0 },
        uStrength: { value: 0 },
        uFlash: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
      `,
      fragmentShader: RIPPLE_FRAGMENT,
      blending: NoBlending,
      depthTest: false,
      depthWrite: false,
    });
    const quad = new Mesh(new PlaneGeometry(2, 2), this.material);
    quad.frustumCulled = false;
    this.scene.add(quad);
  }

  get active(): boolean {
    return this.age >= 0;
  }

  /** Starts a wave centred on a screen point (0..1, origin bottom-left) */
  trigger(center: Vector2): void {
    this.renderer.getDrawingBufferSize(this.size);
    if (
      this.target.width !== this.size.x ||
      this.target.height !== this.size.y
    ) {
      this.target.setSize(this.size.x, this.size.y);
    }
    (this.material.uniforms.uCenter.value as Vector2).copy(center);
    this.material.uniforms.uAspect.value = this.size.x / this.size.y;
    this.age = 0;
    window.dispatchEvent(new Event(GRAVITATIONAL_WAVE_EVENT));
  }

  /** Renders the frame through the ripple; returns false when no wave is running */
  render(scene: Scene, camera: Camera, delta: number): boolean {
    if (this.age < 0) return false;
    this.age += delta;
    if (this.age >= DURATION) {
      this.age = -1;
      return false;
    }
    const t = this.age / DURATION;
    const { uniforms } = this.material;
    uniforms.uRadius.value = this.age * 0.42;
    uniforms.uStrength.value =
      0.016 * Math.sin(Math.min(1, t * 6) * Math.PI * 0.5) * (1 - t);
    uniforms.uFlash.value =
      Math.exp(-Math.pow((this.age - 0.25) / 0.18, 2)) * 1.4;

    this.renderer.setRenderTarget(this.target);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.scene, this.camera);
    return true;
  }

  dispose(): void {
    this.target.dispose();
    this.material.dispose();
  }
}

import { NOISE_GLSL } from "./shared";

/** Comet quad: the head sits this far (0..1) from the front edge, leaving room for the coma */
export const COMET_HEAD = 0.14;

/**
 * Comet (camera-facing quad, head at x = 0, tail along +x):
 * a tiny bright nucleus inside a soft green-cyan coma (C₂ gas), a broad curved tail of
 * water vapour and dust with striations, and a narrow blue ion tail with streamers.
 * Every component fades out smoothly before the quad edges (no visible rectangle).
 */
export const COMET_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uFade;
  uniform float uLength;
  uniform float uWidth;
  uniform float uBend;
  uniform float uSeed;
  varying vec2 vUv;

  ${NOISE_GLSL}

  void main() {
    float x = vUv.x - ${COMET_HEAD.toFixed(2)};   // along the tail (0 = head, < 0 = ahead of it)
    float y = (vUv.y - 0.5) * 2.0;                   // across (-1..1)
    vec2 world = vec2(x * uLength, y * uWidth * 0.5);
    float tail = max(x, 0.0);

    // Nucleus: a tiny point of light with a soft halo
    float d = length(world);
    float nucleus = exp(-d * d / 6.0) * 1.6 + exp(-d * d / 60.0) * 0.45;
    // Coma: round in front, stretched backwards along the tail
    vec2 comaShape = vec2(world.x * (world.x < 0.0 ? 1.5 : 0.55), world.y);
    float coma = exp(-length(comaShape) / 16.0) * 0.38;

    // Water-vapour / dust tail: broad, curved, with striations (synchrones)
    float center = uBend * 0.26 * tail * tail;
    float width = 0.035 + 0.42 * tail;
    float across = (y - center) / width;
    float vapour = exp(-across * across) * pow(max(1.0 - tail / 0.8, 0.0), 1.6) * smoothstep(0.0, 0.05, x);
    vapour *= 0.65 + 0.35 * noise2(vec2(tail * 4.0 - uTime * 0.12, across * 2.5 + uSeed));

    // Ion tail: straight and narrow, streamers flowing away from the head
    float ionWidth = 0.012 + 0.05 * tail;
    float ionAcross = y / ionWidth;
    float ion = exp(-ionAcross * ionAcross) * pow(max(1.0 - tail / 0.82, 0.0), 1.2) * smoothstep(0.0, 0.06, x);
    ion *= 0.5 + 0.5 * noise2(vec2(tail * 16.0 - uTime * 1.4, ionAcross * 0.7 + uSeed));

    vec3 color = vec3(0.95, 0.98, 1.0) * nucleus
      + vec3(0.5, 0.95, 0.78) * coma
      + vec3(1.0, 0.93, 0.82) * vapour * 0.55
      + vec3(0.42, 0.66, 1.0) * ion * 0.6;
    color = 1.0 - exp(-color * 1.3); // tone mapping: no flat white blob

    float mask = smoothstep(-${COMET_HEAD.toFixed(2)}, -0.04, x) * (1.0 - smoothstep(0.62, 0.84, x))
      * (1.0 - smoothstep(0.6, 1.0, abs(y)));
    gl_FragColor = vec4(color * uFade * mask, 1.0);
  }
`;

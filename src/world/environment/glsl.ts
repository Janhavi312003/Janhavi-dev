import { WATER_LEVEL } from '../../config/environment.ts';
import { PALETTE } from '../../config/palette.ts';
import { glslColor } from '../shared.ts';

/**
 * Shared GLSL for the environment. The backdrop colour for a view direction
 * is also the fog colour, so distant rock and water dissolve into the same
 * blue haze instead of fading to a flat colour.
 */

/** Light-shaft axis: enters from above, just behind and right of the sphere. */
export const SHAFT = { x: 0.45, z: -3.4, top: 9.5 } as const;

/**
 * Sunlit reef (P3, owner reference "Sunlit Underwater Reef Canyon"): the sun
 * stands high and a little ahead along the journey, so the brightest water is
 * overhead and the rays slant toward the visitor.
 */
const SUN_RAW = [0.12, 0.86, -0.5] as const;
const SUN_LENGTH = Math.hypot(...SUN_RAW);
/** Unit vector toward the sun. */
export const SUN_DIRECTION = SUN_RAW.map((v) => v / SUN_LENGTH) as unknown as readonly [
  number,
  number,
  number,
];
/** The water surface overhead (the Contact place sits just under it). */
export const SURFACE_Y = 10.4;

/**
 * Reef water colours (sRGB), shared by the 3D layer only. Owner, 2026-12-07
 * ("look real, not animated"): muted toward measured open-ocean colour, a
 * teal-leaning blue that darkens fast with depth, instead of saturated royal
 * blue.
 */
export const REEF = {
  surface: '#b9e4ea',
  shallow: '#2f8ba6',
  horizon: '#165a78',
  deep: '#062536',
  floorHaze: '#15526f',
  sunlight: '#fff6dc',
  sand: '#d7e2df',
  sandShade: '#7f9fae',
  rock: '#3d5a6f',
  rockDark: '#142b40',
  algae: '#55805c',
} as const;

export const glslCommon = /* glsl */ `
  const float WATER_LEVEL = ${WATER_LEVEL.toFixed(4)};
  const vec2 SHAFT_XZ = vec2(${SHAFT.x.toFixed(3)}, ${SHAFT.z.toFixed(3)});
  const vec3 SHAFT_SOURCE_DIR = vec3(0.04, 0.93, -0.36);

  const vec3 C_DEEP = ${glslColor(PALETTE.deepOcean)};
  const vec3 C_ABYSS = ${glslColor(PALETTE.abyss)};
  const vec3 C_BLUE = ${glslColor(PALETTE.oceanBlue)};
  const vec3 C_TEAL = ${glslColor(PALETTE.oceanTeal)};
  const vec3 C_CYAN = ${glslColor(PALETTE.cyan)};
  const vec3 C_AQUA = ${glslColor(PALETTE.softAqua)};
  const vec3 C_VIOLET = ${glslColor(PALETTE.violet)};

  const float SURFACE_Y = ${SURFACE_Y.toFixed(3)};
  const vec3 SUN_DIR = vec3(${SUN_DIRECTION.map((v) => v.toFixed(4)).join(', ')});
  const vec3 R_SURFACE = ${glslColor(REEF.surface)};
  const vec3 R_SHALLOW = ${glslColor(REEF.shallow)};
  const vec3 R_HORIZON = ${glslColor(REEF.horizon)};
  const vec3 R_DEEP = ${glslColor(REEF.deep)};
  const vec3 R_FLOOR_HAZE = ${glslColor(REEF.floorHaze)};
  const vec3 R_SUN = ${glslColor(REEF.sunlight)};
  const vec3 R_SAND = ${glslColor(REEF.sand)};
  const vec3 R_SAND_SHADE = ${glslColor(REEF.sandShade)};
  const vec3 R_ROCK = ${glslColor(REEF.rock)};
  const vec3 R_ROCK_DARK = ${glslColor(REEF.rockDark)};
  const vec3 R_ALGAE = ${glslColor(REEF.algae)};

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise2(vec2 p);

  // Layered noise: four octaves, for natural surface variation.
  float fbm2(vec2 p) {
    float sum = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      sum += amp * noise2(p);
      p = mat2(1.6, 1.2, -1.2, 1.6) * p;
      amp *= 0.5;
    }
    return sum;
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
      mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  // Sunlit reef water for a world-space view direction (P3): deep blue below,
  // clear blue at the horizon, brightening to the sunlit surface overhead.
  // Also the haze colour, so distant rock and sand dissolve into the water.
  vec3 cavernBackdrop(vec3 d) {
    float h = d.y;
    vec3 col = mix(R_DEEP, R_FLOOR_HAZE, smoothstep(-0.55, -0.02, h));
    col = mix(col, R_HORIZON, smoothstep(-0.06, 0.08, h));
    col = mix(col, R_SHALLOW, smoothstep(0.08, 0.55, h));
    col = mix(col, R_SURFACE, smoothstep(0.6, 0.98, h) * 0.7);
    // The sun's glow through the water, soft and wide, with a bright core.
    float toSun = max(dot(d, SUN_DIR), 0.0);
    col += R_SUN * (pow(toSun, 5.0) * 0.22 + pow(toSun, 48.0) * 0.6);
    return col;
  }

  // Distance haze toward the water colour, a little thicker near the sand.
  // Before the haze, water absorbs light by wavelength (red first, then green),
  // so colour drains from distant things the way it does underwater.
  vec3 applyHaze(vec3 col, vec3 worldPos) {
    vec3 toPoint = worldPos - cameraPosition;
    float dist = length(toPoint);
    col *= exp(-dist * vec3(0.075, 0.03, 0.018));
    float density = 0.026 + 0.03 * exp(-max(worldPos.y - WATER_LEVEL, 0.0) / 1.8);
    float amount = 1.0 - exp(-dist * density);
    return mix(col, cavernBackdrop(toPoint / dist), amount);
  }

  // Light from above: how much sun reaches a surface with normal n.
  float sunlit(vec3 n) {
    return max(dot(n, SUN_DIR), 0.0);
  }

  // Restrained caustics: two drifting interference layers, sharpened.
  float caustics(vec2 p, float t) {
    vec2 q = p * 1.35;
    float a = noise2(q + vec2(t * 0.11, t * 0.07));
    float b = noise2(q * 1.7 - vec2(t * 0.09, -t * 0.05) + a);
    float c = 1.0 - abs(a + b - 1.0) * 2.0;
    return pow(clamp(c, 0.0, 1.0), 6.0);
  }
`;

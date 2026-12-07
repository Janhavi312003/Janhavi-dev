/**
 * Underwater environment configuration (DESIGN_SYSTEM §2, BLUEPRINT §3).
 *
 * PROVISIONAL: ARCHITECTURE §8 defers the light-shaft, caustics,
 * water-reflection and refraction techniques and their per-profile cost to
 * profiling. These are working values chosen from visual review and
 * emulated measurements; replace them with real-device values in Phase 8.
 *
 * Lower profiles reduce effects and resolution, never content. Everything
 * here is applied through uniforms, draw counts and render-target sizes, so
 * changing profile never recompiles a shader.
 */

import type { RenderingProfile } from '../engine/profiles.ts';

/** World height of the water surface. The sphere (radius 1.25) floats above it. */
export const WATER_LEVEL = -1.36; // PROVISIONAL

export interface EnvironmentSettings {
  /** Suspended particles drawn (a prefix of one shared buffer). */
  readonly particles: number;
  /** Real planar reflection of the scene in the water. Off: a cheap approximation. */
  readonly reflection: boolean;
  /** Reflection render-target size as a fraction of the drawing buffer. */
  readonly reflectionScale: number;
  /** Screen-space refraction through the glass rim. Off: rim light only. */
  readonly refraction: boolean;
  /** Refraction render-target size as a fraction of the drawing buffer. */
  readonly refractionScale: number;
  /** Caustics strength on upward-facing rock (0 skips the work in the shader). */
  readonly caustics: number;
  /** Drifting haze layers drawn (out of HAZE_LAYERS). */
  readonly hazeLayers: number;
  /**
   * Render the environment once and reuse it; only the hologram and glass
   * redraw each frame. Ambient environment motion holds still.
   */
  readonly staticEnvironment: boolean;
}

export const ENVIRONMENT: Record<RenderingProfile, EnvironmentSettings> = {
  high: {
    particles: 900, // PROVISIONAL
    reflection: true,
    reflectionScale: 0.5, // PROVISIONAL
    refraction: true,
    refractionScale: 0.5, // PROVISIONAL
    caustics: 1,
    hazeLayers: 3,
    staticEnvironment: false,
  },
  medium: {
    particles: 600, // PROVISIONAL
    reflection: true,
    reflectionScale: 0.35, // PROVISIONAL
    refraction: true,
    refractionScale: 0.35, // PROVISIONAL
    caustics: 1,
    hazeLayers: 2,
    staticEnvironment: false,
  },
  low: {
    particles: 260, // PROVISIONAL
    reflection: false,
    reflectionScale: 0,
    refraction: false,
    refractionScale: 0,
    caustics: 0,
    hazeLayers: 1,
    staticEnvironment: true,
  },
};

/** Total haze layers built (lower profiles draw fewer). */
export const HAZE_LAYERS = 3;

/** Opening sequence (INTERACTIONS §2, C2). */
export const OPENING = {
  /** PROVISIONAL: the longest the identity card waits for the scene before appearing anyway. */
  maxWaitMs: 1200,
};

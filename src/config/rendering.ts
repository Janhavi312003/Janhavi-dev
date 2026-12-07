/**
 * Rendering configuration — the single home for engine numbers.
 *
 * PROVISIONAL: ARCHITECTURE §8 defers profile thresholds, budgets and the
 * context-loss recovery criterion to profiling on target devices. These are
 * conservative working values so the engine can run; they are not approved
 * budgets and must be replaced with measured values in Phase 8.
 */

import type { RenderingProfile } from '../engine/profiles.ts';
import type { QualityConfig } from '../engine/quality.ts';

/** Maximum device-pixel-ratio per profile (resolution scaling avoids shader recompilation). */
export const PROFILE_MAX_DPR: Record<RenderingProfile, number> = {
  high: 2, // PROVISIONAL
  medium: 1.5, // PROVISIONAL
  low: 1, // PROVISIONAL
};

/** Runtime quality adaptation (frame times in milliseconds). */
export const QUALITY: QualityConfig = {
  windowSize: 120, // PROVISIONAL: frames per decision window (judged by the median)
  slowFrameMs: 1000 / 45, // PROVISIONAL: step down when a window's median is slower than ~45 fps
  fastFrameMs: 1000 / 58, // PROVISIONAL: consider stepping up when faster than ~58 fps
  maxSampleMs: 250, // PROVISIONAL: discard gaps (tab hidden, debugger, long task)
  upgradeWindows: 3, // PROVISIONAL: consecutive fast windows before stepping up
  cooldownWindows: 1, // PROVISIONAL: windows ignored after any change
  poorAtLowWindows: 2, // PROVISIONAL: slow windows at low before offering the HTML version
};

/**
 * Hologram particles drawn per profile. Targets are generated once at the
 * highest count; lower profiles draw a prefix, so changing profile never
 * reallocates or recompiles (ARCHITECTURE §8).
 */
export const HOLOGRAM_PARTICLES: Record<RenderingProfile, number> = {
  high: 14000, // PROVISIONAL
  medium: 9000, // PROVISIONAL
  low: 5000, // PROVISIONAL
};

/** PROVISIONAL: how long to wait for a lost WebGL context to be restored before using the HTML fallback. */
export const CONTEXT_RECOVERY_TIMEOUT_MS = 5000;

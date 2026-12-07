/**
 * Motion values — the single home for timing and easing used by scripted
 * (JavaScript/3D) motion. CSS-only feedback uses the matching custom
 * properties in styles/global.css.
 *
 * INTERACTIONS §14: values are tuning parameters, not locked. Durations
 * marked PROVISIONAL are set by feel and replaced after testing (Phase 8).
 */

/** Strong curves (cubic-bezier control points) shared by CSS and 3D motion. */
export const EASE = {
  /** Entering / exiting. */
  out: [0.23, 1, 0.32, 1],
  /** Moving or morphing on screen. */
  inOut: [0.77, 0, 0.175, 1],
} as const;

export const MOTION = {
  /** Hover/focus colour feedback on controls ("subtle and quick", DESIGN_SYSTEM §7). */
  feedbackMs: 160,
  feedbackEasing: 'ease',
} as const;

/** Internal hologram (DESIGN_SYSTEM §3, INTERACTIONS §3). */
export const HOLOGRAM_TIMING = {
  /** First-load assembly from scattered particles (C1). PROVISIONAL */
  assemblyMs: 2400,
  /** Time each formation holds before blending onward. PROVISIONAL */
  dwellMs: 4200,
  /** Duration of one formation-to-formation blend. PROVISIONAL */
  morphMs: 3200,
  /** Idle rotation of the hologram (owner, 2026-12-07: visibly turning; was 0.07). PROVISIONAL */
  rotationRadPerSecond: 0.16,
} as const;

/** Pointer/touch displacement inside the sphere (INTERACTIONS §3). */
export const HOLOGRAM_POINTER = {
  /** Exponential response rate toward the pointer's influence (per second). PROVISIONAL */
  responseRate: 6,
  /** Rate at which displaced particles settle back into formation (per second). PROVISIONAL */
  releaseRate: 2.4,
  /** Peak strength of a touch disturbance, relative to a hovering pointer. PROVISIONAL */
  touchPulse: 0.8,
} as const;

/**
 * Camera travel between the navigation view and destinations
 * (INTERACTIONS §5). PROVISIONAL: tuned from visual review; INTERACTIONS §14
 * leaves exact timings to testing.
 */
export const CAMERA_TIMING = {
  /** One leg of travel (home → destination, or back). */
  travelMs: 1300, // PROVISIONAL
  /** The destination panel starts to appear this far into the arrival. */
  panelDelayMs: 650, // PROVISIONAL
  /** Reduced motion and the low profile: a short fade instead of travel. */
  fadeOutMs: 140, // PROVISIONAL
  fadeInMs: 220, // PROVISIONAL
};

/** Opening scroll distance that reveals the whole network, in viewport heights. */
export const OPENING_SCROLL_VH = 70; // PROVISIONAL

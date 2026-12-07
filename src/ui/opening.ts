/**
 * The readiness-driven opening (INTERACTIONS §2, C2): the environment and
 * sphere appear first, then the identity card. The card is in the HTML from
 * the first render; only its visual entrance waits, and never longer than
 * the maximum wait.
 */
export interface OpeningInputs {
  /** The first frame with the environment and sphere has been presented. */
  readonly sceneReady: boolean;
  /** The 3D layer is not coming (no WebGL, failed chunk, or fallback). */
  readonly sceneSettled: boolean;
  /** Time since the interface first rendered. */
  readonly waitedMs: number;
  /** Reduced motion skips the sequence (INTERACTIONS §12). */
  readonly reducedMotion: boolean;
}

export interface OpeningState {
  readonly identityVisible: boolean;
}

export function openingState(inputs: OpeningInputs, maxWaitMs: number): OpeningState {
  return {
    identityVisible:
      inputs.reducedMotion ||
      inputs.sceneReady ||
      inputs.sceneSettled ||
      inputs.waitedMs >= maxWaitMs,
  };
}

import { stepProfile, type RenderingProfile } from './profiles.ts';

export interface QualityConfig {
  /** Frames averaged per decision window. */
  readonly windowSize: number;
  /** Step down when a window's median frame time exceeds this. */
  readonly slowFrameMs: number;
  /** A window faster than this counts toward stepping up. */
  readonly fastFrameMs: number;
  /** Samples longer than this (tab hidden, long task) are discarded. */
  readonly maxSampleMs: number;
  /** Consecutive fast windows required before stepping up. */
  readonly upgradeWindows: number;
  /** Windows ignored after any change (hysteresis). */
  readonly cooldownWindows: number;
  /** Consecutive slow windows at low before offering the optional HTML version. */
  readonly poorAtLowWindows: number;
}

export type QualityDecision =
  | { readonly type: 'none' }
  | { readonly type: 'change'; readonly profile: RenderingProfile }
  | { readonly type: 'offer-html-version' };

const NONE: QualityDecision = { type: 'none' };

/**
 * Steps the rendering profile one level at a time on sustained trends, never
 * on single slow frames (ARCHITECTURE §8). Poor performance lowers quality;
 * it never switches to the fallback automatically. At the low profile it
 * offers the optional HTML version once.
 */
export function createQualityController(initial: RenderingProfile, config: QualityConfig) {
  let profile = initial;
  let samples: number[] = [];
  let cooldown = 0;
  let fastWindows = 0;
  let slowAtLow = 0;
  let offered = false;

  function decide(typical: number): QualityDecision {
    if (cooldown > 0) {
      cooldown -= 1;
      return NONE;
    }
    if (typical > config.slowFrameMs) {
      fastWindows = 0;
      if (profile === 'low') {
        slowAtLow += 1;
        if (!offered && slowAtLow >= config.poorAtLowWindows) {
          offered = true;
          return { type: 'offer-html-version' };
        }
        return NONE;
      }
      profile = stepProfile(profile, -1);
      cooldown = config.cooldownWindows;
      return { type: 'change', profile };
    }
    slowAtLow = 0;
    if (typical < config.fastFrameMs && profile !== 'high') {
      fastWindows += 1;
      if (fastWindows >= config.upgradeWindows) {
        fastWindows = 0;
        profile = stepProfile(profile, 1);
        cooldown = config.cooldownWindows;
        return { type: 'change', profile };
      }
      return NONE;
    }
    fastWindows = 0;
    return NONE;
  }

  return {
    profile: () => profile,
    sample(frameMs: number): QualityDecision {
      if (!Number.isFinite(frameMs) || frameMs <= 0 || frameMs > config.maxSampleMs) return NONE;
      samples.push(frameMs);
      if (samples.length < config.windowSize) return NONE;
      // The window's median frame time: robust to isolated slow frames.
      const sorted = samples.sort((a, b) => a - b);
      const middle = Math.floor(sorted.length / 2);
      const median =
        sorted.length % 2 === 0
          ? ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2
          : (sorted[middle] ?? 0);
      samples = [];
      return decide(median);
    },
  };
}

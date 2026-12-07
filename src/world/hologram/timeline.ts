import { EASE } from '../../config/motion.ts';
import { cubicBezier } from '../../lib/easing.ts';
import { FORMATION_COUNT } from './formations.ts';

export interface HologramTiming {
  readonly assemblyMs: number;
  readonly dwellMs: number;
  readonly morphMs: number;
  readonly rotationRadPerSecond: number;
}

export interface HologramFrame {
  /** 0..1 first-load assembly progress (each particle eases out in the shader). */
  readonly assembly: number;
  /** 0..FORMATION_COUNT position on the formation cycle (FORMATION_ORDER). */
  readonly phase: number;
  /** Idle rotation of the hologram (radians). The glass sphere never rotates. */
  readonly rotation: number;
  readonly stage: 'assembling' | 'morphing' | 'static';
}

const easeInOut = cubicBezier(...EASE.inOut);

/**
 * Pure per-frame state for the hologram (INTERACTIONS §3, §12). Reduced
 * motion shows a static, fully formed neural web with no rotation.
 */
export function hologramFrameState(
  elapsedMs: number,
  reducedMotion: boolean,
  timing: HologramTiming,
): HologramFrame {
  if (reducedMotion) return { assembly: 1, phase: 0, rotation: 0, stage: 'static' };

  const rotation = (Math.max(0, elapsedMs) / 1000) * timing.rotationRadPerSecond;

  if (elapsedMs < timing.assemblyMs) {
    return {
      assembly: Math.max(0, elapsedMs) / timing.assemblyMs,
      phase: 0,
      rotation,
      stage: 'assembling',
    };
  }

  const cycleMs = timing.dwellMs + timing.morphMs;
  const t = elapsedMs - timing.assemblyMs;
  const segment = Math.floor(t / cycleMs);
  const within = t - segment * cycleMs;
  const blend = within < timing.dwellMs ? 0 : easeInOut((within - timing.dwellMs) / timing.morphMs);
  return { assembly: 1, phase: (segment + blend) % FORMATION_COUNT, rotation, stage: 'morphing' };
}

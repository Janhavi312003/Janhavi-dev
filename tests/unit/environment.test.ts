import { describe, expect, it } from 'vitest';
import { ENVIRONMENT, WATER_LEVEL } from '../../src/config/environment.ts';
import { openingState } from '../../src/ui/opening.ts';
import { visibleHalfExtents } from '../../src/world/environment/layout.ts';
import { rockPositions } from '../../src/world/environment/rocks.ts';
import { SPHERE_RADIUS } from '../../src/world/sphere/constants.ts';

describe('opening sequence (INTERACTIONS §2, C2)', () => {
  const maxWaitMs = 1000;

  it('holds the identity card until the scene is visually ready', () => {
    expect(
      openingState(
        { sceneReady: false, sceneSettled: false, waitedMs: 200, reducedMotion: false },
        maxWaitMs,
      ),
    ).toEqual({ identityVisible: false });
  });

  it('reveals the identity card once the environment and sphere are on screen', () => {
    expect(
      openingState(
        { sceneReady: true, sceneSettled: false, waitedMs: 200, reducedMotion: false },
        maxWaitMs,
      ),
    ).toEqual({ identityVisible: true });
  });

  it('never holds the visitor longer than the maximum wait', () => {
    expect(
      openingState(
        { sceneReady: false, sceneSettled: false, waitedMs: 1000, reducedMotion: false },
        maxWaitMs,
      ),
    ).toEqual({ identityVisible: true });
  });

  it('skips the sequence when the 3D layer is not coming (no WebGL or fallback)', () => {
    expect(
      openingState(
        { sceneReady: false, sceneSettled: true, waitedMs: 0, reducedMotion: false },
        maxWaitMs,
      ),
    ).toEqual({ identityVisible: true });
  });

  it('skips the sequence under reduced motion', () => {
    expect(
      openingState(
        { sceneReady: false, sceneSettled: false, waitedMs: 0, reducedMotion: true },
        maxWaitMs,
      ),
    ).toEqual({ identityVisible: true });
  });
});

describe('environment configuration', () => {
  it('keeps the sphere floating above the water', () => {
    expect(WATER_LEVEL).toBeLessThan(-SPHERE_RADIUS);
  });

  it('scales effects down with the rendering profile, never content', () => {
    expect(ENVIRONMENT.high.particles).toBeGreaterThan(ENVIRONMENT.medium.particles);
    expect(ENVIRONMENT.medium.particles).toBeGreaterThan(ENVIRONMENT.low.particles);
    expect(ENVIRONMENT.low.reflection).toBe(false);
  });
});

describe('layout', () => {
  it('computes the visible half-extents of a plane at a given distance', () => {
    // 90° vertical field of view: half-height equals distance; width scales with aspect.
    const { halfWidth, halfHeight } = visibleHalfExtents(90, 2, 1.5);
    expect(halfHeight).toBeCloseTo(2, 5);
    expect(halfWidth).toBeCloseTo(3, 5);
  });
});

describe('procedural rocks', () => {
  it('is deterministic for a seed', () => {
    const a = rockPositions(3, 2, [1, 2, 1], 0.35);
    const b = rockPositions(3, 2, [1, 2, 1], 0.35);
    expect(Array.from(a.slice(0, 24))).toEqual(Array.from(b.slice(0, 24)));
  });

  it('stays within its displaced, stretched bounds and is finite', () => {
    const amplitude = 0.35;
    const stretch: [number, number, number] = [1, 2, 0.8];
    const positions = rockPositions(5, 2, stretch, amplitude);
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i] ?? NaN;
      const y = positions[i + 1] ?? NaN;
      const z = positions[i + 2] ?? NaN;
      expect(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)).toBe(true);
      expect(Math.abs(x)).toBeLessThanOrEqual(stretch[0] * (1 + amplitude) + 1e-6);
      expect(Math.abs(y)).toBeLessThanOrEqual(stretch[1] * (1 + amplitude) + 1e-6);
      expect(Math.abs(z)).toBeLessThanOrEqual(stretch[2] * (1 + amplitude) + 1e-6);
    }
  });

  it('is irregular: different seeds give different shapes', () => {
    const a = rockPositions(1, 2, [1, 1, 1], 0.35);
    const b = rockPositions(2, 2, [1, 1, 1], 0.35);
    let difference = 0;
    for (let i = 0; i < a.length; i += 1) difference += Math.abs((a[i] ?? 0) - (b[i] ?? 0));
    expect(difference / a.length).toBeGreaterThan(0.01);
  });
});

import { describe, expect, it } from 'vitest';
import { cubicBezier } from '../../src/lib/easing.ts';
import { HOLOGRAM_PARTICLES } from '../../src/config/rendering.ts';
import { buildFormations, FORMATION_RADIUS } from '../../src/world/hologram/formations.ts';
import { hologramFrameState, type HologramTiming } from '../../src/world/hologram/timeline.ts';
import { closestPointOnRay, dampToward } from '../../src/world/hologram/pointer.ts';

describe('cubicBezier', () => {
  const easeInOut = cubicBezier(0.77, 0, 0.175, 1);

  it('starts at 0 and ends at 1', () => {
    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(1)).toBe(1);
  });

  it('is monotonic', () => {
    let previous = 0;
    for (let i = 1; i <= 100; i += 1) {
      const value = easeInOut(i / 100);
      expect(value).toBeGreaterThanOrEqual(previous);
      previous = value;
    }
  });

  it('matches values computed independently by brute force', () => {
    // This curve is not symmetric (x2 ≠ 1 − x1), so 50% progress is not 50% output.
    expect(easeInOut(0.25)).toBeCloseTo(0.05289, 4);
    expect(easeInOut(0.5)).toBeCloseTo(0.59597, 4);
    expect(easeInOut(0.75)).toBeCloseTo(0.95628, 4);
  });
});

describe('formations', () => {
  const count = 2000;
  const formations = buildFormations(count, 7);

  it('builds six formations of the same particle count plus scatter, seeds and node flags', () => {
    for (const positions of [
      formations.web,
      formations.chain,
      formations.atom,
      formations.code,
      formations.armillary,
      formations.knot,
      formations.scatter,
    ]) {
      expect(positions).toHaveLength(count * 3);
    }
    expect(formations.seeds).toHaveLength(count);
    expect(formations.nodes).toHaveLength(count);
  });

  it('keeps every particle inside the sphere', () => {
    for (const positions of [
      formations.web,
      formations.chain,
      formations.atom,
      formations.code,
      formations.armillary,
      formations.knot,
      formations.scatter,
    ]) {
      for (let i = 0; i < count; i += 1) {
        const x = positions[i * 3] ?? NaN;
        const y = positions[i * 3 + 1] ?? NaN;
        const z = positions[i * 3 + 2] ?? NaN;
        expect(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)).toBe(true);
        expect(Math.hypot(x, y, z)).toBeLessThanOrEqual(FORMATION_RADIUS + 1e-6);
      }
    }
  });

  it('is deterministic for a given seed', () => {
    const again = buildFormations(count, 7);
    expect(Array.from(again.atom.slice(0, 30))).toEqual(Array.from(formations.atom.slice(0, 30)));
  });

  it('produces three visibly different shapes', () => {
    const distance = (a: Float32Array, b: Float32Array) => {
      let sum = 0;
      for (let i = 0; i < a.length; i += 1) sum += Math.abs((a[i] ?? 0) - (b[i] ?? 0));
      return sum / a.length;
    };
    expect(distance(formations.web, formations.atom)).toBeGreaterThan(0.05);
    expect(distance(formations.atom, formations.armillary)).toBeGreaterThan(0.05);
    expect(distance(formations.chain, formations.code)).toBeGreaterThan(0.05);
    expect(distance(formations.knot, formations.web)).toBeGreaterThan(0.05);
  });

  it('marks a minority of web particles as glowing nodes and lists filament segments', () => {
    const nodeCount = Array.from(formations.nodes).filter((flag) => flag === 1).length;
    expect(nodeCount).toBeGreaterThan(0);
    expect(nodeCount).toBeLessThan(count * 0.3);
    expect(formations.filaments.length % 6).toBe(0);
    expect(formations.filaments.length).toBeGreaterThan(0);
  });

  it('spreads particles so a prefix (lower profiles draw fewer) still covers the whole shape', () => {
    // The first quarter of particles should reach both sides of the web.
    const quarter = count / 4;
    let minX = Infinity;
    let maxX = -Infinity;
    for (let i = 0; i < quarter; i += 1) {
      const x = formations.web[i * 3] ?? 0;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
    }
    expect(minX).toBeLessThan(-0.5);
    expect(maxX).toBeGreaterThan(0.5);
  });
});

describe('particle counts per profile', () => {
  it('draws fewer particles at lower profiles', () => {
    expect(HOLOGRAM_PARTICLES.high).toBeGreaterThan(HOLOGRAM_PARTICLES.medium);
    expect(HOLOGRAM_PARTICLES.medium).toBeGreaterThan(HOLOGRAM_PARTICLES.low);
  });
});

describe('hologramFrameState', () => {
  const timing: HologramTiming = {
    assemblyMs: 1000,
    dwellMs: 2000,
    morphMs: 1000,
    rotationRadPerSecond: 0.1,
  };

  it('reduced motion: a static neural web, fully formed, no rotation (INTERACTIONS §12)', () => {
    for (const elapsed of [0, 500, 10_000]) {
      expect(hologramFrameState(elapsed, true, timing)).toEqual({
        assembly: 1,
        phase: 0,
        rotation: 0,
        stage: 'static',
      });
    }
  });

  it('assembles on first load before morphing begins', () => {
    expect(hologramFrameState(0, false, timing)).toMatchObject({
      assembly: 0,
      phase: 0,
      stage: 'assembling',
    });
    expect(hologramFrameState(500, false, timing)).toMatchObject({ assembly: 0.5, phase: 0 });
    expect(hologramFrameState(1000, false, timing)).toMatchObject({
      assembly: 1,
      stage: 'morphing',
    });
  });

  it('holds each formation, then blends to the next, cycling through all six and back to the web', () => {
    const after = (ms: number) => hologramFrameState(1000 + ms, false, timing).phase;
    expect(after(0)).toBe(0);
    expect(after(1999)).toBe(0);
    expect(after(2500)).toBeCloseTo(0.59597, 3); // halfway through the blend, eased
    expect(after(3000)).toBe(1);
    expect(after(6000)).toBe(2);
    expect(after(15000)).toBe(5);
    expect(after(18000)).toBe(0);
  });

  it('blends continuously with no jumps', () => {
    let previous = hologramFrameState(1000, false, timing).phase;
    for (let ms = 1016; ms < 1000 + 18000; ms += 16) {
      const phase = hologramFrameState(ms, false, timing).phase;
      const step = Math.abs(phase - previous);
      expect(Math.min(step, 6 - step)).toBeLessThan(0.1);
      previous = phase;
    }
  });

  it('rotates the hologram slowly at a constant rate', () => {
    expect(hologramFrameState(10_000, false, timing).rotation).toBeCloseTo(1, 5);
  });
});

describe('pointer helpers', () => {
  it('finds the point on a ray closest to the sphere centre', () => {
    const point = closestPointOnRay([0.3, 0.2, 5], [0, 0, -1]);
    expect(point[0]).toBeCloseTo(0.3);
    expect(point[1]).toBeCloseTo(0.2);
    expect(point[2]).toBeCloseTo(0);
  });

  it('damps toward a target without overshooting, independent of frame rate', () => {
    const oneStep = dampToward(0, 1, 8, 1 / 30);
    let twoSteps = dampToward(0, 1, 8, 1 / 60);
    twoSteps = dampToward(twoSteps, 1, 8, 1 / 60);
    expect(oneStep).toBeGreaterThan(0);
    expect(oneStep).toBeLessThan(1);
    expect(twoSteps).toBeCloseTo(oneStep, 6);
  });
});

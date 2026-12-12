import { describe, expect, it } from 'vitest';
import { cubicBezier } from '../../src/lib/easing.ts';
import { HOLOGRAM_PARTICLES } from '../../src/config/rendering.ts';
import {
  buildFormations,
  FORMATION_COUNT,
  FORMATION_ORDER,
  FORMATION_RADIUS,
  GLOBE_RADIUS,
  HELIX_RADIUS,
  LOTUS_LEAF_Y,
  STACK_LEVELS,
} from '../../src/world/hologram/formations.ts';
import { hologramVertexShader } from '../../src/world/hologram/shaders.ts';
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

  const every = () => [...FORMATION_ORDER.map((name) => formations[name]), formations.scatter];
  const pointsOf = (positions: Float32Array) =>
    Array.from({ length: count }, (_, i) => [
      positions[i * 3] ?? NaN,
      positions[i * 3 + 1] ?? NaN,
      positions[i * 3 + 2] ?? NaN,
    ]);

  it('builds one buffer per formation, of the same particle count, plus scatter, seeds and node flags', () => {
    for (const positions of every()) {
      expect(positions).toHaveLength(count * 3);
    }
    expect(formations.seeds).toHaveLength(count);
    expect(formations.nodes).toHaveLength(count);
  });

  it('keeps every particle inside the sphere', () => {
    // One assertion per buffer: per-point expects (22k+) were slow enough to time out.
    for (const positions of every()) {
      let finite = true;
      let furthest = 0;
      for (let i = 0; i < count; i += 1) {
        const x = positions[i * 3] ?? NaN;
        const y = positions[i * 3 + 1] ?? NaN;
        const z = positions[i * 3 + 2] ?? NaN;
        finite &&= Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z);
        furthest = Math.max(furthest, Math.hypot(x, y, z));
      }
      expect(finite).toBe(true);
      expect(furthest).toBeLessThanOrEqual(FORMATION_RADIUS + 1e-6);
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
    expect(distance(formations.lotus, formations.web)).toBeGreaterThan(0.05);
    expect(distance(formations.lotus, formations.atom)).toBeGreaterThan(0.05);
    expect(distance(formations.globe, formations.armillary)).toBeGreaterThan(0.05);
    expect(distance(formations.globe, formations.web)).toBeGreaterThan(0.05);
    expect(distance(formations.helix, formations.knot)).toBeGreaterThan(0.05);
    expect(distance(formations.stack, formations.chain)).toBeGreaterThan(0.05);
  });

  it('cycles the web, the lotus, then the work and science figures, round shapes apart (D-054)', () => {
    expect(FORMATION_ORDER).toEqual([
      'web',
      'lotus',
      'globe',
      'chain',
      'atom',
      'helix',
      'code',
      'stack',
      'armillary',
      'knot',
    ]);
    expect(FORMATION_COUNT).toBe(10);
  });

  it('gives the shader one attribute and one branch per formation, in cycle order', () => {
    FORMATION_ORDER.forEach((name, index) => {
      const attribute = `a${name[0]?.toUpperCase() ?? ''}${name.slice(1)}`;
      expect(hologramVertexShader).toContain(`attribute vec3 ${attribute};`);
      if (index < FORMATION_COUNT - 1) {
        expect(hologramVertexShader).toContain(`if (k < ${String(index)}.5) return ${attribute};`);
      } else {
        expect(hologramVertexShader).toContain(`return ${attribute};`);
      }
    });
    expect(hologramVertexShader).toContain(`mod(index, ${FORMATION_COUNT.toFixed(1)})`);
  });

  it('draws a dotted globe: light on a shell, all round, with arcs lifting off it (D-054)', () => {
    const points = pointsOf(formations.globe);
    const radii = points.map(([x, y, z]) => Math.hypot(x ?? 0, y ?? 0, z ?? 0));
    const onShell = radii.filter((r) => Math.abs(r - GLOBE_RADIUS) < 0.05).length;
    const lifted = radii.filter((r) => r > GLOBE_RADIUS + 0.06).length;
    expect(onShell / count).toBeGreaterThan(0.55);
    expect(lifted / count).toBeGreaterThan(0.08);
    // Both hemispheres and every side carry light.
    const octants = new Set(
      points.map(
        ([x, y, z]) => `${String((x ?? 0) > 0)}${String((y ?? 0) > 0)}${String((z ?? 0) > 0)}`,
      ),
    );
    expect(octants.size).toBe(8);
  });

  it('draws a double helix: two strands round an upright axis, joined by rungs (D-054)', () => {
    const points = pointsOf(formations.helix);
    const ys = points.map(([, y]) => y ?? 0);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(1.6);
    const fromAxis = points.map(([x, , z]) => Math.hypot(x ?? 0, z ?? 0));
    const onStrands = fromAxis.filter((r) => Math.abs(r - HELIX_RADIUS) < 0.05).length;
    const inside = fromAxis.filter((r) => r < HELIX_RADIUS - 0.06).length;
    expect(onStrands / count).toBeGreaterThan(0.45);
    expect(inside / count).toBeGreaterThan(0.15);
    for (const r of fromAxis) expect(r).toBeLessThan(HELIX_RADIUS + 0.12);
  });

  it('draws a three-layer stack: plates at three heights, joined by uprights (D-054)', () => {
    const points = pointsOf(formations.stack);
    const onLevel = (level: number) =>
      points.filter(([, y]) => Math.abs((y ?? 0) - level) < 0.05).length / count;
    expect(STACK_LEVELS).toHaveLength(3);
    for (const level of STACK_LEVELS) expect(onLevel(level)).toBeGreaterThan(0.15);
    const between = points.filter(([, y]) =>
      STACK_LEVELS.every((level) => Math.abs((y ?? 0) - level) >= 0.05),
    ).length;
    expect(between / count).toBeGreaterThan(0.05);
    expect(between / count).toBeLessThan(0.3);
    expect(Math.max(...points.map(([x]) => Math.abs(x ?? 0)))).toBeGreaterThan(0.4);
  });

  it('draws a lotus: petals all round the upright axis, above a leaf, on a stem (D-053)', () => {
    const points = pointsOf(formations.lotus);
    const above = points.filter(([, y]) => (y ?? 0) > LOTUS_LEAF_Y + 0.04);
    const below = points.filter(([, y]) => (y ?? 0) < LOTUS_LEAF_Y - 0.04);
    // Most light is the flower; a thin stem hangs below the leaf.
    expect(above.length / count).toBeGreaterThan(0.6);
    expect(below.length / count).toBeGreaterThan(0.02);
    expect(below.length / count).toBeLessThan(0.15);
    // The stem stays near the axis.
    for (const [x, , z] of below) expect(Math.hypot(x ?? 0, z ?? 0)).toBeLessThan(0.2);
    // Petals open evenly in every direction (a lotus, not a fan).
    const quadrants = [0, 0, 0, 0];
    for (const [x, , z] of above) {
      const q = (x ?? 0) >= 0 ? ((z ?? 0) >= 0 ? 0 : 3) : (z ?? 0) >= 0 ? 1 : 2;
      quadrants[q] = (quadrants[q] ?? 0) + 1;
    }
    for (const n of quadrants) expect(n / above.length).toBeGreaterThan(0.17);
    // The petal tips rise well above the leaf.
    const top = Math.max(...above.map(([, y]) => y ?? 0));
    expect(top - LOTUS_LEAF_Y).toBeGreaterThan(0.6);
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

  it('holds each formation, then blends to the next, cycling through all ten and back to the web', () => {
    const after = (ms: number) => hologramFrameState(1000 + ms, false, timing).phase;
    expect(after(0)).toBe(0);
    expect(after(1999)).toBe(0);
    expect(after(2500)).toBeCloseTo(0.59597, 3); // halfway through the blend, eased
    expect(after(3000)).toBe(1);
    expect(after(6000)).toBe(2);
    expect(after(15000)).toBe(5);
    expect(after(27000)).toBe(9);
    expect(after(30000)).toBe(0);
  });

  it('blends continuously with no jumps', () => {
    let previous = hologramFrameState(1000, false, timing).phase;
    for (let ms = 1016; ms < 1000 + 30000; ms += 16) {
      const phase = hologramFrameState(ms, false, timing).phase;
      const step = Math.abs(phase - previous);
      expect(Math.min(step, FORMATION_COUNT - step)).toBeLessThan(0.1);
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

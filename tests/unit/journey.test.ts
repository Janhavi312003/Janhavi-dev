import { describe, expect, it } from 'vitest';
import {
  indexForPath,
  LAST,
  panelVisibility,
  poseAt,
  settle,
  smoothDamp,
  STOPS,
} from '../../src/abyss/journey.ts';

describe('journey stops', () => {
  it('has the six destinations in the approved order (D-025; Career per D-039; Projects before Experience per D-055)', () => {
    expect(STOPS.map((s) => s.id)).toEqual([
      'home',
      'skills',
      'projects',
      'experience',
      'career',
      'contact',
    ]);
    expect(STOPS[4]?.label).toBe('Career');
  });

  it('travels deeper into the cave: each stop is further along -z', () => {
    for (let i = 1; i < STOPS.length; i += 1) {
      expect(STOPS[i]?.target[2] ?? 0).toBeLessThan(STOPS[i - 1]?.target[2] ?? 0);
    }
  });

  it('maps paths to stops, with unknown paths falling back to home', () => {
    expect(indexForPath('/projects')).toBe(2);
    expect(indexForPath('/experience')).toBe(3);
    expect(indexForPath('/contact/')).toBe(5);
    expect(indexForPath('/nowhere')).toBe(0);
  });
});

describe('poseAt', () => {
  it('passes exactly through every stop and looks at its place', () => {
    for (const [i, stop] of STOPS.entries()) {
      const pose = poseAt(i, 16 / 9);
      pose.position.forEach((v, k) => {
        expect(v).toBeCloseTo(stop.camera[k] ?? 0, 5);
      });
      pose.target.forEach((v, k) => {
        expect(v).toBeCloseTo(stop.target[k] ?? 0, 5);
      });
    }
  });

  it('swims past the glass sphere without touching it, on every screen shape', () => {
    for (const aspect of [16 / 9, 1, 0.5]) {
      for (let p = 0; p <= LAST; p += 0.02) {
        const [x, y, z] = poseAt(p, aspect).position;
        expect(Math.hypot(x, y, z)).toBeGreaterThan(1.9);
      }
    }
  });

  it('centres the subject on narrow screens and shifts it right on wide ones', () => {
    expect(poseAt(0, 0.5).shift).toBe(0);
    expect(poseAt(0, 1.8).shift).toBeLessThan(0);
    // Skills is framed in the centre (its orbit fills the middle; D-046),
    // easing back to the side on the way to the next stop.
    expect(poseAt(1, 1.8).shift).toBeCloseTo(0);
    expect(poseAt(1.5, 1.8).shift).toBeLessThan(0);
    // Portrait stands further back from the subject so it still fits.
    const distance = (aspect: number) => {
      const { position } = poseAt(2, aspect);
      const t = STOPS[2]?.target ?? [0, 0, 0];
      return Math.hypot(position[0] - t[0], position[1] - t[1], position[2] - t[2]);
    };
    expect(distance(0.5)).toBeGreaterThan(distance(1.8));
  });

  it('clamps progress outside the path', () => {
    expect(poseAt(-3, 1.5)).toEqual(poseAt(0, 1.5));
    expect(poseAt(99, 1.5)).toEqual(poseAt(LAST, 1.5));
  });
});

describe('settle', () => {
  it('moves on after a deliberate nudge in the direction of travel', () => {
    expect(settle(2.3, 1)).toBe(3);
    expect(settle(2.1, 1)).toBe(2);
    expect(settle(2.7, -1)).toBe(2);
    expect(settle(2.9, -1)).toBe(3);
  });

  it('rests at the nearest stop without a direction, and never leaves the path', () => {
    expect(settle(2.4, 0)).toBe(2);
    expect(settle(-1, -1)).toBe(0);
    expect(settle(9, 1)).toBe(LAST);
  });
});

describe('smoothDamp', () => {
  it('reaches the target without overshooting', () => {
    let value = 0;
    let velocity = 0;
    let max = 0;
    for (let i = 0; i < 600; i += 1) {
      ({ value, velocity } = smoothDamp(value, 5, velocity, 0.6, 2.4, 1 / 60));
      max = Math.max(max, value);
    }
    expect(value).toBeCloseTo(5, 3);
    expect(max).toBeLessThanOrEqual(5);
  });

  it('caps travel speed on long jumps', () => {
    let value = 0;
    let velocity = 0;
    let fastest = 0;
    for (let i = 0; i < 240; i += 1) {
      const before = value;
      ({ value, velocity } = smoothDamp(value, 5, velocity, 0.6, 2.4, 1 / 60));
      fastest = Math.max(fastest, (value - before) * 60);
    }
    expect(fastest).toBeLessThanOrEqual(2.4 + 1e-6);
  });
});

describe('panelVisibility', () => {
  it('shows the panel at its stop and hides it while travelling away', () => {
    expect(panelVisibility(3, 3)).toBe(1);
    expect(panelVisibility(3.5, 3)).toBe(0);
    const mid = panelVisibility(3.18, 3);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
  });
});

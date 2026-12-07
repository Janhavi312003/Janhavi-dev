import { describe, expect, it } from 'vitest';
import { advance, fade, MAX_MOTES, shed, type Mote } from '../../src/abyss/trail.ts';

const half = () => 0.5;

describe('pointer motes', () => {
  it('sheds nothing for a tiny movement', () => {
    const motes: Mote[] = [];
    expect(shed(motes, 10, 10, 11, 10, 1 / 60, half)).toBe(0);
    expect(motes).toHaveLength(0);
  });

  it('sheds more motes for a longer movement, up to a cap per move', () => {
    const short: Mote[] = [];
    const long: Mote[] = [];
    shed(short, 0, 0, 24, 0, 1 / 60, half);
    shed(long, 0, 0, 400, 0, 1 / 60, half);
    expect(long.length).toBeGreaterThan(short.length);
    expect(long.length).toBeLessThanOrEqual(5);
  });

  it('sends motes off in the direction of the movement', () => {
    const motes: Mote[] = [];
    shed(motes, 100, 100, 160, 100, 1 / 60, half);
    for (const mote of motes) {
      expect(mote.vx).toBeGreaterThan(0);
      expect(Math.abs(mote.vy)).toBeLessThan(mote.vx);
    }
  });

  it('never holds more than the maximum', () => {
    const motes: Mote[] = [];
    for (let i = 0; i < 200; i += 1) shed(motes, 0, 0, 300, 0, 1 / 60, half);
    expect(motes.length).toBeLessThanOrEqual(MAX_MOTES);
  });

  it('slows, rises and fades, then disappears once movement stops', () => {
    const motes: Mote[] = [];
    shed(motes, 0, 100, 60, 100, 1 / 60, half);
    const first = motes[0];
    if (!first) throw new Error('expected a mote');
    const startSpeed = first.vx;
    const startFade = fade(first);
    advance(motes, 0.2);
    expect(first.vx).toBeLessThan(startSpeed);
    expect(first.vy).toBeLessThan(0);
    expect(fade(first)).toBeLessThan(startFade);
    for (let i = 0; i < 20; i += 1) advance(motes, 0.1);
    expect(motes).toHaveLength(0);
  });
});

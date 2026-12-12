import { describe, expect, it } from 'vitest';
import { POSTERS, posterPlacement, subjectAt } from '../../src/abyss/poster.ts';

/** Where the poster puts its subject on screen, in pixels. */
function subjectOnScreen(width: number, height: number) {
  const place = posterPlacement(width, height);
  const shot = POSTERS[place.kind];
  return {
    place,
    x: place.left + shot.subject.x * place.width,
    y: place.top + shot.subject.y * place.height,
  };
}

describe('poster placement', () => {
  it('uses the wide still on wide screens and the tall one in portrait', () => {
    expect(posterPlacement(1366, 768).kind).toBe('wide');
    expect(posterPlacement(390, 664).kind).toBe('tall');
  });

  it('records where the camera frames the subject', () => {
    // Wide: right of centre, beside the text, at mid-height.
    expect(subjectAt(1.8)).toEqual({ x: expect.closeTo(0.67, 3) as number, y: 0.5 });
    // Portrait: centred, above the middle (the camera looks below it).
    const tall = subjectAt(0.5);
    expect(tall.x).toBe(0.5);
    expect(tall.y).toBeGreaterThan(0.25);
    expect(tall.y).toBeLessThan(0.4);
  });

  it.each([
    [1366, 768],
    [1920, 969],
    [1440, 900],
    [2560, 1080],
    [1024, 1000],
    [390, 664],
    [390, 844],
    [320, 568],
    [412, 915],
    [768, 1024],
  ])('covers a %ix%i screen with no gaps', (width, height) => {
    const { place } = subjectOnScreen(width, height);
    expect(place.left).toBeLessThanOrEqual(0.001);
    expect(place.top).toBeLessThanOrEqual(0.001);
    expect(place.left + place.width).toBeGreaterThanOrEqual(width - 0.001);
    expect(place.top + place.height).toBeGreaterThanOrEqual(height - 0.001);
  });

  it.each([
    [1366, 768],
    [1920, 969],
    [390, 664],
    [390, 844],
    [412, 915],
  ])('puts the subject where the live camera shows it on a %ix%i screen', (width, height) => {
    const { x, y } = subjectOnScreen(width, height);
    const live = subjectAt(width / height);
    expect(x).toBeCloseTo(live.x * width, 3);
    expect(y).toBeCloseTo(live.y * height, 3);
  });

  it('matches the live size where it can (portrait, the capture aspect)', () => {
    const shot = POSTERS.tall;
    const height = 800;
    const place = posterPlacement(Math.round(height * shot.aspect), height);
    // Within a pixel or two (the screen width is rounded).
    expect(Math.abs(place.height - height)).toBeLessThan(2);
  });
});

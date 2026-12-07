/**
 * Pointer motes (owner request): tiny crystal beads shed by the cursor or a
 * finger as it moves. They leave in the direction of the movement, slow in
 * the water, rise a little, and fade. With no movement, nothing is spawned,
 * so the trail disappears on its own. Pure state, no DOM: drawn by
 * PointerMotes.tsx.
 */

export interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Seconds left, and the total, for fading. */
  life: number;
  readonly span: number;
  /** Radius in CSS pixels. */
  readonly size: number;
}

export const MAX_MOTES = 220;
/** Distance moved, in CSS pixels, per mote shed. */
const SPACING = 12;
const MAX_PER_MOVE = 5;
/** How much of the pointer's own velocity a mote inherits. */
const CARRY = 0.35;
/** Water drag per second (fraction of speed kept after one second). */
const DRAG = 0.12;
/** Upward drift, CSS px per second squared: a little buoyancy. */
const LIFT = 26;

export type Random = () => number;

/**
 * Sheds motes along a movement from (x0, y0) to (x1, y1) over `dt` seconds.
 * Returns how many were added.
 */
export function shed(
  motes: Mote[],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  dt: number,
  random: Random = Math.random,
): number {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const distance = Math.hypot(dx, dy);
  if (distance < 2) return 0;
  const count = Math.min(MAX_PER_MOVE, Math.max(1, Math.floor(distance / SPACING)));
  const time = Math.max(dt, 1 / 120);
  // Pointer velocity, capped so a flick does not fling motes off screen.
  const speed = Math.min(distance / time, 1600);
  const ux = dx / distance;
  const uy = dy / distance;
  let added = 0;
  for (let i = 0; i < count; i += 1) {
    if (motes.length >= MAX_MOTES) motes.shift();
    const t = (i + random()) / count;
    const spread = (random() - 0.5) * 0.7;
    const kick = speed * CARRY * (0.55 + random() * 0.6);
    const span = 0.55 + random() * 0.6;
    motes.push({
      x: x0 + dx * t + (random() - 0.5) * 6,
      y: y0 + dy * t + (random() - 0.5) * 6,
      vx: (ux - uy * spread) * kick,
      vy: (uy + ux * spread) * kick,
      life: span,
      span,
      size: random() < 0.15 ? 2.4 + random() * 1.2 : 1.1 + random() * 1.2,
    });
    added += 1;
  }
  return added;
}

/** Advances every mote by `dt` seconds and removes the spent ones. */
export function advance(motes: Mote[], dt: number): void {
  const keep = DRAG ** dt;
  let write = 0;
  for (const mote of motes) {
    mote.life -= dt;
    if (mote.life <= 0) continue;
    mote.vx *= keep;
    mote.vy = mote.vy * keep - LIFT * dt;
    mote.x += mote.vx * dt;
    mote.y += mote.vy * dt;
    motes[write] = mote;
    write += 1;
  }
  motes.length = write;
}

/** 0–1: bright at birth, easing out to nothing. */
export function fade(mote: Mote): number {
  const t = Math.max(0, mote.life / mote.span);
  return t * t * (3 - 2 * t);
}

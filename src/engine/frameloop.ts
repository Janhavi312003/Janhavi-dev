export type Frameloop = 'always' | 'demand' | 'never';

/**
 * One frame loop for the whole scene (ARCHITECTURE §8):
 * - paused while the tab is hidden;
 * - render-on-change under reduced motion, where ambient animation is off;
 * - continuous otherwise.
 */
export function frameloopFor({
  hidden,
  reducedMotion,
}: {
  readonly hidden: boolean;
  readonly reducedMotion: boolean;
}): Frameloop {
  if (hidden) return 'never';
  return reducedMotion ? 'demand' : 'always';
}

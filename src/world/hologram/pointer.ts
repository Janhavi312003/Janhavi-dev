export type Vec3Tuple = readonly [number, number, number];

/** Point on a ray (origin + t·direction, t ≥ 0) closest to the sphere centre at the origin. */
export function closestPointOnRay(
  origin: Vec3Tuple,
  direction: Vec3Tuple,
): [number, number, number] {
  const length = Math.hypot(direction[0], direction[1], direction[2]) || 1;
  const d: Vec3Tuple = [direction[0] / length, direction[1] / length, direction[2] / length];
  const t = Math.max(0, -(origin[0] * d[0] + origin[1] * d[1] + origin[2] * d[2]));
  return [origin[0] + d[0] * t, origin[1] + d[1] * t, origin[2] + d[2] * t];
}

/**
 * Frame-rate-independent exponential approach: interruptible (it always
 * retargets from the current value) and never overshoots.
 */
export function dampToward(
  current: number,
  target: number,
  ratePerSecond: number,
  deltaSeconds: number,
): number {
  return target + (current - target) * Math.exp(-ratePerSecond * deltaSeconds);
}

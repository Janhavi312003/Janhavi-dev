/**
 * Half-width and half-height of the view at a given distance from a
 * perspective camera with a vertical field of view in degrees.
 */
export function visibleHalfExtents(
  fovDegrees: number,
  distance: number,
  aspect: number,
): { halfWidth: number; halfHeight: number } {
  const halfHeight = Math.tan((fovDegrees * Math.PI) / 360) * distance;
  return { halfWidth: halfHeight * aspect, halfHeight };
}

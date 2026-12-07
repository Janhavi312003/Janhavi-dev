import { SPHERE_RADIUS } from '../sphere/constants.ts';

/** PROVISIONAL (Phases 3–4): fraction of each axis the sphere's diameter may fill. */
export const MAX_HEIGHT_FRACTION = 0.5;
export const MAX_WIDTH_FRACTION = 0.62;

/** Camera field of view (degrees), shared by the camera and environment layout. */
export const CAMERA_FOV = 32;

/**
 * Distance of the home-view camera from the sphere so its diameter fits the
 * allowed fraction of both axes. Phase 5 replaces this with the framing
 * function (navigation state + viewport → camera pose, ARCHITECTURE §7).
 */
export function homeCameraDistance(aspect: number, fovDegrees = CAMERA_FOV): number {
  const tanHalf = Math.tan((fovDegrees * Math.PI) / 360);
  const fitHeight = SPHERE_RADIUS / (MAX_HEIGHT_FRACTION * tanHalf);
  const fitWidth = SPHERE_RADIUS / (MAX_WIDTH_FRACTION * tanHalf * aspect);
  return Math.max(fitHeight, fitWidth);
}

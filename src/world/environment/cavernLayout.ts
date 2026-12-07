import { WATER_LEVEL } from '../../config/environment.ts';
import { CAMERA_FOV } from '../camera/homeFraming.ts';
import { SPHERE_RADIUS } from '../sphere/constants.ts';
import { visibleHalfExtents } from './layout.ts';

/**
 * PROVISIONAL cavern composition, after the original homepage screenshot
 * (BLUEPRINT §3, DESIGN_SYSTEM §2): irregular walls frame the left and right
 * edges, overhangs darken the top corners, the centre stays open around the
 * sphere, and simpler distant formations dissolve into the haze. Wall and
 * corner pieces are placed against the home view's frustum so they frame
 * every aspect ratio without ever crossing the sphere. Phase 5 may revisit
 * this when the camera starts moving between destinations.
 */

export type Vec3 = readonly [number, number, number];

export interface RockPlacement {
  /** Index into the shared rock-geometry library. */
  readonly shape: number;
  readonly position: Vec3;
  readonly rotation: Vec3;
  readonly scale: Vec3;
}

export interface GlowCluster {
  readonly centre: Vec3;
  readonly spread: Vec3;
  readonly count: number;
  readonly violet: boolean;
}

export interface CavernLayout {
  readonly rocks: readonly RockPlacement[];
  readonly glows: readonly GlowCluster[];
}

/** Number of distinct shapes in the rock library (see Cavern.tsx). */
export const ROCK_SHAPES = 6;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * `view` is the home camera's sideways and vertical offset from the sphere
 * (the sphere need not be centred, ARCHITECTURE §7): frame pieces follow the
 * view's edges while the keep-out around the sphere stays where the sphere is.
 */
export function cavernLayout(
  aspect: number,
  cameraDistance: number,
  view: { readonly x: number; readonly y: number } = { x: 0, y: 0 },
): CavernLayout {
  const random = mulberry32(19);
  const between = (min: number, max: number) => min + random() * (max - min);
  const spin = (): Vec3 => [between(-0.25, 0.25), between(0, Math.PI * 2), between(-0.2, 0.2)];

  const extents = (z: number) => visibleHalfExtents(CAMERA_FOV, cameraDistance - z, aspect);
  // Screen-space keep-out around the sphere, expressed at depth z.
  const clearance = (z: number) =>
    ((SPHERE_RADIUS * (cameraDistance - z)) / cameraDistance) * 1.15 + 0.3;

  const rocks: RockPlacement[] = [];
  const glows: GlowCluster[] = [];
  // Frame pieces keep the distance from the camera they were composed at:
  // when the home camera stands further back (narrow screens, smaller
  // sphere), they move forward with it instead of fading into the haze.
  const forward = Math.max(0, cameraDistance - 12.5);

  for (const side of [-1, 1] as const) {
    // Distance from the sphere to this side's view edge, for a half-width at a depth.
    const edge = (halfWidth: number, k: number) => side * view.x + halfWidth * k;
    // Main wall mass.
    {
      const z = -3 + forward;
      const { halfWidth, halfHeight } = extents(z);
      const sx = Math.max(1.4, halfWidth * 0.35);
      const sy = halfHeight * 0.9 + 1;
      const x = side * Math.max(edge(halfWidth, 0.98), clearance(z) + sx * 1.25);
      rocks.push({
        shape: side < 0 ? 0 : 1,
        position: [x, WATER_LEVEL + sy * 0.75, z],
        rotation: [0, between(0, Math.PI * 2), side * 0.06],
        scale: [sx, sy, between(1.8, 2.4)],
      });
      // A second, deeper mass so the wall reads as a cavern, not a cut-out.
      const z2 = -7.5 + forward;
      const e2 = extents(z2);
      const sx2 = Math.max(1.6, e2.halfWidth * 0.3);
      rocks.push({
        shape: side < 0 ? 1 : 0,
        position: [
          side * Math.max(edge(e2.halfWidth, 0.92), clearance(z2) + sx2 * 1.3),
          WATER_LEVEL + e2.halfHeight * 0.55,
          z2,
        ],
        rotation: spin(),
        scale: [sx2, e2.halfHeight * 0.85, 2.2],
      });
    }

    // Overhang darkening the top corner; the top centre stays open for the light.
    {
      const z = -2 + forward;
      const { halfWidth, halfHeight } = extents(z);
      const sx = Math.max(1.0, halfWidth * 0.45);
      const y = view.y + halfHeight * 0.92 + 0.4;
      const x = side * Math.max(edge(halfWidth, 0.62), sx * 0.9);
      rocks.push({
        shape: 2,
        position: [x, y, z],
        rotation: [between(-0.1, 0.1), between(0, Math.PI * 2), side * 0.18],
        scale: [sx, 1.1, 2.2],
      });

      // Stalactites under the overhang (more on the right, as in the reference).
      const hanging = side < 0 ? 2 : 3;
      for (let i = 0; i < hanging; i += 1) {
        const zi = z + between(-0.6, 0.5);
        const e = extents(zi);
        const length = between(0.7, 1.4);
        const xi = side * Math.max(edge(e.halfWidth, between(0.42, 0.85)), clearance(zi) + 0.45);
        rocks.push({
          shape: 4,
          position: [xi, y - 0.9 - length * 0.55, zi],
          rotation: [between(-0.08, 0.08), between(0, Math.PI * 2), between(-0.08, 0.08)],
          scale: [between(0.16, 0.28), length, between(0.16, 0.26)],
        });
      }
    }

    // Boulders along the waterline at the base of each wall.
    for (const base of [1.0, -1.2, -4.6]) {
      const z = base + forward;
      const { halfWidth } = extents(z);
      const s = between(0.8, 1.3) * Math.min(1, Math.max(0.45, halfWidth / 5));
      const x = side * Math.max(edge(halfWidth, between(0.78, 0.9)), clearance(z) + s * 1.3);
      rocks.push({
        shape: 3,
        position: [x, WATER_LEVEL + 0.1, z],
        rotation: spin(),
        scale: [s * 1.35, s * 0.72, s],
      });
      if (base === -1.2) {
        glows.push({
          centre: [x - side * s * 0.9, WATER_LEVEL + 0.18, z + 0.35],
          spread: [0.45, 0.22, 0.4],
          count: side > 0 ? 44 : 26,
          violet: side > 0,
        });
      }
    }

    // Dark foreground rocks in the bottom corners, close to the camera.
    {
      const z = cameraDistance - 5;
      const { halfWidth } = extents(z);
      rocks.push({
        shape: side < 0 ? 2 : 3,
        position: [view.x + side * halfWidth * 0.98, WATER_LEVEL + 0.05, z],
        rotation: spin(),
        // Sized to the view: on narrow screens they shrink instead of closing the frame.
        scale: [halfWidth * 0.3, Math.min(0.62, halfWidth * 0.3), Math.min(0.9, halfWidth * 0.4)],
      });
    }
  }

  // Distant mushroom-like formations, simple and softened by haze; none
  // directly behind the sphere.
  const pillars: readonly (readonly [number, number, number])[] = [
    [-6.5, -17, 1],
    [6.4, -21, 1.1],
    [-12.5, -25, 1.2],
    [12, -15.5, 0.9],
    [3.6, -31, 0.8],
    [-3.8, -34, 0.75],
  ];
  for (const [x, z, s] of pillars) {
    rocks.push({
      shape: 5,
      position: [x, WATER_LEVEL + 2.3 * s, z],
      rotation: spin(),
      scale: [0.55 * s, 2.6 * s, 0.55 * s],
    });
    rocks.push({
      shape: 3,
      position: [x + between(-0.3, 0.3), WATER_LEVEL + 4.9 * s, z],
      rotation: spin(),
      scale: [2.0 * s, 0.7 * s, 1.8 * s],
    });
  }
  glows.push({
    centre: [6.4, WATER_LEVEL + 0.25, -20],
    spread: [1.2, 0.3, 0.8],
    count: 18,
    violet: true,
  });
  glows.push({
    centre: [-6.5, WATER_LEVEL + 0.2, -16.5],
    spread: [1, 0.25, 0.6],
    count: 14,
    violet: false,
  });

  // Small rocks breaking the water, kept clear of the sphere's reflection.
  const scattered: readonly (readonly [number, number, number])[] = [
    [-2.9, -0.6, 0.5],
    [3.2, 1.4, 0.4],
    [-2.1, -5.2, 0.6],
    [2.6, -7.4, 0.7],
    [-4.4, 2.6, 0.45],
    [4.8, -3.2, 0.55],
  ];
  for (const [x, z, s] of scattered) {
    rocks.push({
      shape: 2 + Math.floor(random() * 2),
      position: [x, WATER_LEVEL + 0.02, z],
      rotation: spin(),
      scale: [s * 1.4, s * 0.55, s],
    });
  }

  return { rocks, glows };
}

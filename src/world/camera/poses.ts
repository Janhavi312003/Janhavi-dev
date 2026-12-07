import type { HomeLayout, Point } from '../../app/layout/homeLayout.ts';
import { WATER_LEVEL } from '../../config/environment.ts';
import { EASE } from '../../config/motion.ts';
import { cubicBezier } from '../../lib/easing.ts';
import { SPHERE_RADIUS } from '../sphere/constants.ts';

/**
 * Camera framing and travel (ARCHITECTURE §7, INTERACTIONS §5), as plain
 * math so it can be tested without a renderer. The home camera looks
 * straight down -z; the sphere sits at the origin.
 */

export type Vec3 = readonly [number, number, number];

export interface Pose {
  readonly position: Vec3;
  /** The point the camera looks at. */
  readonly target: Vec3;
}

const tanHalf = (fov: number) => Math.tan((fov * Math.PI) / 360);

/** Home pose: the sphere appears at the layout's centre and radius. */
export function homePose(layout: HomeLayout, fov: number): Pose {
  const t = tanHalf(fov);
  const aspect = layout.width / Math.max(1, layout.height);
  // Silhouette radius on screen → camera distance (exact for a sphere).
  const tangent = (layout.sphere.r / (layout.height / 2)) * t;
  const distance = SPHERE_RADIUS / Math.sin(Math.atan(tangent));
  const ndcX = (layout.sphere.cx / layout.width) * 2 - 1;
  const ndcY = 1 - (layout.sphere.cy / layout.height) * 2;
  const x = -ndcX * distance * t * aspect;
  const y = -ndcY * distance * t;
  return { position: [x, y, distance], target: [x, y, 0] };
}

/** Screen position (CSS px) of a world point, for a camera looking down -z. */
export function projectToScreen(layout: HomeLayout, pose: Pose, fov: number, world: Vec3): Point {
  const t = tanHalf(fov);
  const aspect = layout.width / Math.max(1, layout.height);
  const depth = pose.position[2] - world[2];
  const ndcX = (world[0] - pose.position[0]) / (depth * t * aspect);
  const ndcY = (world[1] - pose.position[1]) / (depth * t);
  return { x: ((ndcX + 1) / 2) * layout.width, y: ((1 - ndcY) / 2) * layout.height };
}

/** World point at depth z under a screen position (CSS px). */
export function screenToWorld(
  layout: HomeLayout,
  pose: Pose,
  fov: number,
  point: Point,
  z: number,
): Vec3 {
  const t = tanHalf(fov);
  const aspect = layout.width / Math.max(1, layout.height);
  const depth = pose.position[2] - z;
  const ndcX = (point.x / layout.width) * 2 - 1;
  const ndcY = 1 - (point.y / layout.height) * 2;
  return [pose.position[0] + ndcX * depth * t * aspect, pose.position[1] + ndcY * depth * t, z];
}

/** PROVISIONAL: how close the camera comes to a destination node. */
const ARRIVAL_DISTANCE = 2.6;
/** PROVISIONAL: the least half-width of view at the destination (world units). */
const ARRIVAL_HALF_WIDTH = 0.62;

interface Basis {
  readonly forward: Vec3;
  readonly right: Vec3;
  readonly up: Vec3;
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const normalise = (a: Vec3): Vec3 => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** Camera axes for a pose, as three's lookAt builds them (world up = +y). */
function basis(pose: Pose): Basis {
  const forward = normalise(sub(pose.target, pose.position));
  const right = normalise(cross(forward, [0, 1, 0]));
  return { forward, right, up: cross(right, forward) };
}

/** Normalised device coordinates (-1..1, y up) of a world point seen from a pose. */
export function projectFromPose(pose: Pose, fov: number, aspect: number, world: Vec3) {
  const t = tanHalf(fov);
  const { forward, right, up } = basis(pose);
  const relative = sub(world, pose.position);
  const depth = dot(relative, forward);
  return { x: dot(relative, right) / (depth * t * aspect), y: dot(relative, up) / (depth * t) };
}

export interface FramingOptions {
  readonly fov: number;
  readonly aspect: number;
  /** Where the node should appear (NDC), clear of the destination panel. */
  readonly focus: { readonly x: number; readonly y: number };
  /**
   * Swings the arrival around the node's vertical axis (radians; negative
   * comes in from the left, looking right). Destinations with their own
   * composition use it to keep the home sphere and its reflection out of
   * frame. 0 or omitted: approach from the home view's side.
   */
  readonly approachYaw?: number;
}

/**
 * PROVISIONAL (Phase 6 review): arrival yaw for destinations whose scene
 * composition replaces the node orb. −75° keeps the home sphere and its
 * water reflection outside the frame at desktop, tablet and phone sizes,
 * with the composition held at the same screen position.
 */
export const ARRIVAL_YAW: { readonly contact: number } = {
  contact: (-75 * Math.PI) / 180,
};

/** Rotates a vector about the world y axis. */
function yaw(v: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
}

/**
 * Destination pose: close to the node, approached from the home view's side,
 * slightly above. With framing options, the camera aims beside the node so
 * the node appears at `focus`, in the part of the screen the panel leaves
 * open (Phase 6).
 */
export function destinationPose(home: Pose, node: Vec3, framing?: FramingOptions): Pose {
  const [dx, dy, dz] = yaw(sub(home.position, node), framing?.approachYaw ?? 0);
  const length = Math.hypot(dx, dy, dz) || 1;
  // Narrow screens stand further back so the destination fits their width.
  const distance = framing
    ? Math.max(ARRIVAL_DISTANCE, ARRIVAL_HALF_WIDTH / (tanHalf(framing.fov) * framing.aspect))
    : ARRIVAL_DISTANCE;
  const position: Vec3 = [
    node[0] + (dx / length) * distance,
    node[1] + (dy / length) * distance + 0.25,
    node[2] + (dz / length) * distance,
  ];
  if (!framing) return { position, target: node };
  const t = tanHalf(framing.fov);
  let target: Vec3 = node;
  // A few refinements: shifting the aim point turns the camera slightly.
  for (let i = 0; i < 4; i += 1) {
    const at = projectFromPose({ position, target }, framing.fov, framing.aspect, node);
    const { right, up, forward } = basis({ position, target });
    const depth = dot(sub(node, position), forward);
    const ex = (framing.focus.x - at.x) * depth * t * framing.aspect;
    const ey = (framing.focus.y - at.y) * depth * t;
    target = [
      target[0] - right[0] * ex - up[0] * ey,
      target[1] - right[1] * ex - up[1] * ey,
      target[2] - right[2] * ex - up[2] * ey,
    ];
  }
  return { position, target };
}

const ease = cubicBezier(...EASE.inOut);

/**
 * A smooth organic trajectory from one pose to another: a cubic Bézier that
 * bows sideways and upward instead of a straight zoom, with the strong
 * ease-in-out (gradual acceleration and deceleration). It always starts from
 * `from` exactly, so an interrupted move redirects from where the camera is.
 */
export function travelPath(from: Pose, to: Pose): (t: number) => Pose {
  const d: Vec3 = [
    to.position[0] - from.position[0],
    to.position[1] - from.position[1],
    to.position[2] - from.position[2],
  ];
  const length = Math.hypot(...d);
  // Sideways: horizontal perpendicular to the direction of travel.
  const sideLength = Math.hypot(d[0], d[2]) || 1;
  const side: Vec3 = [-d[2] / sideLength, 0, d[0] / sideLength];
  const bend = (k: number, lift: number): Vec3 => [
    side[0] * length * k,
    length * lift,
    side[2] * length * k,
  ];
  const b1 = bend(0.16, 0.1);
  const b2 = bend(0.1, 0.07);
  const c1: Vec3 = [
    from.position[0] + d[0] * 0.33 + b1[0],
    from.position[1] + d[1] * 0.33 + b1[1],
    from.position[2] + d[2] * 0.33 + b1[2],
  ];
  const c2: Vec3 = [
    from.position[0] + d[0] * 0.72 + b2[0],
    from.position[1] + d[1] * 0.72 + b2[1],
    from.position[2] + d[2] * 0.72 + b2[2],
  ];
  return (raw: number) => {
    if (raw <= 0) return from;
    const t = ease(Math.min(1, raw));
    const u = 1 - t;
    const position = [0, 1, 2].map(
      (i) =>
        u * u * u * (from.position[i] ?? 0) +
        3 * u * u * t * (c1[i] ?? 0) +
        3 * u * t * t * (c2[i] ?? 0) +
        t * t * t * (to.position[i] ?? 0),
    ) as unknown as Vec3;
    const target = [0, 1, 2].map(
      (i) => (from.target[i] ?? 0) + ((to.target[i] ?? 0) - (from.target[i] ?? 0)) * t,
    ) as unknown as Vec3;
    return { position, target };
  };
}

/** PROVISIONAL: depth of the navigation nodes, just in front of the sphere's centre plane. */
export const NODE_Z = 0.3;

/** Nodes stay above the water: they float, like the sphere. */
const NODE_MIN_Y = WATER_LEVEL + 0.35;

/**
 * World position of a navigation node (or the Home marker) under its HTML
 * control. A node that would sit below the water is moved toward the camera
 * along the same line of sight, so it stays above the surface and still
 * appears exactly under its control.
 */
export function nodeWorld(layout: HomeLayout, home: Pose, fov: number, point: Point): Vec3 {
  const p = screenToWorld(layout, home, fov, point, NODE_Z);
  if (p[1] >= NODE_MIN_Y || p[1] >= home.position[1]) return p;
  const k = (NODE_MIN_Y - home.position[1]) / (p[1] - home.position[1]);
  return [
    home.position[0] + (p[0] - home.position[0]) * k,
    NODE_MIN_Y,
    home.position[2] + (p[2] - home.position[2]) * k,
  ];
}

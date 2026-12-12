import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';

/**
 * The journey (prototype P1, D-024): one continuous camera path through the
 * cave with six natural stopping points (D-025). The glass sphere stays at
 * Home (D-032).
 *
 * Progress is a float in [0, LAST]: an integer is a destination, anything in
 * between is travel. Scroll, touch, keyboard and direct navigation all write
 * a *target*; the camera eases its *progress* toward it every frame.
 */

export type StopId = 'home' | 'skills' | 'experience' | 'projects' | 'career' | 'contact';

export type Vec3 = readonly [number, number, number];

export interface Stop {
  readonly id: StopId;
  readonly label: string;
  readonly path: string;
  /** Camera position at the stop (desktop framing). */
  readonly camera: Vec3;
  /** What the camera looks at: the centre of the destination's place. */
  readonly target: Vec3;
  /** Extra path points on the way to the next stop (to steer around things). */
  readonly via?: readonly Vec3[];
  /**
   * The place is framed in the centre of a wide screen, not beside the text
   * (Skills' orbit, D-046; Projects' network, D-047).
   */
  readonly centred?: boolean;
}

/**
 * The route (D-031, D-032): Home frames the glass sphere at the origin. The
 * camera then swims past the sphere on its left and follows the open
 * corridor of the cave (-z), where every other destination is its own place.
 * The last stop rises toward the light. Places: `places/` (same coordinates).
 */
export const STOPS: readonly Stop[] = [
  {
    id: 'home',
    label: 'Home',
    path: '/',
    camera: [0, 0.2, 7.4],
    target: [0, 0, 0],
    via: [[-2.6, 0.45, 0.4]],
  },
  {
    id: 'skills',
    label: 'Skills',
    path: '/skills',
    camera: [-1.6, 0.5, -5.2],
    target: [0.9, -0.3, -11],
    // Keeps left of the crystal cluster on the way to Projects.
    via: [[-2.1, 0.65, -10.3]],
    centred: true,
  },
  // Projects comes before Experience (owner, 2026-12-11; D-055). The two
  // places traded positions along the cave; each keeps its own framing.
  {
    id: 'projects',
    label: 'Projects',
    path: '/projects',
    camera: [-0.6, 0.5, -12.5],
    target: [1.4, 0.4, -20.5],
    via: [[-1.9, 0.8, -19.5]],
    centred: true,
  },
  {
    id: 'experience',
    label: 'Experience',
    path: '/experience',
    camera: [-1.8, 0.7, -21.5],
    target: [1.1, -0.7, -28.5],
  },
  {
    id: 'career',
    label: 'Career',
    path: '/career',
    camera: [-1.3, 0.9, -31.5],
    target: [0.8, 1.0, -38],
  },
  {
    id: 'contact',
    label: 'Contact',
    path: '/contact',
    camera: [-0.4, 2.6, -34.5],
    target: [0.4, 6.0, -41],
  },
];

export const LAST = STOPS.length - 1;

/** Index of a destination in the route. */
export const stopIndex = (id: StopId): number => STOPS.findIndex((stop) => stop.id === id);

/** Signed camera speed in stops per second (written by the camera each frame). */
export const travel = { velocity: 0 };

export const clampProgress = (p: number): number => Math.min(LAST, Math.max(0, p));

/** Uniform Catmull-Rom through a list of points, t in [0, points - 1]. */
function catmull(points: readonly Vec3[], t: number): [number, number, number] {
  const last = points.length - 1;
  const clamped = Math.min(last, Math.max(0, t));
  const i = Math.min(last - 1, Math.floor(clamped));
  const u = clamped - i;
  const origin: Vec3 = [0, 0, 0];
  const p1 = points[i] ?? origin;
  const p0 = points[Math.max(0, i - 1)] ?? p1;
  const p2 = points[i + 1] ?? p1;
  const p3 = points[Math.min(last, i + 2)] ?? p2;
  const u2 = u * u;
  const u3 = u2 * u;
  const out: [number, number, number] = [0, 0, 0];
  for (let k = 0; k < 3; k += 1) {
    const a = p0[k] ?? 0;
    const b = p1[k] ?? 0;
    const c = p2[k] ?? 0;
    const d = p3[k] ?? 0;
    out[k] =
      0.5 *
      (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
  }
  return out;
}

// The camera path: every stop's camera, with its via points after it.
const CAMERA_POINTS: Vec3[] = [];
const STOP_INDEX: number[] = [];
for (const stop of STOPS) {
  STOP_INDEX.push(CAMERA_POINTS.length);
  CAMERA_POINTS.push(stop.camera);
  if (stop !== STOPS[LAST]) CAMERA_POINTS.push(...(stop.via ?? []));
}
const TARGET_POINTS: Vec3[] = STOPS.map((stop) => stop.target);

/** Camera position along the path (desktop framing). */
function cameraAt(progress: number): [number, number, number] {
  const p = clampProgress(progress);
  const i = Math.min(LAST - 1, Math.floor(p));
  const u = p - i;
  const from = STOP_INDEX[i] ?? 0;
  const to = STOP_INDEX[i + 1] ?? from;
  return catmull(CAMERA_POINTS, from + u * (to - from));
}

export interface Pose {
  readonly position: readonly [number, number, number];
  readonly target: readonly [number, number, number];
  /**
   * Horizontal frame shift as a fraction of the frame width. Negative moves
   * the subject right, leaving the left side for the destination panel.
   */
  readonly shift: number;
}

/** Narrow (portrait) screens: panel below, subject centred and higher. */
export const NARROW_ASPECT = 0.9;

/** Wide screens: the subject sits this far right of centre, beside the text. */
export const SIDE_SHIFT = -0.17;

/** Portrait: how far below the subject the camera looks, per unit of distance. */
export const LOOK_BELOW = 0.1;

/**
 * Portrait: how much further back the camera stands than on a wide screen,
 * so the subject fits the band between the navigation and the panel.
 */
export function portraitBack(aspect: number): number {
  return 1 + (NARROW_ASPECT - aspect) * 1.6;
}

/**
 * How centred the framing is at a point of the journey: 1 at a centred stop,
 * 0 at the others, easing between them as the panels do.
 */
export function centring(progress: number): number {
  let weight = 0;
  STOPS.forEach((stop, index) => {
    if (stop.centred) weight = Math.max(weight, panelVisibility(progress, index));
  });
  return weight;
}

/** Camera pose along the path. Pure: tested without a renderer. */
export function poseAt(progress: number, aspect: number): Pose {
  const camera = cameraAt(progress);
  const target = catmull(TARGET_POINTS, clampProgress(progress));
  if (aspect >= NARROW_ASPECT) {
    return { position: camera, target, shift: SIDE_SHIFT * (1 - centring(progress)) };
  }
  // Portrait: stand further back along the line of sight so the subject fits
  // the band between the navigation and the panel, and look below it so it
  // sits in the upper part of the screen.
  const back = portraitBack(aspect);
  const position: [number, number, number] = [
    target[0] + (camera[0] - target[0]) * back,
    target[1] + (camera[1] - target[1]) * back,
    target[2] + (camera[2] - target[2]) * back,
  ];
  const distance = Math.hypot(
    position[0] - target[0],
    position[1] - target[1],
    position[2] - target[2],
  );
  return {
    position,
    target: [target[0], target[1] - distance * LOOK_BELOW, target[2]],
    shift: 0,
  };
}

/**
 * Unity-style SmoothDamp: eases in and out, and caps speed so a long direct
 * jump reads as travel rather than a whip-pan.
 */
export function smoothDamp(
  current: number,
  target: number,
  velocity: number,
  smoothTime: number,
  maxSpeed: number,
  dt: number,
): { value: number; velocity: number } {
  const st = Math.max(0.0001, smoothTime);
  const omega = 2 / st;
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const maxChange = maxSpeed * st;
  const change = Math.max(-maxChange, Math.min(maxChange, current - target));
  const clampedTarget = current - change;
  const temp = (velocity + omega * change) * dt;
  let nextVelocity = (velocity - omega * temp) * exp;
  let value = clampedTarget + (change + temp) * exp;
  // Never overshoot the target.
  if (target - current > 0 === value > target) {
    value = target;
    nextVelocity = (value - target) / Math.max(dt, 1e-6);
  }
  return { value, velocity: nextVelocity };
}

/**
 * Where travel comes to rest when input stops: the nearest stop, biased in
 * the direction of travel so a deliberate nudge moves on to the next stop.
 */
export function settle(target: number, direction: number): number {
  const t = clampProgress(target);
  const base = Math.floor(t);
  const frac = t - base;
  if (direction > 0) return clampProgress(frac > 0.22 ? base + 1 : base);
  if (direction < 0) return clampProgress(frac < 0.78 ? base : base + 1);
  return clampProgress(Math.round(t));
}

/** 0..1 visibility of a destination's panel for the current progress. */
export function panelVisibility(progress: number, index: number): number {
  const d = Math.abs(progress - index);
  if (d <= 0.06) return 1;
  if (d >= 0.32) return 0;
  const t = (d - 0.06) / 0.26;
  return 1 - t * t * (3 - 2 * t);
}

export function indexForPath(pathname: string): number {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const found = STOPS.findIndex((s) => s.path === clean);
  return found < 0 ? 0 : found;
}

export interface JourneyState {
  /** Where travel is heading (written by input). */
  readonly target: number;
  /** Where the camera is (written by the scene every frame). */
  readonly progress: number;
  /** Nearest stop to the camera. */
  readonly nearest: number;
  /** The stop the camera has come to rest at, or null while travelling. */
  readonly arrived: number | null;
  /** Bumped by a reduced-motion cut so the HTML can fade. */
  readonly cut: number;
}

const initial = indexForPath(typeof window === 'undefined' ? '/' : window.location.pathname);

export const journey = createStore<JourneyState>(() => ({
  target: initial,
  progress: initial,
  nearest: initial,
  arrived: initial,
  cut: 0,
}));

export const journeyActions = {
  /** Direct navigation to a destination. */
  goTo(index: number, reducedMotion: boolean): void {
    const target = clampProgress(Math.round(index));
    if (reducedMotion) {
      // No travel under reduced motion: cut straight to the destination.
      journey.setState((s) => ({
        target,
        progress: target,
        nearest: target,
        arrived: target,
        cut: s.cut + 1,
      }));
      return;
    }
    journey.setState({ target });
  },
  step(direction: 1 | -1, reducedMotion: boolean): void {
    const { target, arrived } = journey.getState();
    const from = arrived ?? Math.round(target);
    journeyActions.goTo(from + direction, reducedMotion);
  },
  /** Continuous input (wheel, touch): moves the target freely. */
  nudge(delta: number): void {
    journey.setState((s) => ({ target: clampProgress(s.target + delta) }));
  },
  settle(direction: number): void {
    journey.setState((s) => ({ target: settle(s.target, direction) }));
  },
  /** Written by the camera once per frame. */
  frame(progress: number, moving: boolean): void {
    const nearest = Math.round(progress);
    const arrived = !moving && Math.abs(progress - nearest) < 0.004 ? nearest : null;
    const s = journey.getState();
    if (s.progress === progress && s.nearest === nearest && s.arrived === arrived) return;
    journey.setState({ progress, nearest, arrived });
  },
};

export function useJourney<T>(selector: (state: JourneyState) => T): T {
  return useStore(journey, selector);
}

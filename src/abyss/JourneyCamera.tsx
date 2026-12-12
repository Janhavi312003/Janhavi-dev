import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { PerspectiveCamera, Vector3 } from 'three';
import { useReducedMotion } from '../state/motion.ts';
import { renderActions, renderState } from '../state/render.ts';
import { SPHERE_RADIUS } from '../world/sphere/constants.ts';
import { dive, focus } from './focus.ts';
import { journey, journeyActions, poseAt, smoothDamp, travel } from './journey.ts';

/** Seconds to ease most of the way to the target. */
const SMOOTH_TIME = 0.7;
/** Travel speed cap, in stops per second: a long jump reads as travel. */
const MAX_SPEED = 2.0;

/**
 * Orbit at Home (owner, 2026-12-07: "feel like we are revolving around the
 * sphere"): the camera swings slowly around the sphere and leans toward the
 * pointer. It fades out as the visitor leaves Home and is off under reduced
 * motion. PROVISIONAL values.
 */
const ORBIT = {
  /** Radians either side of the home view. */
  swing: 0.42,
  /** Seconds for one full swing there and back. */
  period: 34,
  /** Extra radians the pointer can add, sideways and up. */
  pointerYaw: 0.22,
  pointerPitch: 0.1,
  /** Progress at which the orbit has fully faded. */
  fadeBy: 0.6,
};

/**
 * The dive into the Projects network when a project file opens (owner,
 * 2026-12-08: "use the environment for 3D cinematic animation", D-048): a
 * slow push-in toward the chosen project, a slight drift while the file is
 * open, and the same move back out on close. Off under reduced motion.
 * PROVISIONAL values.
 */
const DIVE = {
  /** Seconds to ease most of the way in or out. */
  smooth: 0.65,
  /** Fraction of the way from the stop's camera to its target. */
  push: 0.52,
  /** World units across and up for a project at the frame's edge. */
  across: 3.4,
  up: 1.9,
  /** Drift while the file is open: world units, and seconds per sway. */
  drift: 0.09,
  driftPeriod: 14,
};

const forward = new Vector3();
const right = new Vector3();
const upward = new Vector3();
const offset = new Vector3();
const lookAt = new Vector3();
const homeView = new PerspectiveCamera();
const sphereCentre = new Vector3();
const WORLD_UP = new Vector3(0, 1, 0);

/**
 * Moves the camera along the journey path (D-024). Input writes a target;
 * every frame the camera eases its progress toward it, so wheel, touch,
 * keys and direct navigation all share one continuous, interruptible move.
 */
export function JourneyCamera() {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const rig = useRef({
    progress: journey.getState().progress,
    velocity: 0,
    cut: journey.getState().cut,
  });
  const reducedMotion = useReducedMotion();
  // Pointer in normalised device coordinates, raw and eased.
  const pointer = useRef({ x: 0, y: 0, easedX: 0, easedY: 0 });
  // The dive into the Projects network: how far in, and where it heads.
  const diveRig = useRef({ weight: 0, velocity: 0, x: 0.5, y: 0.5 });
  // Clock time when the scene first showed: the swing starts there, from the
  // home view, so the first live frame matches the poster still (D-049).
  const swingFrom = useRef<number | null>(null);

  // Opening or closing a project file wakes the frame loop.
  useEffect(
    () =>
      focus.subscribe(() => {
        invalidate();
      }),
    [invalidate],
  );

  // The canvas takes no pointer events (the HTML is on top): listen on the window.
  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      pointer.current.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (event.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  // An on-demand frame loop sleeps between frames: wake it when travel starts.
  useEffect(
    () =>
      journey.subscribe((state, previous) => {
        if (state.target !== previous.target || state.cut !== previous.cut) invalidate();
      }),
    [invalidate],
  );

  useFrame((frameState, delta) => {
    const state = journey.getState();
    const current = rig.current;
    if (state.cut !== current.cut) {
      // Reduced motion: no travel, the camera is simply there.
      current.cut = state.cut;
      current.progress = state.target;
      current.velocity = 0;
    }

    // Real elapsed time keeps travel speed independent of frame rate; the cap
    // only stops a jump after the tab was in the background.
    const dt = Math.min(delta, 0.25);
    const next = smoothDamp(
      current.progress,
      state.target,
      current.velocity,
      SMOOTH_TIME,
      MAX_SPEED,
      dt,
    );
    // Snap the last imperceptible fraction so arrival is declared promptly.
    const moving = Math.abs(next.value - state.target) > 1e-3 || Math.abs(next.velocity) > 5e-3;
    current.progress = moving ? next.value : state.target;
    current.velocity = moving ? next.velocity : 0;
    travel.velocity = current.velocity;

    const pose = poseAt(current.progress, size.width / Math.max(1, size.height));
    camera.position.set(...pose.position);

    const weight = reducedMotion ? 0 : 1 - smoothstep(0, ORBIT.fadeBy, current.progress);
    if (weight > 0) {
      const p = pointer.current;
      const ease = 1 - Math.exp(-dt * 2.5);
      p.easedX += (p.x - p.easedX) * ease;
      p.easedY += (p.y - p.easedY) * ease;
      const clock = frameState.clock.elapsedTime;
      if (swingFrom.current === null && renderState.getState().sceneReady) {
        swingFrom.current = clock;
      }
      const time = swingFrom.current === null ? 0 : clock - swingFrom.current;
      const yaw =
        weight *
        (Math.sin((time / ORBIT.period) * Math.PI * 2) * ORBIT.swing + p.easedX * ORBIT.pointerYaw);
      const pitch = weight * -p.easedY * ORBIT.pointerPitch;
      // Turn the camera around the point it looks at (the sphere at Home).
      const [tx, , tz] = pose.target;
      const dx = camera.position.x - tx;
      const dz = camera.position.z - tz;
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      const radius = Math.hypot(dx, dz);
      camera.position.set(
        tx + dx * cos + dz * sin,
        camera.position.y + Math.sin(pitch) * radius,
        tz - dx * sin + dz * cos,
      );
    }
    // Dive toward the open project, then back out (D-048).
    const aim = focus.getState();
    const d = diveRig.current;
    const goal = aim.project !== null && !reducedMotion ? 1 : 0;
    const eased = smoothDamp(d.weight, goal, d.velocity, DIVE.smooth, 3, dt);
    const settle = 1 - Math.exp(-dt * 2.2);
    d.x += (aim.x - d.x) * settle;
    d.y += (aim.y - d.y) * settle;
    const diving =
      Math.abs(eased.value - goal) > 1e-3 ||
      Math.abs(eased.velocity) > 1e-3 ||
      (goal > 0 && (Math.abs(aim.x - d.x) > 1e-3 || Math.abs(aim.y - d.y) > 1e-3));
    d.weight = diving ? eased.value : goal;
    d.velocity = diving ? eased.velocity : 0;
    dive.weight = d.weight;
    lookAt.set(...pose.target);
    if (d.weight > 0) {
      const w = d.weight;
      forward.subVectors(lookAt, camera.position);
      const reach = forward.length();
      forward.normalize();
      right.crossVectors(forward, WORLD_UP).normalize();
      upward.crossVectors(right, forward);
      const sway = Math.sin((frameState.clock.elapsedTime / DIVE.driftPeriod) * Math.PI * 2);
      offset
        .copy(right)
        .multiplyScalar((d.x - 0.5) * DIVE.across + sway * DIVE.drift)
        .addScaledVector(upward, (0.5 - d.y) * DIVE.up);
      camera.position
        .addScaledVector(forward, reach * DIVE.push * w)
        .addScaledVector(offset, w * 0.7);
      lookAt.addScaledVector(offset, w);
    }
    camera.lookAt(lookAt);
    // Shift the frame sideways so the sphere sits beside the text, without
    // turning the camera away from it.
    camera.setViewOffset(
      size.width,
      size.height,
      pose.shift * size.width,
      0,
      size.width,
      size.height,
    );

    // At rest at Home, publish the sphere's circle on screen (CSS px) for
    // layout checks and tests, from the home view without the slow swing.
    if (current.progress === 0 && !moving) {
      homeView.copy(camera);
      homeView.position.set(...pose.position);
      homeView.lookAt(...pose.target);
      homeView.updateMatrixWorld();
      homeView.updateProjectionMatrix();
      sphereCentre.set(0, 0, 0).project(homeView);
      const reach = homeView.position.length();
      const radius =
        ((size.height / 2) * (SPHERE_RADIUS / Math.sqrt(reach * reach - SPHERE_RADIUS ** 2))) /
        Math.tan((homeView.fov * Math.PI) / 360);
      renderActions.sphereScreen(
        [((sphereCentre.x + 1) / 2) * size.width, ((1 - sphereCentre.y) / 2) * size.height, radius]
          .map((value) => value.toFixed(1))
          .join(','),
      );
    }

    journeyActions.frame(current.progress, moving);
    // While a file is open the drift keeps the camera alive.
    if (moving || diving || d.weight > 0) invalidate();
  });

  return null;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

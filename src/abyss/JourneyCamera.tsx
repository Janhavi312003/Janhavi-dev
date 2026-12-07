import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import type { PerspectiveCamera } from 'three';
import { useReducedMotion } from '../state/motion.ts';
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
      const time = frameState.clock.elapsedTime;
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
    camera.lookAt(...pose.target);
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

    journeyActions.frame(current.progress, moving);
    if (moving) invalidate();
  });

  return null;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

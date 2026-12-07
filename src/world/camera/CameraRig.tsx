import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import type { PerspectiveCamera } from 'three';
import { destinationFocus, type HomeLayout } from '../../app/layout/homeLayout.ts';
import type { AppRoute, DestinationId } from '../../app/navigation/routes.ts';
import { CAMERA_TIMING } from '../../config/motion.ts';
import { navigationActions, navigationState } from '../../state/navigation.ts';
import { renderActions } from '../../state/render.ts';
import {
  ARRIVAL_YAW,
  destinationPose,
  homePose,
  nodeWorld,
  travelPath,
  type Pose,
} from './poses.ts';

type Stop = DestinationId | 'home';

function stopOf(route: AppRoute): Stop {
  if (route.kind === 'destination') return route.id;
  if (route.kind === 'project') return 'projects';
  return 'home';
}

function poseFor(stop: Stop, layout: HomeLayout, fov: number): Pose {
  const home = homePose(layout, fov);
  if (stop === 'home') return home;
  // The destination is framed in the part of the screen its panel leaves open.
  return destinationPose(home, nodeWorld(layout, home, fov, layout.nodes[stop]), {
    fov,
    aspect: layout.width / Math.max(1, layout.height),
    focus: destinationFocus(layout),
    // Composed destinations arrive from the side, away from the home sphere.
    ...(stop === 'contact' ? { approachYaw: ARRIVAL_YAW.contact } : {}),
  });
}

interface Rig {
  pose: Pose;
  stop: Stop;
  layout: HomeLayout;
  /** Remaining stops of the current move (destination to destination goes via home). */
  queue: Stop[];
  segment: { path: (t: number) => Pose; startedAt: number } | null;
  fading: boolean;
}

interface CameraRigProps {
  /** Reduced motion or the low profile: a short fade replaces travel. */
  readonly fade: boolean;
}

/**
 * Camera framing and transitions (ARCHITECTURE §7, INTERACTIONS §5). The
 * goal is derived every frame from the route and the current layout, so a
 * return re-frames for the current viewport instead of restoring old
 * coordinates. A new request mid-move redirects from the camera's actual
 * pose; moving between destinations routes through the navigation view.
 */
export function CameraRig({ fade }: CameraRigProps) {
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  const rig = useRef<Rig | null>(null);
  const fadeRef = useRef(fade);

  useEffect(() => {
    fadeRef.current = fade;
  }, [fade]);

  // Publish the sphere's on-screen circle (CSS px) for layout checks and tests.
  useEffect(
    () =>
      navigationState.subscribe((state, previous) => {
        if (state.layout && state.layout !== previous.layout) {
          const { cx, cy, r } = state.layout.sphere;
          renderActions.sphereScreen(`${cx.toFixed(1)},${cy.toFixed(1)},${r.toFixed(1)}`);
          invalidate();
        }
        if (state.route !== previous.route) invalidate();
      }),
    [invalidate],
  );

  useFrame(() => {
    const { layout, route } = navigationState.getState();
    if (!layout) return;
    const fov = camera.fov;
    const stop = stopOf(route);
    const now = performance.now();
    let current = rig.current;

    if (!current) {
      // First frame: start where the visitor is (a deep link starts at its destination).
      const layoutSphere = layout.sphere;
      renderActions.sphereScreen(
        `${layoutSphere.cx.toFixed(1)},${layoutSphere.cy.toFixed(1)},${layoutSphere.r.toFixed(1)}`,
      );
      current = {
        pose: poseFor(stop, layout, fov),
        stop,
        layout,
        queue: [],
        segment: null,
        fading: false,
      };
      rig.current = current;
    } else if (stop !== current.stop) {
      const between = current.stop !== 'home' && stop !== 'home';
      current.queue = between ? ['home', stop] : [stop];
      current.stop = stop;
      current.layout = layout;
      if (fadeRef.current) {
        current.segment = null;
        startFade(current, gl.domElement, camera.fov, invalidate);
      } else {
        current.segment = {
          path: travelPath(current.pose, poseFor(current.queue[0] ?? stop, layout, fov)),
          startedAt: now,
        };
      }
    } else if (layout !== current.layout) {
      // Re-frame for the new viewport; a move in progress retargets smoothly.
      current.layout = layout;
      if (current.segment) {
        current.segment = {
          path: travelPath(current.pose, poseFor(current.queue[0] ?? stop, layout, fov)),
          startedAt: now,
        };
      } else if (!current.fading) {
        current.pose = poseFor(stop, layout, fov);
      }
    }

    if (current.segment) {
      const t = (now - current.segment.startedAt) / CAMERA_TIMING.travelMs;
      current.pose = current.segment.path(t);
      if (t >= 1) {
        current.queue.shift();
        const next = current.queue[0];
        current.segment = next
          ? { path: travelPath(current.pose, poseFor(next, current.layout, fov)), startedAt: now }
          : null;
      }
      invalidate();
    }

    camera.position.set(...current.pose.position);
    camera.lookAt(...current.pose.target);
    camera.updateMatrixWorld();
    navigationActions.camera(
      current.segment || current.fading
        ? 'travelling'
        : current.stop === 'home'
          ? 'home'
          : 'destination',
    );
  });

  return null;
}

/** Reduced motion and the low profile: fade out, cut to the goal, fade in (INTERACTIONS §12). */
function startFade(current: Rig, canvas: HTMLCanvasElement, fov: number, invalidate: () => void) {
  if (current.fading) return;
  current.fading = true;
  const out = canvas.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: CAMERA_TIMING.fadeOutMs,
    easing: 'ease-in',
    fill: 'forwards',
  });
  void out.finished
    .catch(() => undefined)
    .then(() => {
      const { layout, route } = navigationState.getState();
      // Cut to wherever the visitor is now (a newer request wins).
      const latest = stopOf(route);
      if (layout) current.pose = poseFor(latest, layout, fov);
      current.stop = latest;
      current.queue = [];
      current.fading = false;
      invalidate();
      requestAnimationFrame(() => {
        canvas.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: CAMERA_TIMING.fadeInMs,
          easing: 'ease-out',
        });
        out.cancel();
      });
    });
}

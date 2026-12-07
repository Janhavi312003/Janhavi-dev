import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';
import type { HomeLayout } from '../app/layout/homeLayout.ts';
import { revealState, type RevealState } from '../app/layout/reveal.ts';
import type { AppRoute, DestinationId } from '../app/navigation/routes.ts';
import { renderState } from './render.ts';

/**
 * Navigation state shared by the HTML interface and the 3D scene
 * (ARCHITECTURE §6). The HTML writes it; the scene reads it once per frame
 * with getState(), so per-frame values never pass through React.
 */
export type NodeKey = DestinationId | 'home';

/** How the camera reaches a destination; its panel times its entrance to it. */
export type Arrival = 'travel' | 'fade' | 'none';

/**
 * Decided when a destination panel opens: a deep link (the first route)
 * arrives without travel; otherwise the camera travels, or fades under
 * reduced motion and on the low profile (INTERACTIONS §12).
 */
export function arrivalNow(reducedMotion: boolean): Arrival {
  if (!navigationState.getState().booted) return 'none';
  const { status, profile } = renderState.getState();
  if (status !== 'running') return 'none';
  return reducedMotion || profile === 'low' ? 'fade' : 'travel';
}

export type CameraPhase = 'home' | 'travelling' | 'destination';

export interface NavigationState {
  readonly route: AppRoute;
  readonly layout: HomeLayout | null;
  /** Opening scroll progress, 0..1 (INTERACTIONS §2). */
  readonly progress: number;
  /** Nodes revealed early by focus; they stay revealed. */
  readonly early: readonly NodeKey[];
  /** The navigation view has been reached; all six stay visible. */
  readonly latched: boolean;
  /** No opening (deep link, or no 3D network). */
  readonly skip: boolean;
  readonly hovered: NodeKey | null;
  /** Written by the scene's camera, for layout and tests. */
  readonly camera: CameraPhase;
  /** The first route (possibly a deep link) has been recorded. */
  readonly booted: boolean;
}

const initial: NavigationState = {
  route: { kind: 'home' },
  layout: null,
  progress: 0,
  early: [],
  latched: false,
  skip: false,
  hovered: null,
  camera: 'home',
  booted: false,
};

export const navigationState = createStore<NavigationState>(() => initial);

function set(patch: Partial<NavigationState>): void {
  const current = navigationState.getState();
  const changed = (Object.keys(patch) as (keyof NavigationState)[]).some(
    (key) => patch[key] !== current[key],
  );
  if (changed) navigationState.setState(patch);
}

export const navigationActions = {
  route(route: AppRoute): void {
    // Reaching any destination counts as reaching the navigation view.
    set(route.kind === 'home' ? { route, booted: true } : { route, latched: true, booted: true });
  },
  layout(layout: HomeLayout): void {
    set({ layout });
  },
  progress(progress: number): void {
    const clamped = Math.min(1, Math.max(0, progress));
    if (clamped >= 1) set({ progress: 1, latched: true });
    else set({ progress: clamped });
  },
  reveal(key: NodeKey): void {
    const { latched, early } = navigationState.getState();
    if (!latched && !early.includes(key)) set({ early: [...early, key] });
  },
  skip(skip: boolean): void {
    set({ skip });
  },
  hover(key: NodeKey | null): void {
    set({ hovered: key });
  },
  camera(camera: CameraPhase): void {
    set({ camera });
  },
};

/**
 * The navigation view's HTML (identity card, destination controls) stays
 * hidden while away and, when the 3D scene is running, until the camera has
 * completed its return to the home pose, so controls never float over a scene
 * that is still moving. Without a running scene (no WebGL, fallback, context
 * recovery) no frames report the camera, so the route alone decides.
 */
export function navigationViewHidden(
  route: AppRoute,
  camera: CameraPhase,
  sceneRunning: boolean,
): boolean {
  return route.kind !== 'home' || (sceneRunning && camera !== 'home');
}

export function currentReveal(state: NavigationState): RevealState {
  return revealState({
    progress: state.progress,
    early: state.early,
    latched: state.latched,
    skip: state.skip,
  });
}

export function useNavigationState<T>(selector: (state: NavigationState) => T): T {
  return useStore(navigationState, selector);
}

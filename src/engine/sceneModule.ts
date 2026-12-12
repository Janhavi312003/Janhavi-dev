import { classifyCapability, quickProbe } from './capability.ts';
import { initialProfile } from './profiles.ts';

type SceneModule = typeof import('./SceneRoot.tsx');

let pending: Promise<SceneModule> | null = null;

/** The 3D scene's code, requested once and shared. */
export function loadSceneModule(): Promise<SceneModule> {
  pending ??= import('./SceneRoot.tsx');
  return pending;
}

/**
 * Starts downloading the scene with the page itself (owner, 2026-12-08:
 * "it takes a few seconds to load the 3D", D-048). The request used to wait
 * for React's first render; now it runs alongside it. Only when the scene
 * will be used: the same rule as SceneHost.
 */
/** Starts the scene download when the scene will run; says whether it will. */
export function preloadScene(): boolean {
  if (initialProfile(classifyCapability(quickProbe())) === null) return false;
  loadSceneModule().catch(() => undefined);
  return true;
}

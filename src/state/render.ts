import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';
import { CONTEXT_RECOVERY_TIMEOUT_MS } from '../config/rendering.ts';
import {
  contextLossReducer,
  type ContextEvent,
  type ContextState,
} from '../engine/context-loss.ts';
import type { RenderingProfile } from '../engine/profiles.ts';
import { markOnce } from '../engine/metrics.ts';

/**
 * - probing: checking WebGL capability (HTML is already on screen)
 * - unavailable: no WebGL; the HTML layer is the fallback
 * - loading: the 3D chunk is downloading
 * - running: the canvas is rendering
 * - recovering: the WebGL context was lost and may be restored
 * - fallback: the 3D chunk failed to load, or context recovery failed
 */
export type RenderStatus =
  'probing' | 'unavailable' | 'loading' | 'running' | 'recovering' | 'fallback';

export interface RenderState {
  readonly status: RenderStatus;
  readonly profile: RenderingProfile | null;
  readonly software: boolean;
  /** Performance stayed poor at the low profile; offer the optional HTML version (INTERACTIONS §13). */
  readonly offerHtmlVersion: boolean;
  readonly context: ContextState;
  /** Hologram lifecycle, updated only on change (never per frame). */
  readonly hologramStage: 'pending' | 'assembling' | 'morphing' | 'static';
  readonly hologramParticles: number;
  readonly hologramPointer: 'idle' | 'active';
  /** Sphere centre and radius on screen in CSS pixels: "cx,cy,r". */
  readonly sphereScreen: string;
  /** The first frame with the environment and sphere has been presented. */
  readonly sceneReady: boolean;
}

const initial: RenderState = {
  status: 'probing',
  profile: null,
  software: false,
  offerHtmlVersion: false,
  context: { status: 'running' },
  hologramStage: 'pending',
  hologramParticles: 0,
  hologramPointer: 'idle',
  sphereScreen: '',
  sceneReady: false,
};

export const renderState = createStore<RenderState>(() => initial);

export const renderActions = {
  probed(profile: RenderingProfile | null, software: boolean): void {
    renderState.setState({
      profile,
      software,
      status: profile === null ? 'unavailable' : 'loading',
    });
  },
  /** The scene's own context reports software rendering: start low. */
  softwareDetected(): void {
    renderState.setState({ software: true, profile: 'low' });
  },
  started(): void {
    renderState.setState({ status: 'running', context: { status: 'running' } });
  },
  sceneReady(): void {
    if (renderState.getState().sceneReady) return;
    markOnce('scene-ready');
    renderState.setState({ sceneReady: true });
  },
  failed(): void {
    renderState.setState({ status: 'fallback' });
  },
  setProfile(profile: RenderingProfile): void {
    renderState.setState({ profile });
  },
  offerHtmlVersion(): void {
    renderState.setState({ offerHtmlVersion: true });
  },
  hologram(
    patch: Partial<Pick<RenderState, 'hologramStage' | 'hologramParticles' | 'hologramPointer'>>,
  ): void {
    const current = renderState.getState();
    const changed = (Object.keys(patch) as (keyof typeof patch)[]).some(
      (key) => patch[key] !== current[key],
    );
    if (changed) renderState.setState(patch);
  },
  sphereScreen(value: string): void {
    if (renderState.getState().sphereScreen !== value)
      renderState.setState({ sphereScreen: value });
  },
  context(event: ContextEvent): void {
    const current = renderState.getState();
    if (current.status === 'fallback' || current.status === 'unavailable') return;
    const context = contextLossReducer(current.context, event, CONTEXT_RECOVERY_TIMEOUT_MS);
    const status: RenderStatus =
      context.status === 'failed'
        ? 'fallback'
        : context.status === 'recovering'
          ? 'recovering'
          : 'running';
    renderState.setState({ context, status });
  },
};

export function useRenderState<T>(selector: (state: RenderState) => T): T {
  return useStore(renderState, selector);
}

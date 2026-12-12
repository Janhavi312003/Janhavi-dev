import { useEffect, useRef, useState, type ComponentType } from 'react';
import { useNavigationState } from '../state/navigation.ts';
import { renderActions, useRenderState } from '../state/render.ts';
import { useReducedMotion } from '../state/motion.ts';
import { classifyCapability, quickProbe } from './capability.ts';
import { frameloopFor } from './frameloop.ts';
import { initialProfile } from './profiles.ts';
import { loadSceneModule } from './sceneModule.ts';
import type { SceneRootProps } from './SceneRoot.tsx';
import { useDocumentHidden } from './visibility.ts';

/**
 * Hosts the 3D layer behind the HTML interface. It lives in the main bundle
 * but imports no three.js: the capability probe runs after the HTML has
 * rendered, and the scene loads as a separate lazy chunk (ARCHITECTURE §8).
 */
export function SceneHost() {
  const status = useRenderState((state) => state.status);
  const profile = useRenderState((state) => state.profile);
  const software = useRenderState((state) => state.software);
  const hologramStage = useRenderState((state) => state.hologramStage);
  const hologramParticles = useRenderState((state) => state.hologramParticles);
  const hologramPointer = useRenderState((state) => state.hologramPointer);
  const sphereScreen = useRenderState((state) => state.sphereScreen);
  const sceneReady = useRenderState((state) => state.sceneReady);
  const camera = useNavigationState((state) => state.camera);
  const reducedMotion = useReducedMotion();
  const hidden = useDocumentHidden();
  const frameloop = frameloopFor({ hidden, reducedMotion });

  const [SceneRoot, setSceneRoot] = useState<ComponentType<SceneRootProps> | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    // No throwaway context: it blocked the first paint for over a second.
    // Software rendering is detected from the scene's own context instead.
    const capability = classifyCapability(quickProbe());
    const startProfile = initialProfile(capability);
    renderActions.probed(startProfile, capability.software);
    if (startProfile === null) return;

    // Usually already on its way: main.tsx starts the download (D-048).
    loadSceneModule()
      .then((module) => {
        setSceneRoot(() => module.SceneRoot);
      })
      .catch(() => {
        renderActions.failed();
      });
  }, []);

  const sceneActive = status === 'loading' || status === 'running' || status === 'recovering';

  return (
    <div
      className="scene-layer"
      aria-hidden="true"
      data-scene-layer=""
      data-render-status={status}
      data-render-profile={profile ?? ''}
      data-render-software={String(software)}
      data-frameloop={frameloop}
      data-hologram-stage={hologramStage}
      data-hologram-particles={hologramParticles > 0 ? String(hologramParticles) : ''}
      data-hologram-pointer={hologramPointer}
      data-sphere-screen={sphereScreen}
      data-scene-ready={String(sceneReady)}
      data-camera={camera}
    >
      {sceneActive && SceneRoot !== null && profile !== null ? (
        <SceneRoot profile={profile} frameloop={frameloop} reducedMotion={reducedMotion} />
      ) : null}
    </div>
  );
}

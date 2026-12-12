import { Canvas, useFrame } from '@react-three/fiber';
import { Component, useEffect, useRef, useState, type ReactNode } from 'react';
import { ENVIRONMENT } from '../config/environment.ts';
import { CONTEXT_RECOVERY_TIMEOUT_MS, QUALITY } from '../config/rendering.ts';
import { renderActions, useRenderState } from '../state/render.ts';
import { CAMERA_FOV } from '../world/camera/homeFraming.ts';
import { JourneyCamera } from '../abyss/JourneyCamera.tsx';
import { journey, useJourney } from '../abyss/journey.ts';
import { Places } from '../abyss/places/Places.tsx';
import { TravelMotes } from '../abyss/TravelMotes.tsx';
import { Environment } from '../world/environment/Environment.tsx';
import { Hologram } from '../world/hologram/Hologram.tsx';
import { SHARED_VERSION } from '../world/shared.ts';
import { GlassSphere } from '../world/sphere/GlassSphere.tsx';
import { Warm } from '../world/Warm.tsx';
import type { Frameloop } from './frameloop.ts';
import { classifyCapability, rendererOf } from './capability.ts';
import { markOnce } from './metrics.ts';
import { profileSettings, type RenderingProfile } from './profiles.ts';
import { createQualityController } from './quality.ts';

// Evaluated when this lazy chunk arrives.
markOnce('scene-chunk-loaded');

export interface SceneRootProps {
  readonly profile: RenderingProfile;
  readonly frameloop: Frameloop;
  readonly reducedMotion: boolean;
}

/**
 * The persistent 3D canvas: one canvas and one frame loop for the whole
 * visit (ARCHITECTURE §1, §8): the underwater environment, the stationary
 * glass sphere and the internal hologram.
 */
export function SceneRoot({ profile, frameloop, reducedMotion }: SceneRootProps) {
  const { maxDpr } = profileSettings(profile);
  // Load order (owner, 2026-12-07: "load quickly"): a visitor who lands on
  // Home sees the Home environment as soon as its own shaders compile; the
  // other destinations compile afterwards (LaterPlaces). A deep link to
  // another destination keeps everything in one batch, so its place never
  // pops in after the canvas appears.
  const [startsAtHome] = useState(() => journey.getState().progress < 0.5);
  const detach = useRef<(() => void) | null>(null);

  useEffect(
    () => () => {
      detach.current?.();
    },
    [],
  );

  return (
    <SceneBoundary>
      <Canvas
        frameloop={frameloop}
        dpr={[1, maxDpr]}
        gl={{ alpha: true, powerPreference: 'high-performance' }}
        // far: the backdrop dome (radius 80) must stay inside the frustum even when
        // the home camera stands far back on narrow screens.
        camera={{ fov: CAMERA_FOV, near: 0.1, far: 250, position: [0, 0, 7] }}
        onCreated={({ gl, camera, scene, invalidate }) => {
          // Dev-only inspection handle for visual debugging; stripped from builds.
          if (import.meta.env.DEV)
            Object.assign(window, { __abyss: { scene, gl, camera, invalidate } });
          // Reading shader status after every compile waits for the driver
          // (1.8 s measured on an integrated GPU). Keep it for development only.
          gl.debug.checkShaderErrors = import.meta.env.DEV;
          // Software rendering is read from this context (no throwaway probe).
          const context = gl.getContext();
          const capability = classifyCapability({
            webgl2: true,
            webgl1: true,
            renderer: rendererOf(context),
            maxTextureSize: null,
          });
          if (capability.software && profile !== 'low') renderActions.softwareDetected();
          // The main view sees every render layer; extra passes see subsets.
          camera.layers.enableAll();
          detach.current = watchContext(gl.domElement);
          renderActions.started();
        }}
      >
        {/* Prototype P1: one continuous path circling the sphere (D-024). */}
        <JourneyCamera />
        {/* Glowing motes that stream past while travelling (after the camera moves). */}
        <TravelMotes />
        <Warm onReady={bumpEnvironment}>
          <GlassSphere refraction={ENVIRONMENT[profile].refraction} />
          <Environment profile={profile} reducedMotion={reducedMotion} />
          {/* The destinations beyond Home (D-032). */}
          {startsAtHome ? null : <Places />}
        </Warm>
        {startsAtHome ? <LaterPlaces /> : null}
        <Hologram profile={profile} reducedMotion={reducedMotion} />
        <FirstFrameMark />
        <QualityMonitor initial={profile} active={frameloop === 'always'} />
      </Canvas>
    </SceneBoundary>
  );
}

/**
 * Without the throwaway probe, a context that cannot be created (a blocked
 * GPU, WebGL1 only) surfaces here: the HTML layer carries on alone.
 */
class SceneBoundary extends Component<{ readonly children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(): void {
    renderActions.failed();
  }

  override render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * The destinations beyond Home, compiled only once the Home scene is on
 * screen, so their shaders never delay the first view. Measured on an
 * integrated GPU: see D-045.
 *
 * They also wait for the canvas to finish fading in (global.css, 700 ms):
 * compiling them froze the fade for about 1.5 s on Windows, where one rock
 * shader alone took 0.9 s to compile (measured 2026-12-08, D-048). A visitor
 * who starts travelling sooner starts them at once.
 */
const LATER_PLACES_DELAY_MS = 900;

function LaterPlaces() {
  const sceneReady = useRenderState((state) => state.sceneReady);
  const travelling = useJourney((state) => state.target > 0.02);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!sceneReady) return;
    let idle = 0;
    const timer = setTimeout(() => {
      if (typeof requestIdleCallback !== 'function') {
        setSettled(true);
        return;
      }
      idle = requestIdleCallback(
        () => {
          setSettled(true);
        },
        { timeout: 600 },
      );
    }, LATER_PLACES_DELAY_MS);
    return () => {
      clearTimeout(timer);
      if (idle) cancelIdleCallback(idle);
    };
  }, [sceneReady]);
  if (!sceneReady || !(settled || travelling)) return null;
  return (
    <Warm onReady={bumpEnvironment}>
      <Places />
    </Warm>
  );
}

/** Cached renders (low profile) refresh when warmed-up content appears. */
function bumpEnvironment() {
  markOnce('scene-compiled');
  SHARED_VERSION.environment += 1;
}

/** Reports context loss and restoration; recovery failure falls back to HTML. */
function watchContext(canvas: HTMLCanvasElement): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const onLost = () => {
    renderActions.context({ type: 'lost', at: performance.now() });
    clearTimeout(timer);
    timer = setTimeout(() => {
      renderActions.context({ type: 'tick', at: performance.now() });
    }, CONTEXT_RECOVERY_TIMEOUT_MS);
  };
  const onRestored = () => {
    clearTimeout(timer);
    renderActions.context({ type: 'restored' });
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  return () => {
    clearTimeout(timer);
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', onRestored);
  };
}

function FirstFrameMark() {
  const done = useRef(false);
  useFrame(() => {
    if (done.current) return;
    done.current = true;
    // useFrame runs before the frame is drawn; mark once it has been presented.
    requestAnimationFrame(() => {
      markOnce('scene-first-frame');
    });
  });
  return null;
}

/** Samples frame times and steps the profile on sustained trends. */
function QualityMonitor({
  initial,
  active,
}: {
  readonly initial: RenderingProfile;
  readonly active: boolean;
}) {
  const controller = useRef(createQualityController(initial, QUALITY));
  useFrame((_, delta) => {
    if (!active) return;
    const decision = controller.current.sample(delta * 1000);
    if (decision.type === 'change') renderActions.setProfile(decision.profile);
    else if (decision.type === 'offer-html-version') renderActions.offerHtmlVersion();
  });
  return null;
}

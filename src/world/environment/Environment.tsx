import { useFrame } from '@react-three/fiber';
import type { PerspectiveCamera } from 'three';
import { ENVIRONMENT } from '../../config/environment.ts';
import type { RenderingProfile } from '../../engine/profiles.ts';
import { SHARED } from '../shared.ts';
import { Backdrop } from './Backdrop.tsx';
import { Cavern } from './Cavern.tsx';
import { Haze } from './Haze.tsx';
import { LightShaft } from './LightShaft.tsx';
import { RenderPasses } from './RenderPasses.tsx';
import { StaticEnvironment } from './StaticEnvironment.tsx';
import { Suspended } from './Suspended.tsx';
import { Water } from './Water.tsx';

interface EnvironmentProps {
  readonly profile: RenderingProfile;
  readonly reducedMotion: boolean;
}

/** Advances shared ambient time and point scale once per frame. */
function AmbientClock({
  reducedMotion,
  caustics,
}: {
  readonly reducedMotion: boolean;
  readonly caustics: number;
}) {
  useFrame((state, delta) => {
    SHARED.uCaustics.value = caustics;
    // Under reduced motion the environment holds still (INTERACTIONS §12).
    if (!reducedMotion) SHARED.uTime.value += Math.min(delta, 0.1);
    const camera = state.camera as PerspectiveCamera;
    SHARED.uPointScale.value =
      (state.size.height * state.viewport.dpr) / (2 * Math.tan((camera.fov * Math.PI) / 360));
  });
  return null;
}

/**
 * The underwater cavern (BLUEPRINT §3, DESIGN_SYSTEM §2), fully procedural:
 * no downloaded assets. Lower profiles reduce effects, never the composition.
 */
export function Environment({ profile, reducedMotion }: EnvironmentProps) {
  const settings = ENVIRONMENT[profile];
  return (
    <>
      <AmbientClock reducedMotion={reducedMotion} caustics={settings.caustics} />
      <Backdrop />
      <Cavern />
      <Water />
      <Haze layers={settings.hazeLayers} />
      <LightShaft />
      <Suspended count={settings.particles} />
      <RenderPasses settings={settings} />
      {settings.staticEnvironment ? <StaticEnvironment /> : null}
    </>
  );
}

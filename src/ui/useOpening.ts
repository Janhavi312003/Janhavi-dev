import { useEffect, useState } from 'react';
import { OPENING } from '../config/environment.ts';
import { useRenderState } from '../state/render.ts';
import { useReducedMotion } from '../state/motion.ts';
import { openingState } from './opening.ts';

/**
 * Drives the sequenced opening (INTERACTIONS §2): 'pending' holds the
 * identity card's visual entrance until the scene is on screen or the
 * maximum wait ends; 'skipped' (deep link, reduced motion) shows everything
 * at once. Once revealed it never hides again.
 */
export type OpeningPhase = 'pending' | 'revealed' | 'skipped';

export function useOpening(skip: boolean): OpeningPhase {
  const sceneReady = useRenderState((state) => state.sceneReady);
  const sceneSettled = useRenderState(
    (state) => state.status === 'unavailable' || state.status === 'fallback',
  );
  const reducedMotion = useReducedMotion();
  const [waited, setWaited] = useState(false);
  const [skipAtStart] = useState(skip);

  useEffect(() => {
    const timer = setTimeout(() => {
      setWaited(true);
    }, OPENING.maxWaitMs);
    return () => {
      clearTimeout(timer);
    };
  }, []);

  if (skipAtStart || reducedMotion) return 'skipped';
  const { identityVisible } = openingState(
    {
      sceneReady,
      sceneSettled,
      waitedMs: waited ? OPENING.maxWaitMs : 0,
      reducedMotion: false,
    },
    OPENING.maxWaitMs,
  );
  return identityVisible ? 'revealed' : 'pending';
}

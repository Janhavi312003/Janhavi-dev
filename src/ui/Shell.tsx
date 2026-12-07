import { useEffect, useRef, type CSSProperties } from 'react';
import { Navigate } from 'react-router';
import { useAppNavigation } from '../app/navigation/useAppNavigation.ts';
import type { AppRoute } from '../app/navigation/routes.ts';
import { OPENING } from '../config/environment.ts';
import { OPENING_SCROLL_VH } from '../config/motion.ts';
import { portfolio } from '../content/portfolio.ts';
import { DestinationView } from '../destinations/DestinationView.tsx';
import { markOnce } from '../engine/metrics.ts';
import { takeOpener } from '../state/focus.ts';
import { navigationViewHidden, useNavigationState } from '../state/navigation.ts';
import { useRenderState } from '../state/render.ts';
import { DestinationNav } from './DestinationNav.tsx';
import { IdentityCard } from './IdentityCard.tsx';
import { useHomeStage } from './useHomeStage.ts';
import { useOpening } from './useOpening.ts';

/** Scroll distance that reveals the whole network. */
const SCROLL_STYLE = { height: `${String(OPENING_SCROLL_VH)}svh` } as CSSProperties;

/** The CSS fallback for the opening's maximum wait reads this (global.css). */
const OPENING_STYLE = { '--opening-max-wait': `${String(OPENING.maxWaitMs)}ms` } as CSSProperties;

function destinationKey(route: AppRoute): string | null {
  if (route.kind === 'destination') return route.id;
  if (route.kind === 'project') return 'projects';
  return null;
}

/**
 * The HTML interface. It renders without the 3D scene and is the complete
 * non-WebGL fallback (ARCHITECTURE §8): every destination and its content is
 * reachable from here.
 */
export function Shell() {
  const navigation = useAppNavigation();
  const { route, path, redirected } = navigation.resolved;
  // A deep link skips the opening (INTERACTIONS §2).
  const opening = useOpening(route.kind !== 'home');
  const card = useRef<HTMLElement>(null);
  const openingScroll = useHomeStage(route, card);
  const scrolled = useNavigationState((state) => state.progress > 0.02);
  const cameraPhase = useNavigationState((state) => state.camera);
  const sceneRunning = useRenderState((state) => state.status === 'running');

  // Time to first useful visual: the HTML interface has rendered.
  useEffect(() => {
    markOnce('ui-first-render');
  }, []);

  // Returning to the navigation view: focus the control that opened the
  // destination, or — after a deep link — the destination's own control.
  const previous = useRef<AppRoute>(route);
  useEffect(() => {
    const left = destinationKey(previous.current);
    previous.current = route;
    if (route.kind !== 'home' || left === null) return;
    const target =
      takeOpener('destination') ??
      document.querySelector<HTMLElement>(`[data-destination="${left}"]`);
    target?.focus();
  }, [route]);

  if (redirected) {
    return <Navigate to={path} replace state={navigation.entry} />;
  }

  return (
    <>
      <main
        className="navigation-view"
        data-opening={opening}
        data-opening-scroll={String(openingScroll)}
        data-scrolled={String(scrolled)}
        data-away={String(navigationViewHidden(route, cameraPhase, sceneRunning))}
        style={OPENING_STYLE}
      >
        <IdentityCard ref={card} content={portfolio} opening={opening} />
        <DestinationNav />
        {openingScroll ? (
          // A subtle hint only: every control is reachable without scrolling.
          <p className="scroll-prompt" aria-hidden="true">
            Scroll
          </p>
        ) : null}
      </main>
      {openingScroll ? (
        // Real page scroll drives the opening (INTERACTIONS §2); the stage stays put.
        <div className="opening-scroll" aria-hidden="true" style={SCROLL_STYLE} />
      ) : null}
      <DestinationView content={portfolio} />
    </>
  );
}

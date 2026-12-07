import { useEffect, useState, type RefObject } from 'react';
import { homeLayout } from '../app/layout/homeLayout.ts';
import type { AppRoute } from '../app/navigation/routes.ts';
import { OPENING_SCROLL_VH } from '../config/motion.ts';
import { navigationActions, useNavigationState } from '../state/navigation.ts';
import { useRenderState } from '../state/render.ts';

/**
 * Keeps the shared navigation state in step with the HTML interface
 * (ARCHITECTURE §6, §7): the measured layout, the current route and how it
 * was reached, and the opening's scroll-driven reveal (INTERACTIONS §2).
 * Returns whether the opening scroll is active.
 */
export function useHomeStage(route: AppRoute, card: RefObject<HTMLElement | null>): boolean {
  const sceneComing = useRenderState(
    (state) => state.status !== 'unavailable' && state.status !== 'fallback',
  );
  const latched = useNavigationState((state) => state.latched);
  const skip = useNavigationState((state) => state.skip);
  const [deepLink] = useState(route.kind !== 'home');

  // A deep link skips the opening; without the 3D network there is nothing to reveal.
  useEffect(() => {
    navigationActions.skip(deepLink || !sceneComing);
  }, [deepLink, sceneComing]);

  useEffect(() => {
    navigationActions.route(route);
  }, [route]);

  // Layout: recomputed when the viewport or the identity card changes size.
  useEffect(() => {
    const update = () => {
      const box = card.current?.getBoundingClientRect();
      navigationActions.layout(
        homeLayout({
          width: window.innerWidth,
          height: window.innerHeight,
          card: box ? { left: box.left, top: box.top, right: box.right, bottom: box.bottom } : null,
        }),
      );
    };
    update();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    if (card.current) observer?.observe(card.current);
    window.addEventListener('resize', update);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [card]);

  // Opening scroll: real page scroll reveals the network; the wheel is never captured.
  const active = !latched && !skip && route.kind === 'home';
  useEffect(() => {
    if (!active) return;
    const onScroll = () => {
      // Measured against the real scroll range, so the end is always reachable.
      const range = document.documentElement.scrollHeight - window.innerHeight;
      const fallback = (OPENING_SCROLL_VH / 100) * window.innerHeight;
      const progress = window.scrollY / Math.max(1, range > 1 ? range : fallback);
      navigationActions.progress(progress >= 0.98 ? 1 : progress);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
    };
  }, [active]);

  return active;
}

import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';

/** Minimal MediaQueryList surface (injectable for tests). */
export interface MediaQueryLike {
  readonly matches: boolean;
  addEventListener(type: 'change', listener: (event: { matches: boolean }) => void): void;
  removeEventListener(type: 'change', listener: (event: { matches: boolean }) => void): void;
}

export interface MotionState {
  readonly reducedMotion: boolean;
}

/** Tracks `prefers-reduced-motion` live, so changes apply without a reload (INTERACTIONS §12). */
export function createMotionPreference(query: MediaQueryLike) {
  const store = createStore<MotionState>(() => ({ reducedMotion: query.matches }));
  query.addEventListener('change', (event) => {
    store.setState({ reducedMotion: event.matches });
  });
  return store;
}

const fallbackQuery: MediaQueryLike = {
  matches: false,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
};

export const motionPreference = createMotionPreference(
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : fallbackQuery,
);

export function useReducedMotion(): boolean {
  return useStore(motionPreference, (state) => state.reducedMotion);
}

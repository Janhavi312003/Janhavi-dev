import { createStore } from 'zustand/vanilla';

/**
 * Remembers which control opened each level, so closing a level returns
 * focus to it (INTERACTIONS §5 step 4, §12). DOM elements are held only in
 * memory and never serialised.
 */
export type FocusLevel = 'destination' | 'project' | 'card';

interface FocusMemory {
  readonly openers: Partial<Record<FocusLevel, HTMLElement | undefined>>;
}

export const focusMemory = createStore<FocusMemory>(() => ({ openers: {} }));

export function rememberOpener(level: FocusLevel, element: HTMLElement | null): void {
  if (!element) return;
  focusMemory.setState((state) => ({ openers: { ...state.openers, [level]: element } }));
}

/** Returns and forgets the opener for a level, if it is still in the document. */
export function takeOpener(level: FocusLevel): HTMLElement | null {
  const element = focusMemory.getState().openers[level] ?? null;
  focusMemory.setState((state) => ({ openers: { ...state.openers, [level]: undefined } }));
  return element?.isConnected ? element : null;
}

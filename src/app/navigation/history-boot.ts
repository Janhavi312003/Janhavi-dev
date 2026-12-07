import type { EntryState } from './history-plan.ts';

/** The subset of `window.history` the boot step needs (injectable for tests). */
export interface HistoryLike {
  readonly state: unknown;
  scrollRestoration: ScrollRestoration;
  replaceState(data: unknown, unused: string, url?: string | null): void;
  pushState(data: unknown, unused: string, url?: string | null): void;
}

export interface LocationLike {
  readonly pathname: string;
  readonly search: string;
  readonly hash: string;
}

/** Shape React Router stores in `history.state`. */
interface RouterEntry {
  readonly usr?: unknown;
  readonly key?: string;
  readonly idx?: number;
}

function isEntryState(value: unknown): value is EntryState {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { app?: unknown }).app === 1 &&
    typeof (value as { root?: unknown }).root === 'number'
  );
}

function routerEntry(value: unknown): RouterEntry {
  return typeof value === 'object' && value !== null ? value : {};
}

function createKey(): string {
  return Math.random().toString(36).slice(2, 10);
}

/**
 * Runs once before the router is created.
 *
 * - Reload: keeps the existing stamped entries.
 * - Arrival at Home: stamps the current entry as the app root.
 * - Arrival on a deep link: turns the arrival entry into `/` and pushes the
 *   (canonical) deep link on top, so a root entry always exists and Back from
 *   the deep-linked destination returns to Home (ARCHITECTURE §6).
 */
export function prepareHistory(
  history: HistoryLike,
  location: LocationLike,
  resolve: (pathname: string) => string,
): { root: number } {
  history.scrollRestoration = 'manual';

  const current = routerEntry(history.state);
  if (isEntryState(current.usr)) return { root: current.usr.root };

  const index = typeof current.idx === 'number' ? current.idx : 0;
  const rootState: EntryState = { app: 1, root: index, from: null };
  const canonical = resolve(location.pathname);

  if (canonical === '/') {
    history.replaceState({ usr: rootState, key: 'root', idx: index }, '', '/');
    return { root: index };
  }

  const deepState: EntryState = { app: 1, root: index, from: '/' };
  history.replaceState({ usr: rootState, key: 'root', idx: index }, '', '/');
  history.pushState(
    { usr: deepState, key: createKey(), idx: index + 1 },
    '',
    `${canonical}${location.search}${location.hash}`,
  );
  return { root: index };
}

import { useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { portfolio } from '../../content/portfolio.ts';
import { publishedProjectSlugs } from '../../content/selectors.ts';
import {
  planCloseCard,
  planCloseDestination,
  planHome,
  planNavigate,
  planOpenCard,
  type EntryState,
  type HistoryAction,
} from './history-plan.ts';
import { parentOf, pathFor, resolvePath, type ResolvedPath } from './routes.ts';

let appRoot = 0;

/** Set once at boot from `prepareHistory`. */
export function setAppRoot(root: number): void {
  appRoot = root;
}

export const PUBLISHED_SLUGS: readonly string[] = publishedProjectSlugs(portfolio);

export function entryStateOf(state: unknown): EntryState {
  if (
    typeof state === 'object' &&
    state !== null &&
    (state as { app?: unknown }).app === 1 &&
    typeof (state as { root?: unknown }).root === 'number'
  ) {
    return state as EntryState;
  }
  return { app: 1, root: appRoot, from: null };
}

function currentIndex(): number {
  const raw: unknown = window.history.state;
  const idx = typeof raw === 'object' && raw !== null ? (raw as { idx?: unknown }).idx : undefined;
  return typeof idx === 'number' ? idx : 0;
}

export interface AppNavigation {
  readonly resolved: ResolvedPath;
  readonly entry: EntryState;
  /** Open detail card at the current level, if any. */
  readonly card: string | undefined;
  readonly goTo: (path: string) => void;
  readonly home: () => void;
  readonly openCard: (card: string) => void;
  readonly closeCard: () => void;
  /** Close the current level: the open card first, then the destination or project. */
  readonly closeLevel: () => void;
}

export function useAppNavigation(): AppNavigation {
  const navigate = useNavigate();
  const location = useLocation();

  const resolved = useMemo(
    () => resolvePath(location.pathname, PUBLISHED_SLUGS),
    [location.pathname],
  );
  const entry = entryStateOf(location.state);

  const run = useCallback(
    (action: HistoryAction) => {
      switch (action.type) {
        case 'none':
          return;
        case 'go':
          void navigate(action.delta);
          return;
        case 'push':
          void navigate(action.path, { state: action.state });
          return;
        case 'replace':
          void navigate(action.path, { state: action.state, replace: true });
          return;
      }
    },
    [navigate],
  );

  return {
    resolved,
    entry,
    card: entry.card,
    goTo: (path) => {
      run(planNavigate(resolved.path, path, entry));
    },
    home: () => {
      run(planHome(currentIndex(), entry.root));
    },
    openCard: (card) => {
      run(planOpenCard(resolved.path, entry, card));
    },
    closeCard: () => {
      run(planCloseCard(resolved.path, entry, currentIndex()));
    },
    closeLevel: () => {
      if (entry.card !== undefined) {
        run(planCloseCard(resolved.path, entry, currentIndex()));
        return;
      }
      if (resolved.route.kind === 'home') return;
      run(
        planCloseDestination(
          resolved.path,
          pathFor(parentOf(resolved.route)),
          entry,
          currentIndex(),
        ),
      );
    },
  };
}

/**
 * Pure decisions for browser history (INTERACTIONS §5, ARCHITECTURE §6).
 *
 * Every entry the app creates carries an EntryState stamp: which entry is the
 * app's root (`/`), and which path the entry was opened from. Plans only ever
 * step back over entries the app created, so unrelated browser history is
 * never consumed.
 */

export interface EntryState {
  readonly app: 1;
  /** History index of the app's root entry for this session. */
  readonly root: number;
  /** Path of the entry this one was opened from, or null for the root. */
  readonly from: string | null;
  /** Open detail card at this level, if any. */
  readonly card?: string;
}

export type HistoryAction =
  | { readonly type: 'none' }
  | { readonly type: 'go'; readonly delta: number }
  | { readonly type: 'push'; readonly path: string; readonly state: EntryState }
  | { readonly type: 'replace'; readonly path: string; readonly state: EntryState };

const NONE: HistoryAction = { type: 'none' };

/** Navigate to another location (destination, project, or cross-destination link). */
export function planNavigate(
  currentPath: string,
  targetPath: string,
  entry: EntryState,
): HistoryAction {
  if (targetPath === currentPath) return NONE;
  return { type: 'push', path: targetPath, state: { app: 1, root: entry.root, from: currentPath } };
}

/** Home: return to the existing root entry rather than creating a new one. */
export function planHome(index: number, root: number): HistoryAction {
  return index > root ? { type: 'go', delta: root - index } : NONE;
}

/** Open a detail card; switching cards at the same level replaces the entry. */
export function planOpenCard(path: string, entry: EntryState, card: string): HistoryAction {
  if (entry.card === card) return NONE;
  if (entry.card !== undefined) {
    return { type: 'replace', path, state: { ...entry, card } };
  }
  return { type: 'push', path, state: { app: 1, root: entry.root, from: path, card } };
}

/** Close the open card: step back over the card entry the app pushed. */
export function planCloseCard(path: string, entry: EntryState, index: number): HistoryAction {
  if (entry.card === undefined) return NONE;
  if (entry.from === path && index > entry.root) return { type: 'go', delta: -1 };
  return { type: 'replace', path, state: { app: 1, root: entry.root, from: entry.from } };
}

/**
 * Close a destination or project level. Step back when the previous entry is
 * the parent (so Back will not reopen it); otherwise replace with the parent.
 */
export function planCloseDestination(
  _path: string,
  parentPath: string,
  entry: EntryState,
  index: number,
): HistoryAction {
  if (entry.from === parentPath && index > entry.root) return { type: 'go', delta: -1 };
  return {
    type: 'replace',
    path: parentPath,
    state: { app: 1, root: entry.root, from: entry.from },
  };
}

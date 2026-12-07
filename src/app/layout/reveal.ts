import { DESTINATIONS, type DestinationId } from '../navigation/routes.ts';

/**
 * Progressive reveal of the navigation network during the opening
 * (INTERACTIONS §2): real page scroll reveals the nodes in order; focusing a
 * control reveals its node at once; once the navigation view is reached
 * ('latched'), or after a deep link, all six stay visible.
 */
export interface RevealInput {
  /** Opening scroll progress, 0..1. */
  readonly progress: number;
  /** Controls revealed early by focus, in any order; they stay revealed. */
  readonly early: readonly (DestinationId | 'home')[];
  /** The navigation view has been reached; everything stays visible. */
  readonly latched: boolean;
  /** Deep link (or no opening): everything visible from the start. */
  readonly skip: boolean;
}

export interface RevealState {
  readonly nodes: Readonly<Record<DestinationId, boolean>>;
  readonly home: boolean;
  /** Every destination is visible: the navigation view has been reached. */
  readonly complete: boolean;
}

/** Reveal order: one node per step; Home last, completing the network. */
const ORDER: readonly (DestinationId | 'home')[] = [...DESTINATIONS, 'home'];

export function revealState({ progress, early, latched, skip }: RevealInput): RevealState {
  const all = latched || skip || progress >= 1;
  const shown = (key: DestinationId | 'home', index: number) =>
    all || early.includes(key) || progress >= (index + 1) / ORDER.length - 1e-9;
  const nodes = Object.fromEntries(
    DESTINATIONS.map((id) => [id, shown(id, ORDER.indexOf(id))]),
  ) as Record<DestinationId, boolean>;
  const home = shown('home', ORDER.length - 1);
  return { nodes, home, complete: all };
}

import type { Item } from './content.ts';

/**
 * The facts line of a project card (owner, 2026-12-09, after the reference's
 * "role / year / status" line; D-050). Role and year come from the owner
 * only; until they are given, the card shows nothing in their place, except
 * on the local dev server, where a marked placeholder shows what is missing.
 */

export type ProjectStatus = 'Live demo' | 'Code only';

export interface Fact {
  readonly text: string;
  /** A placeholder for a fact the owner has not given yet (dev server only). */
  readonly pending?: true;
}

/** Live demo when the project links one, otherwise code only. */
export function projectStatus(item: Item): ProjectStatus {
  return item.links?.some((link) => link.label === 'Live demo') ? 'Live demo' : 'Code only';
}

/**
 * Where Challenges sits (owner, 2026-12-10; D-052). Beside a screenshot, it
 * goes under the description: the two columns then end level and the card
 * fits short screens. Without one, the architecture fills the left column,
 * so Challenges stays last on the right.
 */
export function challengesUnderDescription(item: Item): boolean {
  return item.image !== undefined;
}

export function projectFacts(item: Item, showPending: boolean): Fact[] {
  const facts: Fact[] = [];
  if (item.role) facts.push({ text: item.role });
  else if (showPending) facts.push({ text: 'Role', pending: true });
  if (item.year) facts.push({ text: item.year });
  else if (showPending) facts.push({ text: 'Year', pending: true });
  facts.push({ text: projectStatus(item) });
  return facts;
}

import type { PortfolioContent, Project, Status } from './types.ts';

/** Items that may render publicly. */
export function published<T extends { readonly status: Status }>(items: readonly T[]): T[] {
  return items.filter((item) => item.status === 'approved');
}

export function publishedProjects(content: PortfolioContent): Project[] {
  return published(content.projects);
}

export function publishedProjectSlugs(content: PortfolioContent): string[] {
  return publishedProjects(content).map((project) => project.slug);
}

/** Projects whose approved technology list names this technology exactly. */
export function relatedProjects(content: PortfolioContent, technology: string): Project[] {
  return publishedProjects(content).filter((project) =>
    (project.technologies ?? []).includes(technology),
  );
}

/** Stable identifier for a technology, used as a card id. */
export function technologyId(technology: string): string {
  return technology
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

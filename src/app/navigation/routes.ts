/** URL model for the six destinations (INTERACTIONS §5, ARCHITECTURE §6). */

export const DESTINATIONS = [
  'skills',
  'experience',
  'projects',
  'certifications',
  'contact',
] as const;

export type DestinationId = (typeof DESTINATIONS)[number];

export const DESTINATION_LABELS: Record<DestinationId, string> = {
  skills: 'Skills',
  experience: 'Experience',
  projects: 'Projects',
  certifications: 'Certifications',
  contact: 'Contact',
};

export type AppRoute =
  | { readonly kind: 'home' }
  | { readonly kind: 'destination'; readonly id: DestinationId }
  | { readonly kind: 'project'; readonly slug: string };

export interface ResolvedPath {
  readonly route: AppRoute;
  /** Canonical path for the route. */
  readonly path: string;
  /** True when the input path was invalid and resolved to a parent. */
  readonly redirected: boolean;
}

function isDestination(value: string): value is DestinationId {
  return (DESTINATIONS as readonly string[]).includes(value);
}

export function pathFor(route: AppRoute): string {
  switch (route.kind) {
    case 'home':
      return '/';
    case 'destination':
      return `/${route.id}`;
    case 'project':
      return `/projects/${route.slug}`;
  }
}

export function parentOf(route: AppRoute): AppRoute {
  switch (route.kind) {
    case 'project':
      return { kind: 'destination', id: 'projects' };
    case 'destination':
    case 'home':
      return { kind: 'home' };
  }
}

/**
 * Resolves a pathname. Unknown paths resolve to their nearest valid parent;
 * unpublished projects resolve to Projects.
 */
export function resolvePath(pathname: string, publishedSlugs: readonly string[]): ResolvedPath {
  const segments = pathname.split('/').filter((segment) => segment !== '');
  const [first, second, ...rest] = segments;

  const result = (route: AppRoute): ResolvedPath => {
    const path = pathFor(route);
    return { route, path, redirected: path !== pathname };
  };

  if (first === undefined) return result({ kind: 'home' });
  if (!isDestination(first)) return result({ kind: 'home' });
  if (second === undefined) return result({ kind: 'destination', id: first });
  if (first === 'projects' && rest.length === 0 && publishedSlugs.includes(second)) {
    return result({ kind: 'project', slug: second });
  }
  return result({ kind: 'destination', id: first });
}

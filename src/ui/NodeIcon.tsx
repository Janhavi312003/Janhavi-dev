import type { DestinationId } from '../app/navigation/routes.ts';

/**
 * Restrained line icons inside the navigation orbs (DESIGN_SYSTEM §4, the
 * approved navigation reference). Decorative: the label names the
 * destination, so the icon is hidden from assistive technology.
 */
const PATHS: Record<DestinationId, string> = {
  // Code brackets.
  skills: 'M8.5 7 4 12l4.5 5M15.5 7 20 12l-4.5 5M13.5 5l-3 14',
  // Briefcase.
  experience: 'M4 8.5h16v10H4zM9 8.5V6.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M4 13h16',
  // Stacked layers.
  projects: 'M12 4.5 20 9l-8 4.5L4 9zM4 13l8 4.5 8-4.5',
  // Award: a medal on a ribbon.
  certifications: 'M12 4a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM9.2 12.2 8 20l4-2.2 4 2.2-1.2-7.8',
  // Envelope.
  contact: 'M4 6.5h16v11H4zM4.5 7l7.5 6 7.5-6',
};

export function NodeIcon({ id }: { readonly id: DestinationId }) {
  return (
    <svg
      className="node-icon"
      viewBox="0 0 24 24"
      width="18"
      height="18"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[id]} />
    </svg>
  );
}

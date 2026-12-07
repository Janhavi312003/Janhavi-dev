import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { useAppNavigation } from '../app/navigation/useAppNavigation.ts';
import { DESTINATION_LABELS, type AppRoute, type DestinationId } from '../app/navigation/routes.ts';
import { publishedProjects } from '../content/selectors.ts';
import type { PortfolioContent } from '../content/types.ts';
import { CAMERA_TIMING } from '../config/motion.ts';
import { takeOpener } from '../state/focus.ts';
import { useReducedMotion } from '../state/motion.ts';
import { arrivalNow } from '../state/navigation.ts';
import { DialogControls } from '../ui/DialogControls.tsx';
import { ModalDialog } from '../ui/ModalDialog.tsx';
import { CertificationsContent } from './certifications/CertificationsContent.tsx';
import { ContactContent } from './contact/ContactContent.tsx';
import { ExperienceContent } from './experience/ExperienceContent.tsx';
import { ProjectShowcase, ProjectsContent } from './projects/ProjectsContent.tsx';
import { SkillsContent } from './skills/SkillsContent.tsx';

/** The panel's entrance waits for the camera (global.css reads this). */
const PANEL_STYLE = {
  '--panel-delay': `${String(CAMERA_TIMING.panelDelayMs)}ms`,
  '--fade-delay': `${String(CAMERA_TIMING.fadeOutMs)}ms`,
} as CSSProperties;

function destinationOf(route: AppRoute): DestinationId | null {
  if (route.kind === 'destination') return route.id;
  if (route.kind === 'project') return 'projects';
  return null;
}

/** The modal dialog for the current destination or project level. */
export function DestinationView({ content }: { readonly content: PortfolioContent }) {
  const navigation = useAppNavigation();
  const { route, path } = navigation.resolved;
  const destination = destinationOf(route);
  // The dialog opens (and takes focus) at once; its panel appears as the
  // camera arrives, so they read as one transition (ARCHITECTURE §7).
  const reducedMotion = useReducedMotion();
  // Decided when this destination's panel opens (before the route is recorded).
  // eslint-disable-next-line react-hooks/exhaustive-deps -- recomputed per destination on purpose
  const arrival = useMemo(() => arrivalNow(reducedMotion), [destination, reducedMotion]);

  // Leaving a project for the Projects list returns focus to that project's link.
  const previousRoute = useRef<AppRoute>(route);
  useEffect(() => {
    previousRoute.current = route;
  });
  const initialFocus = () => {
    const previous = previousRoute.current;
    if (previous.kind === 'project' && route.kind === 'destination' && route.id === 'projects') {
      return (
        takeOpener('project') ??
        document.querySelector<HTMLElement>(`[data-project-link="${CSS.escape(previous.slug)}"]`)
      );
    }
    return null;
  };

  if (destination === null) return null;

  const project =
    route.kind === 'project'
      ? publishedProjects(content).find((item) => item.slug === route.slug)
      : undefined;
  const title = project?.name ?? DESTINATION_LABELS[destination];

  return (
    <ModalDialog
      key={destination}
      title={title}
      onEscape={navigation.closeLevel}
      focusKey={path}
      initialFocus={initialFocus}
      className={`destination-dialog destination-${destination} arrival-${arrival}`}
      style={PANEL_STYLE}
    >
      <DialogControls onClose={navigation.closeLevel} />
      {project ? (
        <ProjectShowcase project={project} />
      ) : (
        <DestinationContent destination={destination} content={content} />
      )}
    </ModalDialog>
  );
}

function DestinationContent({
  destination,
  content,
}: {
  readonly destination: DestinationId;
  readonly content: PortfolioContent;
}) {
  switch (destination) {
    case 'skills':
      return <SkillsContent content={content} />;
    case 'experience':
      return <ExperienceContent content={content} />;
    case 'projects':
      return <ProjectsContent content={content} />;
    case 'certifications':
      return <CertificationsContent content={content} />;
    case 'contact':
      return <ContactContent content={content} />;
  }
}

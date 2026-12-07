import { useEffect, useRef, useState } from 'react';
import { useAppNavigation } from '../../app/navigation/useAppNavigation.ts';
import { pathFor } from '../../app/navigation/routes.ts';
import { relatedProjects, technologyId } from '../../content/selectors.ts';
import type { PortfolioContent } from '../../content/types.ts';
import { rememberOpener, takeOpener } from '../../state/focus.ts';
import { AppLink } from '../../ui/AppLink.tsx';
import { DialogControls } from '../../ui/DialogControls.tsx';
import { ModalDialog } from '../../ui/ModalDialog.tsx';

/**
 * Skills (INTERACTIONS §7): five groups; selecting a group reveals its
 * technologies; selecting a technology opens a compact card (a nested
 * dialog with its own history entry).
 */
export function SkillsContent({ content }: { readonly content: PortfolioContent }) {
  const navigation = useAppNavigation();
  const openCard = navigation.card;

  const technologies = content.skills.flatMap((group) =>
    group.technologies.map((name) => ({ name, id: technologyId(name), groupId: group.id })),
  );
  const cardTechnology = technologies.find((technology) => technology.id === openCard);

  // A group is expanded by the visitor, or implied by an open card.
  const [expandedGroup, setExpandedGroup] = useState<string | null>(
    cardTechnology?.groupId ?? null,
  );

  // Return focus to the technology that opened a card once the card closes.
  const previousCard = useRef(openCard);
  useEffect(() => {
    const closed = previousCard.current;
    previousCard.current = openCard;
    if (closed === undefined || openCard !== undefined) return;
    const opener =
      takeOpener('card') ??
      document.querySelector<HTMLElement>(`[data-card-opener="${CSS.escape(closed)}"]`);
    opener?.focus();
  }, [openCard]);

  return (
    <>
      <ul className="skill-groups">
        {content.skills.map((group) => {
          const expanded = expandedGroup === group.id;
          const panelId = `skill-group-${group.id}`;
          return (
            <li key={group.id}>
              <button
                type="button"
                className="control"
                aria-expanded={expanded}
                aria-controls={panelId}
                onClick={() => {
                  setExpandedGroup(expanded ? null : group.id);
                }}
              >
                {group.name}
              </button>
              <ul id={panelId} className="technologies" hidden={!expanded}>
                {group.technologies.map((name) => {
                  const id = technologyId(name);
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        className="control"
                        data-card-opener={id}
                        onClick={(event) => {
                          rememberOpener('card', event.currentTarget);
                          navigation.openCard(id);
                        }}
                      >
                        {name}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ul>

      {cardTechnology ? (
        <ModalDialog
          title={cardTechnology.name}
          onEscape={navigation.closeCard}
          className="card-dialog"
        >
          <DialogControls onClose={navigation.closeCard} />
          <TechnologyCard content={content} technology={cardTechnology.name} />
        </ModalDialog>
      ) : null}
    </>
  );
}

function TechnologyCard({
  content,
  technology,
}: {
  readonly content: PortfolioContent;
  readonly technology: string;
}) {
  const projects = relatedProjects(content, technology);
  if (projects.length === 0) return null;
  return (
    <section aria-labelledby="related-projects">
      <h3 id="related-projects">Related projects</h3>
      <ul>
        {projects.map((project) => (
          <li key={project.slug}>
            <AppLink to={pathFor({ kind: 'project', slug: project.slug })}>{project.name}</AppLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

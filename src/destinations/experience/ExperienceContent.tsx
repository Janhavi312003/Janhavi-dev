import { useEffect, useRef } from 'react';
import { useAppNavigation } from '../../app/navigation/useAppNavigation.ts';
import { published } from '../../content/selectors.ts';
import type { PortfolioContent } from '../../content/types.ts';

/**
 * Experience (INTERACTIONS §8): a horizontal timeline of roles; selecting a
 * marker expands its card inline (with its own history entry). Community
 * events are separate and visually secondary.
 */
export function ExperienceContent({ content }: { readonly content: PortfolioContent }) {
  const navigation = useAppNavigation();
  const roles = published(content.experience);
  const events = published(content.events);
  const expanded = roles.find((role) => role.id === navigation.card);

  // Return focus to the marker that opened a card once it collapses.
  const previousCard = useRef(navigation.card);
  useEffect(() => {
    const collapsed = previousCard.current;
    previousCard.current = navigation.card;
    if (collapsed === undefined || navigation.card !== undefined) return;
    document.querySelector<HTMLElement>(`[data-card-opener="${CSS.escape(collapsed)}"]`)?.focus();
  }, [navigation.card]);

  return (
    <>
      <section aria-labelledby="employment-heading" className="timeline">
        <h3 id="employment-heading">Employment</h3>
        <ol className="timeline-markers">
          {roles.map((role) => {
            const isExpanded = role.id === expanded?.id;
            return (
              <li key={role.id}>
                <button
                  type="button"
                  className="control timeline-marker"
                  data-card-opener={role.id}
                  aria-expanded={isExpanded}
                  aria-controls="experience-card"
                  onClick={() => {
                    if (isExpanded) navigation.closeCard();
                    else navigation.openCard(role.id);
                  }}
                >
                  <span className="marker-title">{role.title}</span>
                  <span className="marker-meta">
                    {role.organization} · {role.period}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <div id="experience-card" className="experience-card" hidden={expanded === undefined}>
          {expanded && expanded.highlights.length > 0 ? (
            <ul>
              {expanded.highlights.map((highlight) => (
                <li key={highlight}>{highlight}</li>
              ))}
            </ul>
          ) : null}
        </div>
      </section>

      {events.length > 0 ? (
        <section aria-labelledby="community-heading" className="community">
          <h3 id="community-heading">Community and events</h3>
          <ul>
            {events.map((event) => (
              <li key={event.id}>
                <span className="event-name">{event.name}</span>
                <span className="event-details">{event.details.join(' · ')}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

import { useEffect, useRef, type Ref } from 'react';
import { OPENING } from '../config/environment.ts';
import type { PortfolioContent } from '../content/types.ts';
import { AppLink } from './AppLink.tsx';
import type { OpeningPhase } from './useOpening.ts';

/** The card enters this long after the scene appears (environment first, card second). */
const AFTER_SCENE_MS = 180;

const STEPS = new Set(['identity-enter', 'prompt-enter']);

/** The opening's CSS entrance on an element (identity card, scroll prompt). */
function entrance(element: Element): Animation | undefined {
  return element
    .getAnimations()
    .find((animation) => STEPS.has((animation as CSSAnimation).animationName));
}

/** Compact identity card on the left of the navigation view (BLUEPRINT §2). */
export function IdentityCard({
  content,
  opening = 'skipped',
  ref,
}: {
  readonly content: PortfolioContent;
  /** The card's box is measured for the home layout. */
  readonly ref?: Ref<HTMLElement>;
  /** Sequenced-opening phase; outside the navigation view there is none. */
  readonly opening?: OpeningPhase;
}) {
  const { identity, resume } = content;
  const card = useRef<HTMLElement>(null);

  // Scene ready before the maximum wait: move the same entrance forward so
  // it starts shortly after the scene appears (global.css explains why).
  // The scroll prompt keeps its place after the card in the same timeline.
  useEffect(() => {
    if (opening !== 'revealed' || !card.current) return;
    const start = OPENING.maxWaitMs - AFTER_SCENE_MS;
    for (const element of [card.current, document.querySelector('.scroll-prompt')]) {
      const animation = element ? entrance(element) : undefined;
      if (animation && Number(animation.currentTime ?? 0) < start) animation.currentTime = start;
    }
  }, [opening]);

  // Keyboard focus never waits for the entrance.
  useEffect(() => {
    const element = card.current;
    if (!element) return;
    const finish = () => {
      const animation = entrance(element);
      if (animation && animation.playState !== 'finished') animation.finish();
    };
    element.addEventListener('focusin', finish);
    return () => {
      element.removeEventListener('focusin', finish);
    };
  }, []);

  return (
    <section
      ref={(element) => {
        card.current = element;
        if (typeof ref === 'function') ref(element);
        else if (ref) ref.current = element;
      }}
      className="identity-card"
      aria-labelledby="identity-name"
    >
      <h1 id="identity-name">{identity.name}</h1>
      <p className="identity-role">{identity.role}</p>
      <p className="identity-focus">{identity.focus.join(' · ')}</p>
      <p className="identity-intro">{identity.intro}</p>
      <div className="identity-actions">
        <AppLink to="/projects" opens="destination" className="control control-primary">
          Explore Work <span aria-hidden="true">↗</span>
        </AppLink>
        {resume.status === 'approved' && resume.href !== undefined ? (
          <a href={resume.href} className="control">
            Resume <span aria-hidden="true">↗</span>
          </a>
        ) : null}
      </div>
    </section>
  );
}

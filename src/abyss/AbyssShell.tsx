import { useEffect, useRef, type MouseEvent } from 'react';
import { markOnce } from '../engine/metrics.ts';
import { useReducedMotion } from '../state/motion.ts';
import { useRenderState } from '../state/render.ts';
import {
  centring,
  indexForPath,
  journey,
  journeyActions,
  LAST,
  panelVisibility,
  STOPS,
  stopIndex,
  useJourney,
} from './journey.ts';
import {
  ACHIEVEMENTS,
  EMAIL,
  HIGHLIGHTS,
  OWNER_NAME,
  PANELS,
  RESUME_URL,
  SOCIAL,
} from './content.ts';
import { ContactPanel } from './ContactPanel.tsx';
import { SignalTree } from './SignalTree.tsx';
import { ItemList } from './PanelLists.tsx';
import { SkillOrbit } from './SkillOrbit.tsx';
import { ProjectsArc } from './ProjectsArc.tsx';
import { ExperienceDeck } from './ExperienceDeck.tsx';
import { useJourneyInput } from './useJourneyInput.ts';
import './abyss.css';

/**
 * The HTML layer of the journey (prototype P1): a persistent progress
 * navigation across the top, and one text panel per destination that fades
 * in as the camera arrives. All readable content is real HTML over the
 * canvas, and it works without WebGL.
 */
export function AbyssShell() {
  const reducedMotion = useReducedMotion();
  useJourneyInput(reducedMotion);
  const nearest = useJourney((state) => state.nearest);
  const arrived = useJourney((state) => state.arrived);
  const status = useRenderState((state) => state.status);
  const sceneDrives = status === 'loading' || status === 'running' || status === 'recovering';

  const sections = useRef<(HTMLElement | null)[]>([]);
  const fill = useRef<HTMLSpanElement>(null);
  const bead = useRef<HTMLSpanElement>(null);
  const header = useRef<HTMLElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const hasArrived = useRef(false);

  // Time to first useful visual: the HTML interface has rendered.
  useEffect(() => {
    markOnce('ui-first-render');
  }, []);

  // Progress changes every frame while travelling: write it straight to the
  // DOM instead of re-rendering React.
  useEffect(() => {
    const paint = (progress: number) => {
      const t = progress / LAST;
      if (fill.current) fill.current.style.transform = `scaleX(${t.toFixed(4)})`;
      if (bead.current) bead.current.style.transform = `translateX(${(t * 100).toFixed(3)}%)`;
      // The navigation stays out of the way at Home and appears once the
      // visitor starts moving (owner, after the reference; D-040).
      if (header.current) header.current.dataset['hidden'] = String(progress < 0.2);
      // The reading shade on the left fades where the place is centred.
      root.current?.style.setProperty('--scrim', (1 - centring(progress)).toFixed(3));
      sections.current.forEach((section, index) => {
        if (!section) return;
        const visible = panelVisibility(progress, index);
        // Panels drift with the travel direction: up when passed, down when ahead.
        const drift = Math.sign(index - progress) * (1 - visible) * 18;
        section.style.opacity = visible.toFixed(3);
        // Read by CSS: the Contact card comes closer as the camera arrives.
        section.style.setProperty('--v', visible.toFixed(3));
        section.style.visibility = visible > 0.001 ? 'visible' : 'hidden';
        // Drift the blocks, not the section: a transformed section would clip
        // the project cards, which sit outside its scroll area.
        for (const block of section.children) {
          if (block instanceof HTMLElement && block.dataset['drift'] !== undefined) {
            block.style.transform = `translateY(${drift.toFixed(2)}px)`;
          }
        }
      });
    };
    paint(journey.getState().progress);
    return journey.subscribe((state, previous) => {
      if (state.progress !== previous.progress) paint(state.progress);
    });
  }, []);

  // Without a running scene nothing moves the camera: arrive at once.
  useEffect(() => {
    if (sceneDrives) return;
    const sync = () => {
      journeyActions.frame(journey.getState().target, false);
    };
    sync();
    return journey.subscribe((state, previous) => {
      if (state.target !== previous.target) sync();
    });
  }, [sceneDrives]);

  // The address and title follow the destination the camera rests at.
  useEffect(() => {
    if (arrived === null) return;
    const stop = STOPS[arrived];
    if (!stop) return;
    if (window.location.pathname !== stop.path) {
      // Each arrival after the first is a history entry, so the browser's
      // Back button returns to the previous destination.
      if (hasArrived.current) window.history.pushState(null, '', stop.path);
      else window.history.replaceState(window.history.state, '', stop.path);
    }
    hasArrived.current = true;
    // Home matches index.html's title (D-050).
    document.title =
      arrived === 0
        ? `${OWNER_NAME} — ${PANELS.home.role ?? 'Portfolio'}`
        : `${PANELS[stop.id].heading} · ${OWNER_NAME}`;
  }, [arrived]);

  // Back and Forward travel to the destination in the address.
  useEffect(() => {
    const onPop = () => {
      journeyActions.goTo(indexForPath(window.location.pathname), reducedMotion);
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
    };
  }, [reducedMotion]);

  const go = (index: number) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
      return;
    event.preventDefault();
    journeyActions.goTo(index, reducedMotion);
  };

  return (
    <div className="abyss" data-current={STOPS[nearest]?.id} ref={root}>
      <a className="abyss-skip" href="#abyss-main">
        Skip to content
      </a>

      {/* The site mark links Home (owner, 2026-12-11; D-055). */}
      <a className="abyss-brand" href="/" onClick={go(0)} aria-label={`${OWNER_NAME}, home`}>
        <Lotus />
        <span className="abyss-brand-name">{OWNER_NAME}</span>
      </a>

      <header className="abyss-top" ref={header} data-hidden="true">
        <nav aria-label="Destinations" className="abyss-nav">
          <div className="abyss-track" aria-hidden="true">
            <span className="abyss-track-fill" ref={fill} />
            {/* Tiny lights travelling the line, first stop to last (D-042). */}
            <span className="abyss-sparks">
              {SPARKS.map((spark) => (
                <span key={spark} className="abyss-spark" />
              ))}
            </span>
            <span className="abyss-bead-rail" ref={bead}>
              <span className="abyss-bead" />
            </span>
          </div>
          <ol>
            {STOPS.map((stop, index) => (
              <li key={stop.id}>
                <a
                  href={stop.path}
                  className="abyss-node"
                  aria-current={index === nearest ? 'page' : undefined}
                  data-state={index < nearest ? 'passed' : index === nearest ? 'current' : 'ahead'}
                  onClick={go(index)}
                >
                  <span className="abyss-node-dot" aria-hidden="true">
                    <span className="abyss-node-ring" />
                    <span className="abyss-node-core" />
                  </span>
                  <span className="abyss-node-label">{PANELS[stop.id].short}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </header>

      <main id="abyss-main" className="abyss-panels" tabIndex={-1}>
        {STOPS.map((stop, index) => {
          const panel = PANELS[stop.id];
          const Heading = index === 0 ? 'h1' : 'h2';
          return (
            <section
              key={stop.id}
              ref={(node) => {
                sections.current[index] = node;
              }}
              className="abyss-panel"
              data-panel={stop.id}
              data-centred={stop.centred ? '' : undefined}
              aria-labelledby={`panel-${stop.id}`}
              inert={index !== nearest}
              data-scrollable=""
            >
              <div data-drift="" className={index === 0 ? 'abyss-identity' : undefined}>
                {index === 0 ? (
                  <p className="abyss-eyebrow">
                    <span className="abyss-eyebrow-dot" aria-hidden="true" />
                    Available for new roles
                  </p>
                ) : null}
                <Heading id={`panel-${stop.id}`} className="abyss-heading">
                  {panel.heading}
                </Heading>
                {panel.role ? <p className="abyss-role">{panel.role}</p> : null}
                {panel.lede ? <p className="abyss-lede">{panel.lede}</p> : null}
                {index === 0 ? (
                  <ul className="abyss-highlights" aria-label="Highlights">
                    {HIGHLIGHTS.map((item) => (
                      <li key={item.label}>
                        <span className="abyss-highlight-label">{item.label}</span>
                        {item.value}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {index === 0 ? (
                  <div className="abyss-actions">
                    <a
                      href="/projects"
                      className="abyss-button"
                      onClick={go(stopIndex('projects'))}
                    >
                      Explore the work
                      <Arrow direction="down" />
                    </a>
                    <a
                      href={RESUME_URL}
                      className="abyss-button"
                      target="_blank"
                      rel="noopener"
                      aria-label="Résumé (PDF, opens in a new tab)"
                    >
                      Résumé
                      <Arrow direction="up-right" />
                    </a>
                  </div>
                ) : null}
                {index === 0 ? <Social /> : null}
                {stop.id === 'experience' ? <Achievements /> : null}
                {stop.id === 'experience' ? <ExperienceDeck items={panel.items} /> : null}
                {stop.id === 'career' ? <ItemList panel={panel} /> : null}
                {stop.id === 'contact' ? <SignalTree /> : null}
              </div>
              {stop.id === 'projects' ? <ProjectsArc items={panel.items} /> : null}
              {stop.id === 'skills' ? <SkillOrbit items={panel.items} /> : null}
              {stop.id === 'contact' ? <ContactPanel /> : null}
            </section>
          );
        })}
      </main>

      <StepNav nearest={nearest} reducedMotion={reducedMotion} />

      <p className="abyss-hint" data-show={String(nearest === 0)}>
        <span>
          Scroll <span aria-hidden="true">↓</span> to dive in
        </span>
        <span className="abyss-hint-rule" aria-hidden="true" />
      </p>
    </div>
  );
}

const SPARKS = [0, 1, 2, 3, 4] as const;

/** The lotus on the waterline: five petals and the line of the water. */
function Lotus() {
  return (
    <svg
      className="abyss-lotus"
      viewBox="0 0 32 24"
      width="30"
      height="22"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M16 2.5C19.2 6.5 19.6 12 16 17 12.4 12 12.8 6.5 16 2.5Z" />
      <path d="M15.2 17C10.8 15.6 8.4 11.8 8.6 7.4 11.8 8.4 14.2 11.6 15.2 17Z" />
      <path d="M16.8 17C21.2 15.6 23.6 11.8 23.4 7.4 20.2 8.4 17.8 11.6 16.8 17Z" />
      <path d="M15 17.6C9.6 18.2 5 16.2 2.4 12.6 6.6 11.9 11.4 13.8 15 17.6Z" />
      <path d="M17 17.6C22.4 18.2 27 16.2 29.6 12.6 25.4 11.9 20.6 13.8 17 17.6Z" />
      <path className="abyss-lotus-water" d="M6 21.2H26" />
    </svg>
  );
}

function Arrow({ direction }: { readonly direction: 'down' | 'up-right' }) {
  return (
    <svg
      className={`abyss-button-arrow abyss-button-arrow-${direction}`}
      width="16"
      height="16"
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d={direction === 'down' ? 'M8 3v10M4 9l4 4 4-4' : 'M4.5 11.5l7-7M6 4.5h5.5V10'}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Achievements above the role cards (owner, 2026-12-07): a rail of three, each
 * a signal label, the name and one line of context.
 */
/**
 * Line glyphs for the achievement badges, drawn for this site (not the
 * organisations' logos): a merge for open source, a volunteer's pass for
 * community, a bolt for a hackathon. 24-unit grid.
 */
const FEAT_GLYPHS: Record<(typeof ACHIEVEMENTS)[number]['kind'], string> = {
  'open-source':
    'M7 7v10 M7 5a2 2 0 1 0 0.01 0 M7 19a2 2 0 1 0 0.01 0 M17 7a2 2 0 1 0 0.01 0 M17 9c0 4.5-4 6-8.5 8.5',
  community: 'M6 9h12v12H6z M10 9V4h4v5 M12 12.5a2 2 0 1 0 0.01 0 M9.5 18h5',
  hackathon: 'M13 3L5 13.5h6L10 21l8-10.5h-6z',
};

/** Achievements as credential badges (owner, 2026-12-07; D-046). */
function Achievements() {
  return (
    <ul className="abyss-feats" aria-label="Achievements">
      {ACHIEVEMENTS.map((item) => (
        <li key={item.title} className="abyss-feat" data-link={item.href ? '' : undefined}>
          <span className="abyss-feat-top">
            <span className="abyss-feat-label">{item.label}</span>
            <svg className="abyss-feat-emblem" viewBox="0 0 32 32" aria-hidden="true">
              <path className="abyss-feat-hex" d="M16 2.5l11.5 6.75v13.5L16 29.5 4.5 22.75V9.25z" />
              <path d={FEAT_GLYPHS[item.kind]} transform="translate(8 8) scale(0.667)" />
            </svg>
          </span>
          {item.href ? (
            <a
              className="abyss-feat-title"
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${item.title}: ${item.meta} (opens in a new tab)`}
            >
              {item.title}
              <svg className="abyss-feat-arrow" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 17L17 7M9 7h8v8" />
              </svg>
            </a>
          ) : (
            <span className="abyss-feat-title">{item.title}</span>
          )}
          <span className="abyss-feat-meta">{item.meta}</span>
        </li>
      ))}
    </ul>
  );
}

/** Profiles and email as small boxed labels (owner, after the reference). */
function Social() {
  return (
    <ul className="abyss-social" aria-label="Profiles">
      {SOCIAL.map((link) => (
        <li key={link.label}>
          <a
            className="abyss-social-link"
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${link.label} (opens in a new tab)`}
          >
            {link.label}
          </a>
        </li>
      ))}
      <li>
        <a className="abyss-social-link" href={`mailto:${EMAIL}`} aria-label={`Email ${EMAIL}`}>
          Email
        </a>
      </li>
    </ul>
  );
}

/**
 * Previous and next destination, as two labelled buttons at the side (owner,
 * after the reference's terminal-style controls).
 */
function StepNav({
  nearest,
  reducedMotion,
}: {
  readonly nearest: number;
  readonly reducedMotion: boolean;
}) {
  const previous = STOPS[nearest - 1];
  const next = STOPS[nearest + 1];
  return (
    <nav className="abyss-step" aria-label="Previous and next destination">
      {previous ? (
        <button
          type="button"
          className="abyss-step-button"
          onClick={() => {
            journeyActions.goTo(nearest - 1, reducedMotion);
          }}
        >
          <span className="abyss-step-glyph" aria-hidden="true">
            ▲
          </span>
          <span className="visually-hidden">Previous: </span>
          {PANELS[previous.id].short}
        </button>
      ) : null}
      {next ? (
        <button
          type="button"
          className="abyss-step-button"
          onClick={() => {
            journeyActions.goTo(nearest + 1, reducedMotion);
          }}
        >
          <span className="abyss-step-glyph" aria-hidden="true">
            ▼
          </span>
          <span className="visually-hidden">Next: </span>
          {PANELS[next.id].short}
        </button>
      ) : null}
    </nav>
  );
}

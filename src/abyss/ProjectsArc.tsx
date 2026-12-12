import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Flow, Item } from './content.ts';
import { focusActions } from './focus.ts';
import { journey, STOPS, useJourney } from './journey.ts';
import { challengesUnderDescription, projectFacts } from './projectCard.ts';

/**
 * Projects as a network (owner, 2026-12-07, D-047; replaces the arc of
 * D-039): each project is a node of a glowing graph that echoes the 3D
 * network behind it. Lines run through small junctions, a light travels the
 * chain from the first project to the last, and hovering or focusing a
 * project lights its own connections. Each card always shows its one-line
 * summary under the name (owner, 2026-12-09, D-050), on phones too. Opening
 * it dives the camera into the network and opens the project card (D-050).
 *
 * Two layouts share one list: a wide constellation on landscape screens and
 * a compact two-by-two web on phones, so all four projects fit on screen.
 */

type Point = readonly [number, number];

interface Layout {
  /** The drawing's size; the stage keeps this aspect ratio. */
  readonly size: Point;
  /** One point per project, in list order. */
  readonly nodes: readonly Point[];
  /** Junctions between projects. Indices continue after the projects. */
  readonly hubs: readonly Point[];
  /** Lines between points (project indices first, then hubs). */
  readonly edges: readonly Point[];
  /** Edges a light travels along, in order, from the first project to the last. */
  readonly chain: readonly Point[];
}

const WIDE: Layout = {
  size: [1000, 420],
  nodes: [
    [120, 262],
    [370, 116],
    [620, 278],
    [870, 132],
  ],
  hubs: [
    [245, 126],
    [250, 352],
    [495, 205],
    [752, 320],
    [745, 50],
    [965, 262],
    [28, 158],
  ],
  edges: [
    [0, 4],
    [4, 1],
    [0, 5],
    [5, 2],
    [1, 6],
    [6, 2],
    [2, 7],
    [7, 3],
    [1, 8],
    [8, 3],
    [3, 9],
    [0, 10],
    [6, 8],
    [5, 6],
    [7, 9],
  ],
  chain: [
    [0, 4],
    [4, 1],
    [1, 6],
    [6, 2],
    [2, 7],
    [7, 3],
  ],
};

const TALL: Layout = {
  size: [340, 230],
  nodes: [
    [88, 50],
    [252, 72],
    [88, 160],
    [252, 182],
  ],
  hubs: [
    [170, 20],
    [170, 116],
    [170, 212],
    [20, 105],
    [320, 127],
  ],
  edges: [
    [0, 4],
    [4, 1],
    [0, 5],
    [1, 5],
    [5, 2],
    [5, 3],
    [2, 6],
    [6, 3],
    [0, 7],
    [7, 2],
    [1, 8],
    [8, 3],
  ],
  chain: [
    [0, 4],
    [4, 1],
    [1, 5],
    [5, 2],
    [2, 6],
    [6, 3],
  ],
};

const pad = (n: number) => String(n).padStart(2, '0');

/** Previews open below the upper projects and above the lower ones. */
const peekSide = (index: number) =>
  (WIDE.nodes[index]?.[1] ?? 0) / WIDE.size[1] > 0.5 ? 'above' : 'below';

/** The Projects stop, whose camera dives in while a file is open. */
const PROJECTS_STOP = STOPS.findIndex((stop) => stop.id === 'projects');

/** Placeholders for facts the owner has not given yet: the dev server only. */
const SHOW_PENDING = import.meta.env.DEV;

export function ProjectsArc({ items }: { readonly items: readonly Item[] }) {
  const [open, setOpen] = useState<number | null>(null);
  // The project whose connections are lit (hover or keyboard focus).
  const [hot, setHot] = useState<number | null>(null);
  const nodes = useRef<(HTMLButtonElement | null)[]>([]);
  // The previews' screenshots load once the visitor is at or next to this
  // stop, not with the first page.
  const near = useJourney((state) => Math.abs(state.nearest - PROJECTS_STOP) <= 1);

  const place = (layout: Layout, index: number) => {
    const [x, y] = layout.nodes[index] ?? [0, 0];
    return [`${String((x / layout.size[0]) * 100)}%`, `${String((y / layout.size[1]) * 100)}%`];
  };

  // Opening a file aims the camera's dive at that project's card (D-048).
  const show = (index: number) => {
    const rect = nodes.current[index]?.getBoundingClientRect();
    const x = rect ? (rect.left + rect.width / 2) / window.innerWidth : 0.5;
    const y = rect ? (rect.top + rect.height / 2) / window.innerHeight : 0.5;
    focusActions.open(index, x, y);
    setOpen(index);
  };
  const close = () => {
    focusActions.close();
    setOpen(null);
  };

  // Leaving the stop (the browser's Back button) closes the file first.
  useEffect(
    () =>
      journey.subscribe((state, previous) => {
        if (state.target === previous.target) return;
        if (Math.round(state.target) === PROJECTS_STOP) return;
        focusActions.close();
        setOpen(null);
      }),
    [],
  );
  useEffect(
    () => () => {
      focusActions.close();
    },
    [],
  );

  return (
    <>
      <div className="abyss-projects" data-drift="" data-open={open === null ? undefined : ''}>
        <div className="abyss-net">
          <Graph layout={WIDE} hot={hot} variant="wide" />
          <Graph layout={TALL} hot={hot} variant="tall" />
          <ul className="abyss-net-nodes">
            {items.map((item, index) => {
              const [wx, wy] = place(WIDE, index);
              const [tx, ty] = place(TALL, index);
              return (
                <li
                  key={item.title}
                  className="abyss-project"
                  style={{ '--wx': wx, '--wy': wy, '--tx': tx, '--ty': ty } as CSSProperties}
                >
                  <button
                    ref={(node) => {
                      nodes.current[index] = node;
                    }}
                    type="button"
                    className="abyss-project-node"
                    aria-haspopup="dialog"
                    aria-describedby={`project-peek-${String(index)}`}
                    onPointerEnter={(event) => {
                      if (event.pointerType === 'mouse') setHot(index);
                    }}
                    onPointerLeave={() => {
                      setHot(null);
                    }}
                    onFocus={() => {
                      setHot(index);
                    }}
                    onBlur={() => {
                      setHot(null);
                    }}
                    onClick={() => {
                      show(index);
                    }}
                  >
                    <span className="abyss-project-index" aria-hidden="true">
                      {pad(index + 1)}
                    </span>
                    <span className="abyss-project-name">{item.title}</span>
                    {item.meta ? <span className="abyss-project-summary">{item.meta}</span> : null}
                  </button>
                  {/* Hover or keyboard focus shows the screenshot and the
                      one-sentence description (owner, 2026-12-11; D-054). It
                      opens away from the screen's edge nearest the node. */}
                  <div
                    id={`project-peek-${String(index)}`}
                    className="abyss-peek"
                    data-side={peekSide(index)}
                  >
                    {item.image && near ? (
                      <img
                        className="abyss-peek-shot"
                        src={item.image.src}
                        alt=""
                        decoding="async"
                      />
                    ) : null}
                    <p className="abyss-peek-text">{item.text}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <ProjectFile items={items} index={open} onClose={close} onGo={show} />
    </>
  );
}

/** The lines, junctions and travelling light of one layout (decorative). */
function Graph({
  layout,
  hot,
  variant,
}: {
  readonly layout: Layout;
  readonly hot: number | null;
  readonly variant: 'wide' | 'tall';
}) {
  const points = [...layout.nodes, ...layout.hubs];
  const at = (index: number): Point => points[index] ?? [0, 0];
  const [w, h] = layout.size;
  return (
    <svg
      className="abyss-net-graph"
      data-variant={variant}
      viewBox={`0 0 ${String(w)} ${String(h)}`}
      aria-hidden="true"
      focusable="false"
    >
      {layout.edges.map(([from, to]) => {
        const [x1, y1] = at(from);
        const [x2, y2] = at(to);
        return (
          <line
            key={`${String(from)}-${String(to)}`}
            className="abyss-net-edge"
            data-hot={hot !== null && (from === hot || to === hot) ? '' : undefined}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
          />
        );
      })}
      {layout.chain.map(([from, to], step) => {
        const [x1, y1] = at(from);
        const [x2, y2] = at(to);
        return (
          <line
            key={`pulse-${String(from)}-${String(to)}`}
            className="abyss-net-pulse"
            style={{ '--step': step } as CSSProperties}
            pathLength={100}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
          />
        );
      })}
      {layout.hubs.map(([x, y]) => (
        <circle key={`${String(x)}-${String(y)}`} className="abyss-net-hub" cx={x} cy={y} r={3} />
      ))}
    </svg>
  );
}

/**
 * The project card (owner, 2026-12-09, after the reference's card: "minimum
 * words but explain clear and short, cover all points", D-050; replaces the
 * file of D-048). A two-column sheet assembles over the dived-into network:
 * the live demo's first screen, the description and the challenges on the
 * left; features, architecture and stack on the right; the neighbouring
 * projects underneath. A project without a live demo shows its architecture
 * in the picture's place, and its challenges close the right column (D-052).
 * On phones it is one scrolling column.
 *
 * Role, year and challenges come from the owner only. Until they are given,
 * production leaves them out; the local dev server shows marked placeholders.
 */
function ProjectFile({
  items,
  index,
  onClose,
  onGo,
}: {
  readonly items: readonly Item[];
  readonly index: number | null;
  readonly onClose: () => void;
  readonly onGo: (index: number) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const closer = useRef<HTMLButtonElement>(null);
  const item = index === null ? undefined : items[index];

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (item && !dialog.open) {
      dialog.showModal();
      closer.current?.focus();
    }
    if (!item && dialog.open) dialog.close();
  }, [item]);

  const count = items.length;
  const previous = index === null ? 0 : (index - 1 + count) % count;
  const next = index === null ? 0 : (index + 1) % count;

  return (
    <dialog
      ref={ref}
      className="abyss-file"
      aria-labelledby="abyss-file-title"
      onClose={onClose}
      onClick={(event) => {
        // A click on the backdrop (the dialog element itself) closes it.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {item && index !== null ? (
        <article className="abyss-file-frame">
          <span className="abyss-file-corners" aria-hidden="true" />
          <header className="abyss-file-head">
            <div className="abyss-file-name">
              <h3 id="abyss-file-title" className="abyss-file-title">
                {item.title}
              </h3>
              <ul className="abyss-file-facts" aria-label="Project facts">
                {projectFacts(item, SHOW_PENDING).map((fact) => (
                  <li key={fact.text}>
                    {fact.pending ? (
                      <span data-pending="">
                        {fact.text}
                        <span className="visually-hidden"> (to come)</span>
                      </span>
                    ) : (
                      fact.text
                    )}
                  </li>
                ))}
              </ul>
            </div>
            {item.links ? (
              <ul className="abyss-file-links" aria-label="Links">
                {item.links.map((link) => (
                  <li key={link.href}>
                    <a
                      className="abyss-file-link"
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${link.label}: ${item.title} (opens in a new tab)`}
                    >
                      {link.label}
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 12 12"
                        aria-hidden="true"
                        focusable="false"
                      >
                        <path
                          d="M3.5 8.5l5-5M4.5 3.5h4v4"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
            <button
              ref={closer}
              type="button"
              className="abyss-file-close"
              aria-label="Close project details"
              onClick={onClose}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                <path
                  d="M4 4l8 8M12 4l-8 8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </header>

          {/* Keyed by project: switching replays the assembly. */}
          <div key={index} className="abyss-file-body">
            <div className="abyss-file-col">
              {item.image ? (
                <div
                  className="abyss-file-mod abyss-file-shot"
                  style={{ '--i': 0 } as CSSProperties}
                >
                  <img
                    src={item.image.src}
                    alt={item.image.alt}
                    width={1280}
                    height={800}
                    decoding="async"
                  />
                </div>
              ) : item.flows ? (
                <Module id="visual" title="Architecture" order={0} visual>
                  <FlowDiagram flows={item.flows} />
                </Module>
              ) : null}
              {item.text ? (
                <Module id="description" title="Description" order={1}>
                  <p className="abyss-file-text">{item.text}</p>
                </Module>
              ) : null}
              {challengesUnderDescription(item) ? <Challenges item={item} /> : null}
            </div>

            <div className="abyss-file-col">
              {item.features ? (
                <Module id="features" title={item.featuresTitle ?? 'Features'} order={2}>
                  <ul className="abyss-file-features">
                    {item.features.map((feature) => (
                      <li key={feature}>{feature}</li>
                    ))}
                  </ul>
                </Module>
              ) : null}
              {item.image && item.flows ? (
                <Module id="architecture" title="Architecture" order={3}>
                  <FlowChain flows={item.flows} />
                </Module>
              ) : null}
              {item.tags ? (
                <Module id="stack" title="Stack" order={4}>
                  <ul className="abyss-file-stack">
                    {item.tags.map((tag) => (
                      <li key={tag}>{tag}</li>
                    ))}
                  </ul>
                </Module>
              ) : null}
              {challengesUnderDescription(item) ? null : <Challenges item={item} />}
            </div>
          </div>

          <nav className="abyss-file-pager" aria-label="Other projects">
            <button
              type="button"
              className="abyss-file-step"
              data-direction="previous"
              onClick={() => {
                onGo(previous);
              }}
            >
              <Chevron />
              <span className="abyss-file-step-label">
                <span className="abyss-file-step-hint">Previous</span>
                {items[previous]?.title}
              </span>
            </button>
            <p className="abyss-file-count">
              <span className="visually-hidden">Project </span>
              {pad(index + 1)}
              <span aria-hidden="true"> / </span>
              <span className="visually-hidden"> of </span>
              {pad(count)}
            </p>
            <button
              type="button"
              className="abyss-file-step"
              data-direction="next"
              onClick={() => {
                onGo(next);
              }}
            >
              <span className="abyss-file-step-label">
                <span className="abyss-file-step-hint">Next</span>
                {items[next]?.title}
              </span>
              <Chevron />
            </button>
          </nav>
        </article>
      ) : null}
    </dialog>
  );
}

/** One short paragraph from the owner (D-051); placed by challengesUnderDescription (D-052). */
function Challenges({ item }: { readonly item: Item }) {
  if (item.challenge) {
    return (
      <Module id="challenges" title="Challenges" order={5}>
        <p className="abyss-file-text abyss-file-challenge">{item.challenge}</p>
      </Module>
    );
  }
  if (!SHOW_PENDING) return null;
  return (
    <Module id="challenges" title="Challenges" order={5}>
      <p className="abyss-file-text" data-pending="">
        To come: a short paragraph from the owner.
      </p>
    </Module>
  );
}

function Module({
  id,
  title,
  order,
  visual = false,
  children,
}: {
  readonly id: string;
  readonly title: string;
  readonly order: number;
  /** Fills the picture's place (a project without a live demo). */
  readonly visual?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <section
      className="abyss-file-mod"
      data-visual={visual ? '' : undefined}
      style={{ '--i': order } as CSSProperties}
      aria-labelledby={`abyss-file-${id}`}
    >
      <h4 id={`abyss-file-${id}`} className="abyss-file-label">
        {title}
      </h4>
      {children}
    </section>
  );
}

/** The flows as columns of steps with light running down them (the picture's place). */
function FlowDiagram({ flows }: { readonly flows: readonly Flow[] }) {
  return (
    <div className="abyss-flows">
      {flows.map((flow) => (
        <figure key={flow.name} className="abyss-flow">
          <figcaption className="abyss-flow-name">{flow.name}</figcaption>
          <ol className="abyss-flow-steps">
            {flow.steps.map((step, k) => (
              <li key={step} style={{ '--k': k } as CSSProperties}>
                {step}
              </li>
            ))}
          </ol>
        </figure>
      ))}
    </div>
  );
}

/** The flows as compact rows: step, arrow, step (beside a screenshot). */
function FlowChain({ flows }: { readonly flows: readonly Flow[] }) {
  return (
    <div className="abyss-chains">
      {flows.map((flow) => (
        <figure key={flow.name} className="abyss-chain">
          <figcaption className="abyss-chain-name">{flow.name}</figcaption>
          <ol className="abyss-chain-steps">
            {flow.steps.map((step, k) => (
              <li key={step}>
                {k > 0 ? (
                  <svg
                    className="abyss-chain-arrow"
                    width="14"
                    height="8"
                    viewBox="0 0 14 8"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path
                      d="M0 4h12.5M9.5 1l3 3-3 3"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : null}
                <span className="abyss-chain-step">{step}</span>
              </li>
            ))}
          </ol>
        </figure>
      ))}
    </div>
  );
}

function Chevron() {
  return (
    <svg
      className="abyss-file-chevron"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M6 3.5L10.5 8 6 12.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

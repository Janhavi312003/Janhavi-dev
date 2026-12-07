import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Item } from './content.ts';
import { Links } from './PanelLists.tsx';

/**
 * Projects as a network (owner, 2026-12-07, D-047; replaces the arc of
 * D-039): each project is a node of a glowing graph that echoes the 3D
 * network behind it. Lines run through small junctions, a light travels the
 * chain from the first project to the last, and hovering or focusing a
 * project lights its own connections and shows its one-line summary. Opening
 * it shows the full card in a dialog, as before.
 *
 * Two layouts share one list: a wide constellation on landscape screens and
 * a compact two-by-two web on phones, so all four projects fit on screen.
 * Touch has no hover, so there the cards stay compact (number and name) and
 * a tap opens the full card.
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

export function ProjectsArc({ items }: { readonly items: readonly Item[] }) {
  const [open, setOpen] = useState<number | null>(null);
  // The project whose connections are lit (hover or keyboard focus).
  const [hot, setHot] = useState<number | null>(null);

  const place = (layout: Layout, index: number) => {
    const [x, y] = layout.nodes[index] ?? [0, 0];
    return [`${String((x / layout.size[0]) * 100)}%`, `${String((y / layout.size[1]) * 100)}%`];
  };

  return (
    <>
      <div className="abyss-projects" data-drift="">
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
                    type="button"
                    className="abyss-project-node"
                    aria-haspopup="dialog"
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
                      setOpen(index);
                    }}
                  >
                    <span className="abyss-project-index" aria-hidden="true">
                      {pad(index + 1)}
                    </span>
                    <span className="abyss-project-name">{item.title}</span>
                    {item.meta ? (
                      <span className="abyss-project-reveal">
                        <span className="abyss-project-summary">{item.meta}</span>
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <ProjectDialog
        item={open === null ? undefined : items[open]}
        onClose={() => {
          setOpen(null);
        }}
      />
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

function ProjectDialog({
  item,
  onClose,
}: {
  readonly item: Item | undefined;
  readonly onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (item && !dialog.open) dialog.showModal();
    if (!item && dialog.open) dialog.close();
  }, [item]);

  return (
    <dialog
      ref={ref}
      className="abyss-dialog"
      aria-labelledby="abyss-dialog-title"
      onClose={onClose}
      onClick={(event) => {
        // A click on the backdrop (the dialog element itself) closes it.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {item ? (
        <article className="abyss-dialog-card">
          <h3 id="abyss-dialog-title" className="abyss-dialog-title">
            {item.title}
          </h3>
          {item.meta ? <p className="abyss-item-meta">{item.meta}</p> : null}
          {item.text ? <p className="abyss-dialog-text">{item.text}</p> : null}
          {item.tags ? (
            <ul className="abyss-tags" aria-label="Built with">
              {item.tags.map((tag) => (
                <li key={tag}>{tag}</li>
              ))}
            </ul>
          ) : null}
          {item.links ? <Links links={item.links} context={item.title} /> : null}
          <button
            type="button"
            className="abyss-dialog-close"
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
        </article>
      ) : null}
    </dialog>
  );
}

import { useState, type CSSProperties } from 'react';
import type { Item } from './content.ts';

/**
 * Experience as a stacked deck (owner request, D-034): the most recent role in
 * front, the others fanned up behind it with their titles peeking out. Clicking
 * a card behind brings it forward; the previous and next buttons do the same
 * from the keyboard. Each card opens on its role, organisation and dates;
 * the bullet points open on request (D-039). An original implementation of the idea from the owner's
 * earlier site; no code is reused from it.
 */
export function ExperienceDeck({ items }: { readonly items: readonly Item[] }) {
  const [front, setFront] = useState(0);
  // First view is the role, organisation and dates; the work opens on request (D-039).
  const [expanded, setExpanded] = useState(false);
  const count = items.length;
  const show = (index: number) => {
    setFront(((index % count) + count) % count);
    setExpanded(false);
  };
  const current = items[front];

  return (
    <div className="abyss-deck">
      <ol className="abyss-deck-stack" style={{ '--count': String(count) } as CSSProperties}>
        {items.map((item, index) => {
          const depth = (index - front + count) % count;
          const isFront = depth === 0;
          return (
            <li
              key={`${item.title}-${item.meta ?? ''}`}
              className="abyss-deck-card"
              data-depth={depth}
              style={{ '--depth': String(depth), zIndex: count - depth } as CSSProperties}
            >
              <article aria-hidden={isFront ? undefined : true} inert={!isFront}>
                <h3 className="abyss-deck-title">{item.title}</h3>
                <p className="abyss-deck-meta">
                  {item.meta}
                  {item.date ? <span> · {item.date}</span> : null}
                </p>
                {isFront && item.points ? (
                  <>
                    <button
                      type="button"
                      className="abyss-more-toggle"
                      aria-expanded={expanded}
                      aria-controls="abyss-deck-points"
                      onClick={() => {
                        setExpanded(!expanded);
                      }}
                    >
                      {expanded ? 'Hide details' : 'What I did'}
                    </button>
                    {expanded ? (
                      <ul id="abyss-deck-points" className="abyss-deck-points">
                        {item.points.map((point) => (
                          <li key={point}>{point}</li>
                        ))}
                      </ul>
                    ) : null}
                  </>
                ) : null}
              </article>
              {isFront ? null : (
                // Pointer convenience only: the buttons below do the same from the keyboard.
                <button
                  type="button"
                  className="abyss-deck-peek"
                  tabIndex={-1}
                  aria-hidden="true"
                  onClick={() => {
                    show(index);
                  }}
                />
              )}
            </li>
          );
        })}
      </ol>

      <div className="abyss-deck-controls">
        <button
          type="button"
          className="abyss-deck-step"
          aria-label="Previous role"
          onClick={() => {
            show(front - 1);
          }}
        >
          <Chevron direction="left" />
        </button>
        <p className="abyss-deck-count" aria-live="polite">
          <span className="visually-hidden">
            Showing {current?.title}, {current?.meta}.{' '}
          </span>
          {front + 1} / {count}
        </p>
        <button
          type="button"
          className="abyss-deck-step"
          aria-label="Next role"
          onClick={() => {
            show(front + 1);
          }}
        >
          <Chevron direction="right" />
        </button>
      </div>
    </div>
  );
}

function Chevron({ direction }: { readonly direction: 'left' | 'right' }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path
        d={direction === 'left' ? 'M10 3.5 5.5 8l4.5 4.5' : 'M6 3.5 10.5 8 6 12.5'}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

import { useState, type CSSProperties, type KeyboardEvent } from 'react';
import type { Item } from './content.ts';

/**
 * Skills as a 3D orbit (owner, 2026-12-07, after a reference portfolio's
 * pattern, not its markup; D-046): the skill groups are crystal modules on a
 * ring that lies on a tilted floor in real CSS perspective, centred on the
 * screen. Modules shrink, dim and pass behind the core as they travel to the
 * back. Hovering, focusing or tapping a module opens its skills in a glass
 * readout at the core; clicking pins it, Escape unpins it. The ring stops
 * while a module is in use, so nothing moves away from the pointer.
 *
 * The ring turns on the compositor: the plane spins one way and every module
 * face counter-spins the other way on the same clock, so the faces always
 * look at the visitor without any per-frame script.
 */

const READOUT_ID = 'skills-readout';
const pad = (n: number) => String(n).padStart(2, '0');

export function SkillOrbit({ items }: { readonly items: readonly Item[] }) {
  const [pinned, setPinned] = useState<number | null>(null);
  const [preview, setPreview] = useState<number | null>(null);
  const active = preview ?? pinned;

  // The readout keeps its last module while it fades out, instead of
  // emptying first (derived state, per React's "storing information from
  // previous renders").
  const [shown, setShown] = useState<number | null>(null);
  if (active !== null && active !== shown) setShown(active);
  const item = shown === null ? undefined : items[shown];

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && pinned !== null) setPinned(null);
  };

  return (
    // The keydown listener only catches Escape bubbling from the module buttons.
    <div
      className="abyss-orbit"
      data-drift=""
      data-active={active === null ? undefined : ''}
      onKeyDown={onKeyDown}
    >
      <div className="abyss-orbit-stage">
        <div className="abyss-orbit-plane">
          <span className="abyss-orbit-ring" aria-hidden="true" />
          <span className="abyss-orbit-ring abyss-orbit-ring-ticks" aria-hidden="true" />
          <span className="abyss-orbit-ring abyss-orbit-ring-inner" aria-hidden="true" />
          <span className="abyss-orbit-ring abyss-orbit-ring-tilted" aria-hidden="true" />
          <span className="abyss-orbit-face abyss-orbit-core" aria-hidden="true">
            <Crystal />
          </span>
          <ul className="abyss-orbit-nodes" aria-label="Skill modules">
            {items.map((entry, index) => {
              const angle = (index * 360) / items.length - 90;
              return (
                <li
                  key={entry.title}
                  className="abyss-orbit-slot"
                  style={
                    {
                      '--a': `${String(angle)}deg`,
                      // Where this module starts in the depth cycle (0..1).
                      '--phase': String((((angle % 360) + 360) % 360) / 360),
                      '--i': index,
                    } as CSSProperties
                  }
                >
                  <button
                    type="button"
                    className="abyss-orbit-face abyss-orbit-node"
                    aria-pressed={pinned === index}
                    aria-controls={READOUT_ID}
                    data-active={active === index ? '' : undefined}
                    onPointerEnter={(event) => {
                      if (event.pointerType === 'mouse') setPreview(index);
                    }}
                    onPointerLeave={() => {
                      setPreview(null);
                    }}
                    onFocus={(event) => {
                      // Keyboard focus previews. The focus a tap gives does
                      // not, so a second tap closes the module (D-048).
                      if (event.currentTarget.matches(':focus-visible')) setPreview(index);
                    }}
                    onBlur={() => {
                      setPreview(null);
                    }}
                    onClick={() => {
                      setPinned(pinned === index ? null : index);
                    }}
                  >
                    <span className="abyss-orbit-body">
                      <span className="abyss-orbit-crystal" aria-hidden="true">
                        <Crystal />
                      </span>
                      <span className="abyss-orbit-index">{pad(index + 1)}</span>
                      <span className="abyss-orbit-name">{entry.title}</span>
                      <span className="abyss-orbit-count">{entry.tags?.length ?? 0} tools</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <p className="abyss-orbit-hint">Tap a module to see its tools</p>

      <div id={READOUT_ID} className="abyss-readout" aria-live="polite">
        {item && shown !== null ? (
          <>
            <p className="abyss-readout-head">
              <span className="abyss-readout-index">{pad(shown + 1)}</span>
              <span className="abyss-readout-title">{item.title}</span>
              <span className="abyss-readout-count">{item.tags?.length ?? 0} tools</span>
            </p>
            {/* Keyed so each module's skills arrive in their own short cascade. */}
            <ul key={shown} className="abyss-lane-skills" aria-label={`${item.title} skills`}>
              {(item.tags ?? []).map((tag, index) => (
                <li
                  key={tag}
                  className="abyss-skill"
                  data-revealed=""
                  style={{ '--k': index } as CSSProperties}
                >
                  <span className="abyss-skill-gem" aria-hidden="true" />
                  {tag}
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
    </div>
  );
}

/**
 * A wireframe octahedron built in real 3D: two upright diamonds crossed at
 * right angles carry its eight slanted edges, and a flat square carries its
 * waist. A ring circles the waist. It turns on its vertical axis.
 */
function Crystal() {
  return (
    <span className="abyss-crystal-tilt">
      <svg className="abyss-crystal-halo" viewBox="0 0 48 48" focusable="false">
        <circle cx="24" cy="24" r="21" />
      </svg>
      <span className="abyss-crystal-spin">
        <svg className="abyss-crystal-face" viewBox="0 0 48 48" focusable="false">
          <path d="M24 4L38 24L24 44L10 24Z" />
        </svg>
        <svg
          className="abyss-crystal-face abyss-crystal-face-cross"
          viewBox="0 0 48 48"
          focusable="false"
        >
          <path d="M24 4L38 24L24 44L10 24Z" />
        </svg>
        <svg
          className="abyss-crystal-face abyss-crystal-waist"
          viewBox="0 0 48 48"
          focusable="false"
        >
          <path d="M10 24L24 10L38 24L24 38Z" />
        </svg>
      </span>
    </span>
  );
}

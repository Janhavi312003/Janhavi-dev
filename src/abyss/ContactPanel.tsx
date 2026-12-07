import { useEffect, useState } from 'react';
import { EMAIL, RESUME_URL, SOCIAL } from './content.ts';
import { MARKS } from './marks.ts';

const ARROW_MARK = 'M7 17L17 7M9 7h8v8';

const DOCUMENT_MARK =
  'M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm7 1.5V8h4.5M8 12.5h8M8 16h8';

/**
 * Contact as a terminal card (owner direction D-040, after the reference): a
 * glass panel beside the heading that comes closer as the camera arrives, with
 * the email as its headline (copyable) and the profiles and résumé as clean,
 * letter-spaced buttons.
 *
 * Owner, 2026-12-07: the handles on the right of each link are removed; the
 * links sit as a 2×2 grid of tiles, each with its mark and a ↗ that lifts on
 * hover.
 */
export function ContactPanel() {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => {
      setCopied(false);
    }, 2000);
    return () => {
      clearTimeout(timer);
    };
  }, [copied]);

  const copy = () => {
    void navigator.clipboard.writeText(EMAIL).then(
      () => {
        setCopied(true);
      },
      () => {
        // Clipboard refused (permissions): the mailto link still works.
      },
    );
  };

  const links = [
    ...SOCIAL.map((link) => ({
      ...link,
      mark: MARKS[link.label],
      stroke: false,
      rel: 'noopener noreferrer',
    })),
    {
      label: 'Résumé',
      href: RESUME_URL,
      mark: DOCUMENT_MARK,
      stroke: true,
      rel: 'noopener',
    },
  ];

  return (
    <div className="abyss-terminal" data-drift="">
      <div className="abyss-terminal-card">
        <p className="abyss-terminal-eyebrow">Direct line</p>

        <div className="abyss-email">
          <a className="abyss-email-link" href={`mailto:${EMAIL}`}>
            {EMAIL}
          </a>
          <button type="button" className="abyss-copy" onClick={copy} data-copied={copied}>
            {copied ? 'Copied' : 'Copy'}
          </button>
          <span className="visually-hidden" aria-live="polite">
            {copied ? 'Email address copied' : ''}
          </span>
        </div>

        <ul className="abyss-terminal-links">
          {links.map((link) => (
            <li key={link.label}>
              <a
                className="abyss-terminal-link"
                href={link.href}
                target="_blank"
                rel={link.rel}
                aria-label={`${link.label}${link.label === 'Résumé' ? ', PDF' : ''} (opens in a new tab)`}
              >
                <svg
                  className="abyss-terminal-mark"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path
                    d={link.mark ?? ''}
                    fill={link.stroke ? 'none' : 'currentColor'}
                    stroke={link.stroke ? 'currentColor' : 'none'}
                    strokeWidth={link.stroke ? 1.6 : 0}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <svg
                  className="abyss-terminal-arrow"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path
                    d={ARROW_MARK}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="abyss-terminal-label">{link.label}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

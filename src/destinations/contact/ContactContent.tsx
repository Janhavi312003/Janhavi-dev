import type { ContactOption, PortfolioContent } from '../../content/types.ts';
import { published } from '../../content/selectors.ts';
import { contactActions } from '../../state/contact.ts';

/** Where an option leads, shown beside its name (INTERACTIONS §11: reveals its link). */
function destinationText(href: string): string {
  if (href.startsWith('mailto:')) return href.slice('mailto:'.length);
  try {
    const url = new URL(href);
    return `${url.hostname.replace(/^www\./, '')}${url.pathname.replace(/\/$/, '')}`;
  } catch {
    return href;
  }
}

/**
 * Contact (INTERACTIONS §11, ARCHITECTURE §4). Only real, verified
 * destinations render (CONTENT.md §8): nothing — not even a placeholder —
 * until they are verified. Each option is a real link: email opens the mail
 * client; platforms open in a new tab. Hover and focus highlight the matching
 * floating option in the scene.
 */
export function ContactContent({ content }: { readonly content: PortfolioContent }) {
  const options = published(content.contact).filter(
    (option): option is ContactOption & { href: string } => option.href !== undefined,
  );
  if (options.length === 0) return null;
  return (
    <ul className="contact-options">
      {options.map((option) => {
        const external = !option.href.startsWith('mailto:');
        const highlight = {
          onFocus: () => {
            contactActions.highlight(option.id);
          },
          onBlur: () => {
            contactActions.highlight(null);
          },
          onPointerEnter: () => {
            contactActions.highlight(option.id);
          },
          onPointerLeave: () => {
            contactActions.highlight(null);
          },
        };
        return (
          <li key={option.id}>
            <a
              className="contact-option"
              href={option.href}
              {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              {...highlight}
            >
              <span className="contact-label">{option.label}</span>
              <span className="contact-destination">{destinationText(option.href)}</span>
              {external ? <span className="visually-hidden"> (opens in a new tab)</span> : null}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

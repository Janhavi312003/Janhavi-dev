import { published } from '../../content/selectors.ts';
import type { PortfolioContent } from '../../content/types.ts';

/**
 * Certifications (INTERACTIONS §10). Only verified credentials render; none
 * are verified yet, and placeholders are never shown (CONTENT.md §7).
 */
export function CertificationsContent({ content }: { readonly content: PortfolioContent }) {
  const credentials = published(content.certifications);
  if (credentials.length === 0) return null;
  return (
    <ul className="credential-list">
      {credentials.map((credential) => (
        <li key={credential.id}>
          <span className="credential-name">{credential.name}</span>
          <span className="credential-issuer">{credential.issuer}</span>
        </li>
      ))}
    </ul>
  );
}

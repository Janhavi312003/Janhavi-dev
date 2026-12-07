import type { Item, Link, Panel } from './content.ts';

/**
 * Panel lists, disclosed in layers (D-039): the first view is a short scan
 * (titles, organisations, dates); descriptions, links and long lists open on
 * request.
 */

export function Links({
  links,
  context,
}: {
  readonly links: readonly Link[];
  readonly context: string;
}) {
  return (
    <p className="abyss-links">
      {links.map((link) => {
        const external = /^https?:/.test(link.href);
        return (
          <a
            key={link.href}
            className="abyss-link"
            href={link.href}
            {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            aria-label={
              link.label === context
                ? undefined
                : `${link.label}: ${context}${external ? ' (opens in a new tab)' : ''}`
            }
          >
            {link.label}
          </a>
        );
      })}
    </p>
  );
}

interface Group {
  readonly label: string | undefined;
  readonly items: Item[];
}

/** Items carry a group label on the first item of each group. */
function grouped(items: readonly Item[]): Group[] {
  const groups: Group[] = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (!last || (item.group !== undefined && item.group !== last.label)) {
      groups.push({ label: item.group, items: [item] });
    } else {
      last.items.push(item);
    }
  }
  return groups;
}

export function ItemList({ panel }: { readonly panel: Panel }) {
  return (
    <div className={panel.timeline ? 'abyss-groups abyss-timeline' : 'abyss-groups'}>
      {grouped(panel.items).map((group, index) => {
        const list = (
          <ul className="abyss-items">
            {group.items.map((item) => (
              <ItemRow key={item.title} item={item} disclose={panel.disclose === true} />
            ))}
          </ul>
        );
        if (group.label && panel.collapsedGroups?.includes(group.label)) {
          return (
            <details key={group.label} className="abyss-group abyss-group-collapsible">
              <summary className="abyss-item-group">
                {group.label}
                <span className="abyss-count"> · {group.items.length}</span>
              </summary>
              {list}
            </details>
          );
        }
        return (
          <section key={group.label ?? index} className="abyss-group" aria-label={group.label}>
            {group.label ? (
              <p className="abyss-item-group" aria-hidden="true">
                {group.label}
              </p>
            ) : null}
            {list}
          </section>
        );
      })}
    </div>
  );
}

function ItemRow({ item, disclose }: { readonly item: Item; readonly disclose: boolean }) {
  const metaLine = [item.meta, item.date].filter(Boolean).join(' · ');
  const body = (
    <>
      {item.text ? <p className="abyss-item-text">{item.text}</p> : null}
      {item.links ? <Links links={item.links} context={item.title} /> : null}
    </>
  );
  const hasBody = Boolean(item.text ?? item.links);
  return (
    <li>
      <p className="abyss-item-title">{item.title}</p>
      {metaLine ? <p className="abyss-item-meta">{metaLine}</p> : null}
      {hasBody && disclose ? (
        <details className="abyss-more">
          <summary>Details</summary>
          {body}
        </details>
      ) : (
        body
      )}
    </li>
  );
}

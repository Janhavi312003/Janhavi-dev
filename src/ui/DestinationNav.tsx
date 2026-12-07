import { useMemo, type CSSProperties, type MouseEvent } from 'react';
import { revealState } from '../app/layout/reveal.ts';
import type { Point } from '../app/layout/homeLayout.ts';
import { useAppNavigation } from '../app/navigation/useAppNavigation.ts';
import { DESTINATION_LABELS, DESTINATIONS } from '../app/navigation/routes.ts';
import { navigationActions, useNavigationState, type NodeKey } from '../state/navigation.ts';
import { useRenderState } from '../state/render.ts';
import { AppLink } from './AppLink.tsx';
import { NodeIcon } from './NodeIcon.tsx';

function placed(point: Point | undefined): CSSProperties | undefined {
  if (!point) return undefined;
  return {
    '--node-x': `${point.x.toFixed(1)}px`,
    '--node-y': `${point.y.toFixed(1)}px`,
  } as CSSProperties;
}

/**
 * Semantic controls for all six destinations (INTERACTIONS §1, §4). With the
 * 3D scene they sit on top of their nodes in the network and are the nodes'
 * hit targets; Home is integrated into the network as an HTML control with
 * no 3D object. Without WebGL they are a plain, complete list.
 *
 * During the opening, a control's node may not be revealed yet: the control
 * still exists and is focusable, and focusing it reveals the node at once
 * (INTERACTIONS §2).
 */
export function DestinationNav() {
  const navigation = useAppNavigation();
  const atHome = navigation.resolved.route.kind === 'home';
  const layout = useNavigationState((state) => state.layout);
  // Select stable inputs; the reveal itself is derived (a new object each time).
  const progress = useNavigationState((state) => state.progress);
  const early = useNavigationState((state) => state.early);
  const latched = useNavigationState((state) => state.latched);
  const skip = useNavigationState((state) => state.skip);
  const reveal = useMemo(
    () => revealState({ progress, early, latched, skip }),
    [progress, early, latched, skip],
  );
  const spatial = useRenderState(
    (state) => state.status !== 'unavailable' && state.status !== 'fallback',
  );
  const mode = spatial && layout ? 'spatial' : 'list';

  const goHome = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    navigation.home();
  };

  const interactions = (key: NodeKey) => ({
    onFocus: () => {
      navigationActions.reveal(key);
      navigationActions.hover(key);
    },
    onBlur: () => {
      navigationActions.hover(null);
    },
    onPointerEnter: () => {
      navigationActions.hover(key);
    },
    onPointerLeave: () => {
      navigationActions.hover(null);
    },
  });

  return (
    <nav aria-label="Destinations" className="destination-nav" data-mode={mode}>
      <ul>
        <li data-revealed={String(reveal.home)} style={placed(layout?.home)}>
          <a
            href="/"
            className="node-control node-home"
            data-destination="home"
            aria-current={atHome ? 'page' : undefined}
            onClick={goHome}
            {...interactions('home')}
          >
            <span className="node-orb" aria-hidden="true" />
            <span className="node-label">Home</span>
          </a>
        </li>
        {DESTINATIONS.map((id) => (
          <li key={id} data-revealed={String(reveal.nodes[id])} style={placed(layout?.nodes[id])}>
            <AppLink
              to={`/${id}`}
              opens="destination"
              className="node-control"
              data-destination={id}
              {...interactions(id)}
            >
              <span className="node-orb" aria-hidden="true">
                <NodeIcon id={id} />
              </span>
              <span className="node-label">{DESTINATION_LABELS[id]}</span>
            </AppLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

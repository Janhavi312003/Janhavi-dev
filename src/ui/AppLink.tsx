import type { MouseEvent, ReactNode } from 'react';
import { useAppNavigation } from '../app/navigation/useAppNavigation.ts';
import { rememberOpener, type FocusLevel } from '../state/focus.ts';

interface AppLinkProps {
  readonly to: string;
  /** Records this link as the opener of the level it leads to. */
  readonly opens?: FocusLevel;
  readonly className?: string;
  readonly children: ReactNode;
  readonly [dataAttribute: `data-${string}`]: string | undefined;
  readonly 'aria-describedby'?: string;
  readonly 'aria-current'?: 'page';
  readonly onFocus?: () => void;
  readonly onBlur?: () => void;
  readonly onPointerEnter?: () => void;
  readonly onPointerLeave?: () => void;
}

/**
 * Semantic link that navigates inside the app with a stamped history entry.
 * Modified clicks (new tab/window) keep the browser's default behaviour.
 */
export function AppLink({ to, opens, children, ...rest }: AppLinkProps) {
  const navigation = useAppNavigation();

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    if (opens) rememberOpener(opens, event.currentTarget);
    navigation.goTo(to);
  };

  return (
    <a href={to} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}

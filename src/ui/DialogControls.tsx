import type { MouseEvent } from 'react';
import { useAppNavigation } from '../app/navigation/useAppNavigation.ts';

/**
 * Home and Close controls present in every destination dialog and card
 * (INTERACTIONS §12): they work while the page behind the modal is inert.
 */
export function DialogControls({ onClose }: { readonly onClose: () => void }) {
  const navigation = useAppNavigation();

  const goHome = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    navigation.home();
  };

  return (
    <div className="dialog-controls">
      <a href="/" className="control" onClick={goHome}>
        Home
      </a>
      <button type="button" className="control" onClick={onClose}>
        Close
      </button>
    </div>
  );
}

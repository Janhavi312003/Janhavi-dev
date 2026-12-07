import {
  useEffect,
  useId,
  useRef,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface ModalDialogProps {
  /** Visible heading; also the dialog's accessible name. */
  readonly title: string;
  readonly headingLevel?: 2 | 3;
  /** Close one level (Escape, or a close request from the browser). */
  readonly onEscape: () => void;
  /** Changing this re-runs initial focus (e.g. moving between levels in one dialog). */
  readonly focusKey?: string;
  /** Element to focus instead of the heading when `focusKey` changes. */
  readonly initialFocus?: () => HTMLElement | null;
  readonly className?: string;
  readonly style?: CSSProperties;
  readonly children: ReactNode;
}

/**
 * Native modal <dialog> (INTERACTIONS §12): showModal() makes the rest of the
 * page inert; Tab is trapped inside; Escape closes one level; initial focus
 * goes to the heading, never to an interactive control.
 */
export function ModalDialog({
  title,
  headingLevel = 2,
  onEscape,
  focusKey,
  initialFocus,
  className,
  style,
  children,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const mounted = useRef(false);
  const onEscapeRef = useRef(onEscape);
  const initialFocusRef = useRef(initialFocus);
  const headingId = useId();

  useEffect(() => {
    onEscapeRef.current = onEscape;
    initialFocusRef.current = initialFocus;
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    mounted.current = true;
    if (!dialog.open) dialog.showModal();
    return () => {
      mounted.current = false;
      if (dialog.open) dialog.close();
    };
  }, []);

  useEffect(() => {
    (initialFocusRef.current?.() ?? headingRef.current)?.focus();
  }, [focusKey]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onEscapeRef.current();
      return;
    }
    if (event.key !== 'Tab') return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    // Only the dialog that owns the focused element traps Tab; a nested dialog handles its own.
    if (!(event.target instanceof Element) || event.target.closest('dialog') !== dialog) return;
    const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (element) => element.closest('dialog') === dialog && element.offsetParent !== null,
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) {
      event.preventDefault();
      return;
    }
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === headingRef.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const Heading = headingLevel === 2 ? 'h2' : 'h3';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      className={className}
      style={style}
      onKeyDown={handleKeyDown}
      onCancel={(event) => {
        // Close requests that bypass the keyboard handler (e.g. a system back gesture).
        event.preventDefault();
        onEscapeRef.current();
      }}
      onClose={() => {
        // The browser may close a dialog without a cancelable request; keep the URL in sync.
        const dialog = dialogRef.current;
        if (mounted.current && dialog && !dialog.open) onEscapeRef.current();
      }}
    >
      <Heading id={headingId} ref={headingRef} tabIndex={-1} className="dialog-title">
        {title}
      </Heading>
      {children}
    </dialog>
  );
}

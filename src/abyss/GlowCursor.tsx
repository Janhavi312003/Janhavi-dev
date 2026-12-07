import { useEffect, useRef } from 'react';

const INTERACTIVE = 'a, button, summary, [role="button"], label';

/**
 * A glowing ring that follows the mouse (owner request, after the reference).
 * Mouse and trackpad only: touch keeps its own behaviour. The ring trails the
 * pointer slightly and widens over anything clickable; a small dot marks the
 * exact point. Its loop runs only while the ring is catching up. Under
 * reduced motion the ring follows exactly, without the trailing.
 */
export function GlowCursor() {
  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ring = ringRef.current;
    const dot = dotRef.current;
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    if (!ring || !dot || !fine.matches) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const root = document.documentElement;
    root.dataset['cursor'] = 'glow';
    const target = { x: -100, y: -100 };
    const at = { x: -100, y: -100 };
    let frame = 0;
    let last = 0;

    const place = () => {
      ring.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0)`;
    };

    const follow = (time: number) => {
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      const k = 1 - Math.exp(-dt * 22);
      at.x += (target.x - at.x) * k;
      at.y += (target.y - at.y) * k;
      place();
      const settled = Math.abs(target.x - at.x) < 0.2 && Math.abs(target.y - at.y) < 0.2;
      frame = settled ? 0 : requestAnimationFrame(follow);
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      target.x = event.clientX;
      target.y = event.clientY;
      dot.style.transform = `translate3d(${String(target.x)}px, ${String(target.y)}px, 0)`;
      ring.dataset['shown'] = 'true';
      dot.dataset['shown'] = 'true';
      if (still) {
        at.x = target.x;
        at.y = target.y;
        place();
      } else if (frame === 0) {
        last = performance.now();
        frame = requestAnimationFrame(follow);
      }
    };
    const onOver = (event: PointerEvent) => {
      const active = event.target instanceof Element && event.target.closest(INTERACTIVE) !== null;
      ring.dataset['active'] = String(active);
    };
    const onDown = () => {
      ring.dataset['pressed'] = 'true';
    };
    const onUp = () => {
      ring.dataset['pressed'] = 'false';
    };
    const onLeave = () => {
      ring.dataset['shown'] = 'false';
      dot.dataset['shown'] = 'false';
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerover', onOver, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      delete root.dataset['cursor'];
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerover', onOver);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return (
    <>
      <div ref={ringRef} className="abyss-cursor" aria-hidden="true" />
      <div ref={dotRef} className="abyss-cursor-dot" aria-hidden="true" />
    </>
  );
}

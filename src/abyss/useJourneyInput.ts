import { useEffect } from 'react';
import { journeyActions, LAST } from './journey.ts';

/** Path progress per pixel of wheel travel: one stop is roughly 500px. */
const WHEEL_RATE = 0.002;
/** Path progress per pixel of finger travel. */
const TOUCH_RATE = 0.004;
/** Input pause after which travel settles on a stop. */
const SETTLE_MS = 170;
/** Reduced motion: wheel distance that counts as one deliberate step. */
const STEP_THRESHOLD = 80;

const LINE_HEIGHT = 16;

/** True when the event started inside a region that scrolls on its own. */
function insideScroller(target: EventTarget | null, deltaY: number): boolean {
  let node = target instanceof Element ? target : null;
  while (node && node !== document.body) {
    if (node instanceof HTMLElement && node.dataset['scrollable'] !== undefined) {
      const room = node.scrollHeight - node.clientHeight;
      if (room > 1) {
        // Let the panel scroll until it reaches its end in this direction.
        if (deltaY > 0 && node.scrollTop < room - 1) return true;
        if (deltaY < 0 && node.scrollTop > 0) return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

function typing(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/** An open modal (a project's details) owns the input until it closes. */
function modalOpen(): boolean {
  return document.querySelector('dialog[open]') !== null;
}

function activatable(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && ['A', 'BUTTON', 'SUMMARY'].includes(target.tagName);
}

/**
 * Wheel, touch and keyboard travel along the journey (D-024). Continuous
 * input moves the camera freely and settles on the nearest stop, biased in
 * the direction of travel; reduced motion turns every gesture into one step.
 */
export function useJourneyInput(reducedMotion: boolean): void {
  useEffect(() => {
    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    let direction = 0;
    let stepBudget = 0;
    let stepLocked = false;

    const scheduleSettle = () => {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        journeyActions.settle(direction);
        direction = 0;
        stepBudget = 0;
        stepLocked = false;
      }, SETTLE_MS);
    };

    const scheduleSettleReduced = () => {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        stepBudget = 0;
        stepLocked = false;
      }, SETTLE_MS * 2);
    };

    const travel = (delta: number) => {
      if (delta === 0) return;
      direction = Math.sign(delta);
      if (reducedMotion) {
        // One gesture, one step: a trackpad's long tail must not skip stops.
        stepBudget += delta;
        if (!stepLocked && Math.abs(stepBudget) >= STEP_THRESHOLD) {
          stepLocked = true;
          journeyActions.step(stepBudget > 0 ? 1 : -1, true);
        }
        scheduleSettleReduced();
        return;
      }
      journeyActions.nudge(delta);
      scheduleSettle();
    };

    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || modalOpen()) return; // pinch-zoom, or a dialog is open
      const unit =
        event.deltaMode === 1 ? LINE_HEIGHT : event.deltaMode === 2 ? window.innerHeight : 1;
      const pixels = Math.max(-140, Math.min(140, event.deltaY * unit));
      if (insideScroller(event.target, pixels)) return;
      travel(reducedMotion ? pixels : pixels * WHEEL_RATE);
    };

    let touchY: number | null = null;
    let touchStartTarget: EventTarget | null = null;
    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1 || modalOpen()) {
        touchY = null;
        return;
      }
      touchY = event.touches[0]?.clientY ?? null;
      touchStartTarget = event.target;
    };
    const onTouchMove = (event: TouchEvent) => {
      const y = event.touches[0]?.clientY;
      if (touchY === null || y === undefined || event.touches.length !== 1) return;
      const delta = touchY - y; // finger up = forward
      if (insideScroller(touchStartTarget, delta)) {
        touchY = y;
        return;
      }
      touchY = y;
      travel(reducedMotion ? delta * 2 : delta * TOUCH_RATE);
    };
    const onTouchEnd = () => {
      touchY = null;
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (typing(event.target) || modalOpen()) return;
      const key = event.key;
      let handled = true;
      if (key === 'ArrowDown' || key === 'ArrowRight' || key === 'PageDown') {
        journeyActions.step(1, reducedMotion);
      } else if (key === 'ArrowUp' || key === 'ArrowLeft' || key === 'PageUp') {
        journeyActions.step(-1, reducedMotion);
      } else if (key === ' ' && !activatable(event.target)) {
        journeyActions.step(event.shiftKey ? -1 : 1, reducedMotion);
      } else if (key === 'Home') {
        journeyActions.goTo(0, reducedMotion);
      } else if (key === 'End') {
        journeyActions.goTo(LAST, reducedMotion);
      } else if (/^[1-6]$/.test(key)) {
        journeyActions.goTo(Number(key) - 1, reducedMotion);
      } else {
        handled = false;
      }
      if (handled) event.preventDefault();
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(settleTimer);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKey);
    };
  }, [reducedMotion]);
}

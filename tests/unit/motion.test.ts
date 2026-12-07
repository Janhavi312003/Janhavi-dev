import { describe, expect, it } from 'vitest';
import { createMotionPreference } from '../../src/state/motion.ts';

function fakeMediaQuery(initial: boolean) {
  let listener: ((event: { matches: boolean }) => void) | null = null;
  return {
    query: {
      matches: initial,
      addEventListener: (_type: 'change', next: (event: { matches: boolean }) => void) => {
        listener = next;
      },
      removeEventListener: () => {
        listener = null;
      },
    },
    change(matches: boolean) {
      listener?.({ matches });
    },
  };
}

describe('motion preference', () => {
  it('reads the current prefers-reduced-motion value', () => {
    const media = fakeMediaQuery(true);
    const preference = createMotionPreference(media.query);
    expect(preference.getState().reducedMotion).toBe(true);
  });

  it('follows live changes without a reload', () => {
    const media = fakeMediaQuery(false);
    const preference = createMotionPreference(media.query);
    media.change(true);
    expect(preference.getState().reducedMotion).toBe(true);
    media.change(false);
    expect(preference.getState().reducedMotion).toBe(false);
  });
});

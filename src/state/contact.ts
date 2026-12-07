import { createStore } from 'zustand/vanilla';
import type { ContactOption } from '../content/types.ts';

/**
 * Which contact option the visitor is pointing at or focused on, so the
 * matching floating option in the Contact scene can brighten. Read by the
 * scene once per frame.
 */
export const contactState = createStore<{ readonly highlighted: ContactOption['id'] | null }>(
  () => ({ highlighted: null }),
);

export const contactActions = {
  highlight(id: ContactOption['id'] | null): void {
    if (contactState.getState().highlighted !== id) contactState.setState({ highlighted: id });
  },
};

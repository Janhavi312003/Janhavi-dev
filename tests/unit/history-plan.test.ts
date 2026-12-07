import { describe, expect, it } from 'vitest';
import {
  planCloseCard,
  planCloseDestination,
  planHome,
  planNavigate,
  planOpenCard,
  type EntryState,
} from '../../src/app/navigation/history-plan.ts';

const rootEntry: EntryState = { app: 1, root: 0, from: null };

describe('planNavigate', () => {
  it('pushes a new entry that remembers where it came from', () => {
    expect(planNavigate('/', '/skills', rootEntry)).toEqual({
      type: 'push',
      path: '/skills',
      state: { app: 1, root: 0, from: '/' },
    });
  });

  it('does nothing when already at the target', () => {
    expect(planNavigate('/skills', '/skills', { ...rootEntry, from: '/' })).toEqual({
      type: 'none',
    });
  });
});

describe('planHome', () => {
  it('steps back to the app root entry instead of pushing a new one', () => {
    expect(planHome(3, 0)).toEqual({ type: 'go', delta: -3 });
  });

  it('does nothing on the root entry', () => {
    expect(planHome(0, 0)).toEqual({ type: 'none' });
  });

  it('never steps past the root (unrelated history is not consumed)', () => {
    expect(planHome(2, 2)).toEqual({ type: 'none' });
    expect(planHome(5, 2)).toEqual({ type: 'go', delta: -3 });
  });
});

describe('planOpenCard', () => {
  it('pushes a card entry on the same path', () => {
    expect(planOpenCard('/skills', { ...rootEntry, from: '/' }, 'react')).toEqual({
      type: 'push',
      path: '/skills',
      state: { app: 1, root: 0, from: '/skills', card: 'react' },
    });
  });

  it('replaces the entry when switching to another card at the same level', () => {
    expect(
      planOpenCard('/skills', { app: 1, root: 0, from: '/skills', card: 'react' }, 'nextjs'),
    ).toEqual({
      type: 'replace',
      path: '/skills',
      state: { app: 1, root: 0, from: '/skills', card: 'nextjs' },
    });
  });
});

describe('planCloseCard', () => {
  it('steps back when the card entry was pushed from this path', () => {
    expect(
      planCloseCard('/skills', { app: 1, root: 0, from: '/skills', card: 'react' }, 2),
    ).toEqual({ type: 'go', delta: -1 });
  });

  it('does nothing when no card is open', () => {
    expect(planCloseCard('/skills', { ...rootEntry, from: '/' }, 1)).toEqual({ type: 'none' });
  });
});

describe('planCloseDestination', () => {
  it('steps back when the previous entry is the parent', () => {
    expect(planCloseDestination('/skills', '/', { app: 1, root: 0, from: '/' }, 1)).toEqual({
      type: 'go',
      delta: -1,
    });
  });

  it('replaces with the parent when the previous entry is somewhere else', () => {
    expect(
      planCloseDestination(
        '/projects/agrichain',
        '/projects',
        { app: 1, root: 0, from: '/skills' },
        2,
      ),
    ).toEqual({
      type: 'replace',
      path: '/projects',
      state: { app: 1, root: 0, from: '/skills' },
    });
  });

  it('never steps back past the root entry', () => {
    expect(planCloseDestination('/skills', '/', { app: 1, root: 3, from: '/' }, 3)).toEqual({
      type: 'replace',
      path: '/',
      state: { app: 1, root: 3, from: '/' },
    });
  });
});

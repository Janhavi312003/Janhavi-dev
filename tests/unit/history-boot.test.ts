import { describe, expect, it } from 'vitest';
import { prepareHistory, type HistoryLike } from '../../src/app/navigation/history-boot.ts';

interface Entry {
  state: unknown;
  url: string;
}

function fakeHistory(url: string, state: unknown = null) {
  const entries: Entry[] = [{ state, url }];
  let index = 0;
  const history: HistoryLike = {
    get state() {
      return entries[index]?.state ?? null;
    },
    scrollRestoration: 'auto',
    replaceState(next, _unused, nextUrl) {
      entries[index] = { state: next, url: nextUrl ?? entries[index]?.url ?? url };
    },
    pushState(next, _unused, nextUrl) {
      entries.splice(index + 1);
      entries.push({ state: next, url: nextUrl ?? url });
      index += 1;
    },
  };
  return { history, entries, current: () => entries[index] };
}

const resolve = (pathname: string) =>
  pathname === '/nowhere' ? '/' : pathname === '/projects/old' ? '/projects' : pathname;

describe('prepareHistory', () => {
  it('stamps the root entry when arriving at Home', () => {
    const { history, entries } = fakeHistory('/');
    const result = prepareHistory(history, { pathname: '/', search: '', hash: '' }, resolve);
    expect(result).toEqual({ root: 0 });
    expect(entries).toHaveLength(1);
    expect(entries[0]?.state).toMatchObject({ idx: 0, usr: { app: 1, root: 0, from: null } });
  });

  it('inserts a root entry beneath a deep link so Back returns to Home', () => {
    const { history, entries, current } = fakeHistory('/projects/stealthpay');
    prepareHistory(history, { pathname: '/projects/stealthpay', search: '', hash: '' }, resolve);
    expect(entries.map((entry) => entry.url)).toEqual(['/', '/projects/stealthpay']);
    expect(entries[0]?.state).toMatchObject({ idx: 0, usr: { app: 1, root: 0, from: null } });
    expect(current()?.state).toMatchObject({ idx: 1, usr: { app: 1, root: 0, from: '/' } });
  });

  it('canonicalises an invalid deep link before inserting the root entry', () => {
    const { history, entries } = fakeHistory('/projects/old');
    prepareHistory(history, { pathname: '/projects/old', search: '', hash: '' }, resolve);
    expect(entries.map((entry) => entry.url)).toEqual(['/', '/projects']);
  });

  it('treats an invalid path that resolves to Home as a Home arrival', () => {
    const { history, entries } = fakeHistory('/nowhere');
    prepareHistory(history, { pathname: '/nowhere', search: '', hash: '' }, resolve);
    expect(entries.map((entry) => entry.url)).toEqual(['/']);
  });

  it('keeps existing app entries on reload', () => {
    const state = { usr: { app: 1, root: 0, from: '/' }, key: 'abc', idx: 2 };
    const { history, entries } = fakeHistory('/skills', state);
    expect(prepareHistory(history, { pathname: '/skills', search: '', hash: '' }, resolve)).toEqual(
      {
        root: 0,
      },
    );
    expect(entries).toHaveLength(1);
    expect(entries[0]?.state).toBe(state);
  });

  it('switches to app-managed scroll restoration', () => {
    const { history } = fakeHistory('/');
    prepareHistory(history, { pathname: '/', search: '', hash: '' }, resolve);
    expect(history.scrollRestoration).toBe('manual');
  });
});

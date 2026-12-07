import { describe, expect, it } from 'vitest';
import { parentOf, pathFor, resolvePath } from '../../src/app/navigation/routes.ts';

const slugs = ['stealthpay', 'agrichain'];

describe('resolvePath', () => {
  it('resolves Home', () => {
    expect(resolvePath('/', slugs)).toEqual({
      route: { kind: 'home' },
      path: '/',
      redirected: false,
    });
  });

  it('resolves each spatial destination', () => {
    for (const id of ['skills', 'experience', 'projects', 'certifications', 'contact'] as const) {
      expect(resolvePath(`/${id}`, slugs)).toEqual({
        route: { kind: 'destination', id },
        path: `/${id}`,
        redirected: false,
      });
    }
  });

  it('resolves a published project', () => {
    expect(resolvePath('/projects/agrichain', slugs)).toEqual({
      route: { kind: 'project', slug: 'agrichain' },
      path: '/projects/agrichain',
      redirected: false,
    });
  });

  it('redirects an unknown or unpublished project to Projects', () => {
    expect(resolvePath('/projects/chainpay', slugs)).toEqual({
      route: { kind: 'destination', id: 'projects' },
      path: '/projects',
      redirected: true,
    });
  });

  it('redirects unknown paths to Home', () => {
    expect(resolvePath('/nowhere', slugs)).toMatchObject({ path: '/', redirected: true });
    expect(resolvePath('/skills/react', slugs)).toMatchObject({
      path: '/skills',
      redirected: true,
    });
  });

  it('ignores a trailing slash', () => {
    expect(resolvePath('/skills/', slugs)).toMatchObject({ path: '/skills', redirected: true });
  });
});

describe('pathFor and parentOf', () => {
  it('round-trips paths', () => {
    expect(pathFor({ kind: 'home' })).toBe('/');
    expect(pathFor({ kind: 'destination', id: 'contact' })).toBe('/contact');
    expect(pathFor({ kind: 'project', slug: 'ragora' })).toBe('/projects/ragora');
  });

  it('gives each level its parent', () => {
    expect(parentOf({ kind: 'project', slug: 'ragora' })).toEqual({
      kind: 'destination',
      id: 'projects',
    });
    expect(parentOf({ kind: 'destination', id: 'skills' })).toEqual({ kind: 'home' });
    expect(parentOf({ kind: 'home' })).toEqual({ kind: 'home' });
  });
});

import { describe, expect, it } from 'vitest';
import type { AppRoute } from '../../src/app/navigation/routes.ts';
import { navigationViewHidden, type CameraPhase } from '../../src/state/navigation.ts';

const HOME: AppRoute = { kind: 'home' };
const CONTACT: AppRoute = { kind: 'destination', id: 'contact' };
const PHASES: readonly CameraPhase[] = ['home', 'travelling', 'destination'];

describe('navigation view visibility (Phase 6 return timing)', () => {
  it('stays hidden while away, whatever the camera or scene', () => {
    for (const camera of PHASES) {
      expect(navigationViewHidden(CONTACT, camera, true)).toBe(true);
      expect(navigationViewHidden(CONTACT, camera, false)).toBe(true);
    }
  });

  it('stays hidden on the way home until the camera has arrived', () => {
    expect(navigationViewHidden(HOME, 'destination', true)).toBe(true);
    expect(navigationViewHidden(HOME, 'travelling', true)).toBe(true);
    expect(navigationViewHidden(HOME, 'home', true)).toBe(false);
  });

  it('without a running scene, the route alone decides (no WebGL, fallback, recovery)', () => {
    for (const camera of PHASES) {
      expect(navigationViewHidden(HOME, camera, false)).toBe(false);
    }
  });
});

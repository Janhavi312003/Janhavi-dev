import { PROFILE_MAX_DPR } from '../config/rendering.ts';
import type { Capability } from './capability.ts';

/** Rendering profiles are defined by rendering capability, not device category (ARCHITECTURE §8). */
export type RenderingProfile = 'high' | 'medium' | 'low';

export const PROFILE_ORDER: readonly RenderingProfile[] = ['low', 'medium', 'high'];

/**
 * Starting profile from WebGL capability signals only. Software rendering and
 * WebGL1-only contexts start low; everything else starts at medium, and
 * measured performance decides whether to step up. Device type, user agent,
 * viewport width and GPU name are never used on their own.
 */
export function initialProfile(capability: Capability): RenderingProfile | null {
  if (!capability.available) return null;
  if (capability.software || !capability.webgl2) return 'low';
  return 'medium';
}

export function stepProfile(profile: RenderingProfile, direction: 1 | -1): RenderingProfile {
  const index = PROFILE_ORDER.indexOf(profile) + direction;
  const clamped = Math.min(PROFILE_ORDER.length - 1, Math.max(0, index));
  return PROFILE_ORDER[clamped] ?? profile;
}

export interface ProfileSettings {
  readonly maxDpr: number;
}

export function profileSettings(profile: RenderingProfile): ProfileSettings {
  return { maxDpr: PROFILE_MAX_DPR[profile] };
}

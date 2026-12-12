import wideUrl from '../assets/posters/poster-wide.jpg';
import tallUrl from '../assets/posters/poster-tall.jpg';
import { renderState } from '../state/render.ts';
import { CAMERA_FOV } from '../world/camera/homeFraming.ts';
import { LOOK_BELOW, NARROW_ASPECT, portraitBack, SIDE_SHIFT } from './journey.ts';

/**
 * The poster (owner, 2026-12-08: "yes" to a still while the 3D loads; D-049).
 * On a first visit to Home, a still of the Home scene, captured from the
 * site itself, shows behind the canvas at once; the live scene then fades in
 * over it (the canvas's own fade, global.css). The still is placed where the
 * camera frames the scene, so the sphere does not jump: by height, as the
 * camera's vertical field of view is fixed, with the subject where the
 * camera puts it. It always covers the screen; where covering needs a larger
 * still than the camera's view, the sphere is a little larger until the
 * live scene arrives.
 */

export type PosterKind = 'wide' | 'tall';

interface Point {
  readonly x: number;
  readonly y: number;
}

/** Where the Home camera puts the subject (fractions of the screen). */
export function subjectAt(aspect: number): Point {
  if (aspect >= NARROW_ASPECT) return { x: 0.5 - SIDE_SHIFT, y: 0.5 };
  const halfFov = (CAMERA_FOV * Math.PI) / 360;
  return { x: 0.5, y: 0.5 - (0.5 * LOOK_BELOW) / Math.tan(halfFov) };
}

/** The two stills and the screen shapes they were captured at. */
export const POSTERS: Record<PosterKind, { url: string; aspect: number; subject: Point }> = {
  wide: { url: wideUrl, aspect: 1920 / 960, subject: subjectAt(1920 / 960) },
  tall: { url: tallUrl, aspect: 390 / 700, subject: subjectAt(390 / 700) },
};

export interface PosterPlacement {
  readonly kind: PosterKind;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Size and position of the still on a screen of the given size (CSS px). */
export function posterPlacement(width: number, height: number): PosterPlacement {
  const aspect = width / height;
  const kind: PosterKind = aspect >= NARROW_ASPECT ? 'wide' : 'tall';
  const shot = POSTERS[kind];
  // Wide: the camera keeps its distance. Portrait: it stands back further on
  // narrower screens, so the scene is smaller.
  const scale = kind === 'wide' ? 1 : portraitBack(shot.aspect) / portraitBack(aspect);
  const h = Math.max(height * scale, height, width / shot.aspect);
  const w = h * shot.aspect;
  const live = subjectAt(aspect);
  return {
    kind,
    width: w,
    height: h,
    left: live.x * width - shot.subject.x * w,
    top: live.y * height - shot.subject.y * h,
  };
}

/** How long after the scene is ready the still is taken away (its fade is 700 ms). */
const REMOVE_AFTER_MS = 1200;

/**
 * Shows the still for this visit when it starts at Home. Called before the
 * first render, only when the 3D scene will run.
 */
export function showPoster(): void {
  if (window.location.pathname !== '/') return;
  const root = document.documentElement;
  const place = () => {
    const p = posterPlacement(window.innerWidth, window.innerHeight);
    root.dataset['poster'] = p.kind;
    root.style.setProperty('--poster-size', `${p.width.toFixed(1)}px ${p.height.toFixed(1)}px`);
    root.style.setProperty('--poster-position', `${p.left.toFixed(1)}px ${p.top.toFixed(1)}px`);
  };
  place();

  // Fetch the still now, ahead of the stylesheet asking for it.
  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = 'image';
  link.href = POSTERS[root.dataset['poster'] === 'tall' ? 'tall' : 'wide'].url;
  document.head.appendChild(link);

  window.addEventListener('resize', place);
  const remove = () => {
    window.removeEventListener('resize', place);
    delete root.dataset['poster'];
    root.style.removeProperty('--poster-size');
    root.style.removeProperty('--poster-position');
    link.remove();
  };
  const settle = (): boolean => {
    const { sceneReady, status } = renderState.getState();
    if (sceneReady) {
      window.setTimeout(remove, REMOVE_AFTER_MS);
      return true;
    }
    // No live scene is coming: the plain water is the right backdrop.
    if (status === 'fallback' || status === 'unavailable') {
      remove();
      return true;
    }
    return false;
  };
  if (settle()) return;
  const unsubscribe = renderState.subscribe(() => {
    if (settle()) unsubscribe();
  });
}

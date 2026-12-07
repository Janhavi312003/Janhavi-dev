/**
 * Performance marks for the measurement harness (ARCHITECTURE §8:
 * measure before setting budgets). Standard User Timing API; no UI.
 */
export type MetricMark =
  | 'ui-first-render'
  | 'scene-chunk-loaded'
  | 'scene-first-frame'
  /** The Home environment's shaders are compiled. */
  | 'scene-compiled'
  /** The scene is on screen (the canvas fades in). */
  | 'scene-ready';

export function markOnce(name: MetricMark): void {
  if (typeof performance === 'undefined' || typeof performance.mark !== 'function') return;
  const full = `portfolio:${name}`;
  if (performance.getEntriesByName(full, 'mark').length > 0) return;
  performance.mark(full);
}

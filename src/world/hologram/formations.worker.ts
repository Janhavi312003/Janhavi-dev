/// <reference lib="webworker" />
import { buildFormations, FORMATION_ORDER } from './formations.ts';

/**
 * Generates the hologram formations off the main thread so the HTML
 * interface stays responsive while the scene prepares (ARCHITECTURE §8).
 */
self.onmessage = (event: MessageEvent<{ count: number; seed: number }>) => {
  const { count, seed } = event.data;
  const formations = buildFormations(count, seed);
  const buffers = [
    ...FORMATION_ORDER.map((name) => formations[name].buffer),
    formations.scatter.buffer,
    formations.seeds.buffer,
    formations.nodes.buffer,
    formations.filaments.buffer,
  ];
  (self as unknown as Worker).postMessage(formations, buffers);
};

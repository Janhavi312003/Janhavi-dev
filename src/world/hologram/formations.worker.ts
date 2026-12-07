/// <reference lib="webworker" />
import { buildFormations } from './formations.ts';

/**
 * Generates the hologram formations off the main thread so the HTML
 * interface stays responsive while the scene prepares (ARCHITECTURE §8).
 */
self.onmessage = (event: MessageEvent<{ count: number; seed: number }>) => {
  const { count, seed } = event.data;
  const formations = buildFormations(count, seed);
  const buffers = [
    formations.web.buffer,
    formations.chain.buffer,
    formations.atom.buffer,
    formations.code.buffer,
    formations.armillary.buffer,
    formations.knot.buffer,
    formations.scatter.buffer,
    formations.seeds.buffer,
    formations.nodes.buffer,
    formations.filaments.buffer,
  ];
  (self as unknown as Worker).postMessage(formations, buffers);
};

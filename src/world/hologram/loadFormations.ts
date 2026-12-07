import { buildFormations, type Formations } from './formations.ts';

/**
 * Builds the formations in a Web Worker. If workers are unavailable, it
 * falls back to the main thread during idle time.
 */
export function loadFormations(count: number, seed: number): Promise<Formations> {
  if (typeof Worker === 'undefined') return buildWhenIdle(count, seed);
  return new Promise((resolve) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL('./formations.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      void buildWhenIdle(count, seed).then(resolve);
      return;
    }
    worker.onmessage = (event: MessageEvent<Formations>) => {
      resolve(event.data);
      worker.terminate();
    };
    worker.onerror = () => {
      worker.terminate();
      void buildWhenIdle(count, seed).then(resolve);
    };
    worker.postMessage({ count, seed });
  });
}

function buildWhenIdle(count: number, seed: number): Promise<Formations> {
  return new Promise((resolve) => {
    const run = () => {
      resolve(buildFormations(count, seed));
    };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 500 });
    else setTimeout(run, 0);
  });
}

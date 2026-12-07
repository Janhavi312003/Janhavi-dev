import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';
import { rockGeometry } from './rocks.ts';

/** [seed, icosphere detail, displacement]. */
export type RockShapeSpec = readonly [number, number, number];

export interface RockShapeData {
  readonly position: Float32Array;
  readonly normal: Float32Array;
  readonly index: Uint32Array | Uint16Array | null;
}

function toGeometry(data: RockShapeData): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(data.position, 3));
  geometry.setAttribute('normal', new BufferAttribute(data.normal, 3));
  if (data.index) geometry.setIndex(new BufferAttribute(data.index, 1));
  // Displaced unit icospheres stay within radius 1 + displacement (< 2).
  geometry.boundingSphere = new Sphere(new Vector3(), 2);
  return geometry;
}

function buildHere(specs: readonly RockShapeSpec[]): BufferGeometry[] {
  return specs.map(([seed, detail, amplitude]) => rockGeometry(seed, detail, amplitude));
}

/**
 * Builds the rock library in a Web Worker so loading never blocks the HTML
 * interface. Without workers, it builds on the main thread during idle time.
 */
export function loadRocks(specs: readonly RockShapeSpec[]): Promise<BufferGeometry[]> {
  const idle = () =>
    new Promise<BufferGeometry[]>((resolve) => {
      const run = () => {
        resolve(buildHere(specs));
      };
      if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 500 });
      else setTimeout(run, 0);
    });
  if (typeof Worker === 'undefined') return idle();
  return new Promise((resolve) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL('./rocks.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      void idle().then(resolve);
      return;
    }
    worker.onmessage = (event: MessageEvent<RockShapeData[]>) => {
      resolve(event.data.map(toGeometry));
      worker.terminate();
    };
    worker.onerror = () => {
      worker.terminate();
      void idle().then(resolve);
    };
    worker.postMessage(specs);
  });
}

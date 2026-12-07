/// <reference lib="webworker" />
import { rockGeometry } from './rocks.ts';
import type { RockShapeData, RockShapeSpec } from './loadRocks.ts';

/** Builds the rock library off the main thread (ARCHITECTURE §8). */
self.onmessage = (event: MessageEvent<readonly RockShapeSpec[]>) => {
  const shapes: RockShapeData[] = event.data.map(([seed, detail, amplitude]) => {
    const geometry = rockGeometry(seed, detail, amplitude);
    const index = geometry.getIndex();
    const data: RockShapeData = {
      position: geometry.getAttribute('position').array as Float32Array,
      normal: geometry.getAttribute('normal').array as Float32Array,
      index: index ? (index.array as Uint32Array | Uint16Array) : null,
    };
    return data;
  });
  const buffers: ArrayBuffer[] = [];
  for (const shape of shapes) {
    buffers.push(shape.position.buffer as ArrayBuffer, shape.normal.buffer as ArrayBuffer);
    if (shape.index) buffers.push(shape.index.buffer as ArrayBuffer);
  }
  (self as unknown as Worker).postMessage(shapes, buffers);
};

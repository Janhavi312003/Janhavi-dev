import { BufferAttribute, BufferGeometry, IcosahedronGeometry } from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Procedural rock geometry: an icosphere displaced by seeded fractal noise,
 * then stretched. No downloaded assets; a handful of seeds gives enough
 * variety that no boulder pattern repeats (DESIGN_SYSTEM §2).
 */

function hash(seed: number, x: number, y: number, z: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ seed;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295; // 0..1
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Trilinear value noise in [0, 1]. */
function valueNoise(seed: number, x: number, y: number, z: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const u = smooth(x - xi);
  const v = smooth(y - yi);
  const w = smooth(z - zi);
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => hash(seed, xi + dx, yi + dy, zi + dz);
  return lerp(
    lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v),
    w,
  );
}

/** Fractal noise in [-1, 1]: broad lumps plus ridged detail for craggy silhouettes. */
function rockNoise(seed: number, x: number, y: number, z: number): number {
  let sum = 0;
  let weight = 0;
  let amplitude = 1;
  let frequency = 1.1;
  for (let octave = 0; octave < 4; octave += 1) {
    const n = valueNoise(seed + octave * 101, x * frequency, y * frequency, z * frequency);
    // Ridged on higher octaves: sharp creases instead of soft blobs.
    const shaped = octave === 0 ? n * 2 - 1 : 1 - Math.abs(n * 2 - 1) * 2;
    sum += shaped * amplitude;
    weight += amplitude;
    amplitude *= 0.5;
    frequency *= 2.1;
  }
  return Math.max(-1, Math.min(1, sum / weight));
}

/**
 * Vertex positions of a displaced, stretched icosphere. Each axis stays
 * within stretch × (1 + amplitude).
 */
export function rockPositions(
  seed: number,
  detail: number,
  stretch: readonly [number, number, number],
  amplitude: number,
): Float32Array {
  const base = new IcosahedronGeometry(1, detail);
  const source = base.getAttribute('position');
  const out = new Float32Array(source.count * 3);
  for (let i = 0; i < source.count; i += 1) {
    const x = source.getX(i);
    const y = source.getY(i);
    const z = source.getZ(i);
    const scale = 1 + rockNoise(seed, x + seed * 0.37, y, z) * amplitude;
    out[i * 3] = x * scale * stretch[0];
    out[i * 3 + 1] = y * scale * stretch[1];
    out[i * 3 + 2] = z * scale * stretch[2];
  }
  base.dispose();
  return out;
}

/** Indexed rock geometry with smooth normals. */
export function rockGeometry(
  seed: number,
  detail: number,
  amplitude: number,
  stretch: readonly [number, number, number] = [1, 1, 1],
): BufferGeometry {
  const raw = new BufferGeometry();
  raw.setAttribute(
    'position',
    new BufferAttribute(rockPositions(seed, detail, stretch, amplitude), 3),
  );
  const geometry = mergeVertices(raw, 1e-4);
  raw.dispose();
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

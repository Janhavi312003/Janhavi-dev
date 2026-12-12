import { DataTexture, LinearFilter, RedFormat, RepeatWrapping, UnsignedByteType } from 'three';

/**
 * Faster rock shaders (owner, 2026-12-08: "yes" to simpler rock shading for a
 * faster first visit; D-049). The rocks' noise used to be computed with four
 * hashes per call, and the stone shader makes thirteen calls; the graphics
 * driver expands every one, so the stone shader alone took 1.2–1.4 s to
 * compile (measured, D3D11). Here the same kind of noise, value noise with a
 * smooth (Hermite) blend between random lattice values, reads its lattice
 * from a small texture made at startup (no image file): the texture's
 * bilinear filter does the blend, so each call is one texture read.
 *
 * The lattice repeats every 256 units of noise space, far larger than any
 * rock. The patterns on the rocks change; their character does not.
 */

const SIZE = 256;

let texture: DataTexture | null = null;

/** The shared lattice texture (created once, kept for the page's life). */
export function rockNoiseTexture(): DataTexture {
  if (texture) return texture;
  const data = new Uint8Array(SIZE * SIZE);
  // Mulberry32: deterministic, so the rocks look the same on every visit.
  let seed = 0x5eed1234;
  for (let i = 0; i < data.length; i += 1) {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    data[i] = ((t ^ (t >>> 14)) >>> 0) % 256;
  }
  texture = new DataTexture(data, SIZE, SIZE, RedFormat, UnsignedByteType);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

/** Uniform for a rock material: `uRockNoise: rockNoiseUniform()`. */
export function rockNoiseUniform(): { value: DataTexture } {
  return { value: rockNoiseTexture() };
}

/**
 * GLSL for rock materials: rnoise (value noise, 0..1), rfbm (four octaves,
 * written out), rcaustics. Same shapes and scales as noise2, fbm2 and
 * caustics in glsl.ts, which the other materials keep using.
 */
export const rockNoiseGlsl = /* glsl */ `
  uniform sampler2D uRockNoise;

  float rnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return texture2D(uRockNoise, (i + u + 0.5) * ${(1 / SIZE).toFixed(8)}).r;
  }

  float rfbm(vec2 p) {
    const mat2 turn = mat2(1.6, 1.2, -1.2, 1.6);
    float sum = 0.5 * rnoise(p);
    p = turn * p;
    sum += 0.25 * rnoise(p);
    p = turn * p;
    sum += 0.125 * rnoise(p);
    p = turn * p;
    sum += 0.0625 * rnoise(p);
    return sum;
  }

  float rcaustics(vec2 p, float t) {
    vec2 q = p * 1.35;
    float a = rnoise(q + vec2(t * 0.11, t * 0.07));
    float b = rnoise(q * 1.7 - vec2(t * 0.09, -t * 0.05) + a);
    float c = 1.0 - abs(a + b - 1.0) * 2.0;
    return pow(clamp(c, 0.0, 1.0), 6.0);
  }
`;

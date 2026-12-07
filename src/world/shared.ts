import { Color, Matrix4, Vector2, type Texture } from 'three';

/**
 * Uniform objects shared by reference across materials, so one per-frame
 * write reaches every shader. There is one canvas per visit (ARCHITECTURE §1).
 */
export const SHARED = {
  /** Seconds of ambient animation; frozen under reduced motion. */
  uTime: { value: 0 },
  /** Caustics strength on rock (profile setting; 0 skips the work). */
  uCaustics: { value: 0 },
  /** Drawing-buffer height / (2 tan(fov / 2)): world-size points to pixels. */
  uPointScale: { value: 1 },
  /** Point-size scale for the pass being drawn (render targets are smaller than the screen). */
  uPassScale: { value: 1 },
  /** Drawing-buffer size in pixels. */
  uResolution: { value: new Vector2(1, 1) },
  uReflection: { value: null as Texture | null },
  uReflectionMatrix: { value: new Matrix4() },
  /** 0: approximate the reflection; 1: use the rendered reflection. */
  uReflectionStrength: { value: 0 },
  uRefraction: { value: null as Texture | null },
  uRefractionStrength: { value: 0 },
  /** Low profile: the environment rendered once. */
  uCached: { value: null as Texture | null },
};

/** Bumped when environment content changes, so cached renders refresh. */
export const SHARED_VERSION = { environment: 0 };

/**
 * Render layers. The main camera sees all of them; the reflection pass skips
 * the water itself, and the refraction pass skips the sphere and hologram
 * (it captures what is behind them).
 */
export const LAYER = {
  environment: 0,
  water: 1,
  centrepiece: 2,
  lens: 3,
  /** Low profile: the cached environment image. */
  cached: 4,
} as const;

export const layerMask = (...layers: number[]): number =>
  layers.reduce((mask, layer) => mask | (1 << layer), 0);

/** A colour from the palette as a linear-space GLSL literal (hex values are sRGB). */
export function glslColor(hex: string, scale = 1): string {
  const c = new Color(hex);
  const f = (v: number) => (v * scale).toFixed(5);
  return `vec3(${f(c.r)}, ${f(c.g)}, ${f(c.b)})`;
}

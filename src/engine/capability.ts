/**
 * WebGL capability probe (ARCHITECTURE §8). Uses a throwaway canvas and does
 * not import three.js, so it stays in the main bundle without pulling in the
 * 3D chunk.
 */

export interface WebGLProbe {
  readonly webgl2: boolean;
  readonly webgl1: boolean;
  /** Unmasked renderer string when the browser exposes it; null otherwise. */
  readonly renderer: string | null;
  readonly maxTextureSize: number | null;
}

export interface Capability {
  readonly available: boolean;
  readonly webgl2: boolean;
  /** Software rendering detected. It starts at the low profile; it is not treated as unavailable. */
  readonly software: boolean;
  readonly maxTextureSize: number | null;
}

const SOFTWARE_RENDERERS = /swiftshader|llvmpipe|softpipe|software rasterizer|basic render driver/i;

export function classifyCapability(probe: WebGLProbe): Capability {
  const available = probe.webgl2 || probe.webgl1;
  return {
    available,
    webgl2: probe.webgl2,
    software: available && probe.renderer !== null && SOFTWARE_RENDERERS.test(probe.renderer),
    maxTextureSize: probe.maxTextureSize,
  };
}

function readContext(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
): Omit<WebGLProbe, 'webgl2' | 'webgl1'> {
  const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = debugInfo
    ? (gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) as unknown)
    : null;
  const maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) as unknown;
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return {
    renderer: typeof renderer === 'string' ? renderer : null,
    maxTextureSize: typeof maxTextureSize === 'number' ? maxTextureSize : null,
  };
}

/**
 * Capability from the API's presence alone, without creating a context.
 * Creating a throwaway context cost over a second of main-thread time on
 * integrated GPUs, before the first paint (measured, D-042). The renderer
 * name is read later from the scene's own context (rendererOf).
 */
interface WebGLGlobals {
  readonly WebGL2RenderingContext?: unknown;
  readonly WebGLRenderingContext?: unknown;
}

export function quickProbe(win: WebGLGlobals = globalThis): WebGLProbe {
  return {
    webgl2: typeof win.WebGL2RenderingContext === 'function',
    webgl1: typeof win.WebGLRenderingContext === 'function',
    renderer: null,
    maxTextureSize: null,
  };
}

/** The unmasked renderer name of a live context, or null when masked. */
export function rendererOf(gl: WebGLRenderingContext | WebGL2RenderingContext): string | null {
  const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = debugInfo
    ? (gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) as unknown)
    : null;
  return typeof renderer === 'string' ? renderer : null;
}

/** Creates a short-lived context to read capability signals, then releases it. */
export function probeWebGL(doc: Document = document): WebGLProbe {
  try {
    const canvas = doc.createElement('canvas');
    const gl2 = canvas.getContext('webgl2');
    if (gl2) return { webgl2: true, webgl1: true, ...readContext(gl2) };
    const gl1 = canvas.getContext('webgl');
    if (gl1) return { webgl2: false, webgl1: true, ...readContext(gl1) };
  } catch {
    // Treated as unavailable below.
  }
  return { webgl2: false, webgl1: false, renderer: null, maxTextureSize: null };
}

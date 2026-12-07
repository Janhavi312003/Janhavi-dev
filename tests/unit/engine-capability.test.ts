import { describe, expect, it } from 'vitest';
import { classifyCapability, type WebGLProbe } from '../../src/engine/capability.ts';
import { initialProfile, profileSettings, stepProfile } from '../../src/engine/profiles.ts';

const hardwareWebGL2: WebGLProbe = {
  webgl2: true,
  webgl1: true,
  renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)',
  maxTextureSize: 16384,
};

describe('classifyCapability', () => {
  it('reports WebGL as unavailable when no context can be created', () => {
    expect(
      classifyCapability({ webgl2: false, webgl1: false, renderer: null, maxTextureSize: null }),
    ).toMatchObject({ available: false });
  });

  it('recognises hardware WebGL2', () => {
    expect(classifyCapability(hardwareWebGL2)).toEqual({
      available: true,
      webgl2: true,
      software: false,
      maxTextureSize: 16384,
    });
  });

  it.each([
    'Google SwiftShader',
    'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
    'llvmpipe (LLVM 15.0.7, 256 bits)',
    'Microsoft Basic Render Driver',
  ])('recognises software rendering: %s', (renderer) => {
    expect(classifyCapability({ ...hardwareWebGL2, renderer }).software).toBe(true);
  });

  it('does not treat an unknown (masked) renderer as software', () => {
    expect(classifyCapability({ ...hardwareWebGL2, renderer: null }).software).toBe(false);
  });
});

describe('initialProfile', () => {
  it('returns null when WebGL is unavailable (the HTML fallback is used)', () => {
    expect(
      initialProfile(
        classifyCapability({ webgl2: false, webgl1: false, renderer: null, maxTextureSize: null }),
      ),
    ).toBeNull();
  });

  it('starts software-rendered WebGL at the low profile instead of treating it as unavailable', () => {
    expect(
      initialProfile(classifyCapability({ ...hardwareWebGL2, renderer: 'Google SwiftShader' })),
    ).toBe('low');
  });

  it('starts WebGL1-only devices at the low profile', () => {
    expect(initialProfile(classifyCapability({ ...hardwareWebGL2, webgl2: false }))).toBe('low');
  });

  it('starts hardware WebGL2 at medium and leaves upgrades to measured performance', () => {
    expect(initialProfile(classifyCapability(hardwareWebGL2))).toBe('medium');
  });

  it('never uses the device category: a renderer name alone does not pick high', () => {
    expect(
      initialProfile(classifyCapability({ ...hardwareWebGL2, renderer: 'Apple M3 Max GPU' })),
    ).toBe('medium');
  });
});

describe('stepProfile and profileSettings', () => {
  it('steps one profile at a time and clamps at the ends', () => {
    expect(stepProfile('medium', -1)).toBe('low');
    expect(stepProfile('low', -1)).toBe('low');
    expect(stepProfile('medium', 1)).toBe('high');
    expect(stepProfile('high', 1)).toBe('high');
  });

  it('scales rendering resolution down with the profile', () => {
    const high = profileSettings('high').maxDpr;
    const medium = profileSettings('medium').maxDpr;
    const low = profileSettings('low').maxDpr;
    expect(high).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThan(low);
    expect(low).toBeGreaterThanOrEqual(1);
  });
});

describe('quickProbe and rendererOf', () => {
  it('reads availability from the API alone, without a context', async () => {
    const { quickProbe } = await import('../../src/engine/capability.ts');
    const ctor = function () {};
    expect(quickProbe({})).toMatchObject({ webgl2: false, webgl1: false, renderer: null });
    expect(
      quickProbe({
        WebGL2RenderingContext: ctor,
        WebGLRenderingContext: ctor,
      }),
    ).toMatchObject({ webgl2: true, webgl1: true });
  });

  it('reads the unmasked renderer from a live context, or null when masked', async () => {
    const { rendererOf } = await import('../../src/engine/capability.ts');
    const gl = (extension: unknown) =>
      ({
        getExtension: () => extension,
        getParameter: () => 'Google SwiftShader',
      }) as unknown as WebGL2RenderingContext;
    expect(rendererOf(gl({ UNMASKED_RENDERER_WEBGL: 1 }))).toBe('Google SwiftShader');
    expect(rendererOf(gl(null))).toBeNull();
  });
});

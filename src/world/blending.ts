import { CustomBlending, OneFactor, ZeroFactor, type Material } from 'three';

/**
 * "Add light over the page": adds the fragment's colour to what is already
 * drawn while leaving the canvas alpha untouched. The canvas is transparent
 * over the HTML background, so this brightens the scene without painting an
 * opaque (dark) disc where the glass or hologram is drawn.
 *
 * Fragments must output premultiplied colour (colour already scaled by its
 * strength).
 */
export function addLight<T extends Material>(material: T): T {
  material.blending = CustomBlending;
  material.blendSrc = OneFactor;
  material.blendDst = OneFactor;
  material.blendSrcAlpha = ZeroFactor;
  material.blendDstAlpha = OneFactor;
  material.premultipliedAlpha = true;
  material.transparent = true;
  material.depthWrite = false;
  return material;
}

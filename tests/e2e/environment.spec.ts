import { expect, test } from '@playwright/test';
import { layer, luminance, requireScene, sceneOnly, sphereOnScreen } from './scene-helpers.ts';

test.describe('underwater environment (BLUEPRINT §3, DESIGN_SYSTEM §2)', () => {
  test('fills the view behind the sphere once its first frame is ready', async ({ page }) => {
    await page.goto('/');
    await requireScene(page);
    await expect(layer(page)).toHaveAttribute('data-scene-ready', 'true', { timeout: 30_000 });
    await expect(layer(page).locator('canvas')).toHaveCSS('opacity', '1', { timeout: 5_000 });
  });

  test('composition: dark framed edges, open lit centre, light from above', async ({ page }) => {
    test.slow(); // full-page screenshots of the scene
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await requireScene(page);
    await expect(layer(page)).toHaveAttribute('data-scene-ready', 'true', { timeout: 30_000 });
    await expect(layer(page).locator('canvas')).toHaveCSS('opacity', '1');
    await sceneOnly(page);
    const { cx, cy, r } = await sphereOnScreen(page);
    const [topCorner = 0, shaft = 0, edge = 0, besideSphere = 0] = await luminance(page, [
      { x: 10, y: 10, w: 120, h: 60 }, // overhang, top-left corner
      { x: cx - 30, y: 10, w: 60, h: cy - r - 40 }, // the light shaft entering above the sphere
      { x: 0, y: cy - 40, w: 40, h: 80 }, // the cavern wall at the left edge
      // Open water between the identity card and the sphere (Phase 5 layout:
      // the sphere sits right of centre so the card never overlaps it).
      { x: cx - r - 70, y: cy - 40, w: 50, h: 80 },
    ]);
    // The light enters through the open top centre; the cavern frames the edges in shadow.
    expect(shaft).toBeGreaterThan(topCorner + 8);
    expect(besideSphere).toBeGreaterThan(edge);
    // The cavern stays dark and underwater (DESIGN_SYSTEM §2: no daylight-lit cave).
    expect(Math.max(topCorner, shaft, edge, besideSphere)).toBeLessThan(110);
  });

  test('mobile composition: the cavern walls frame the narrow view', async ({ page }) => {
    // Regression: on the low profile the environment is cached once; the cache
    // must include the rocks, which arrive from a worker after the first frame.
    test.slow(); // full-page screenshots of the scene
    await page.setViewportSize({ width: 412, height: 915 });
    await page.goto('/');
    await requireScene(page);
    await expect(layer(page)).toHaveAttribute('data-scene-ready', 'true', { timeout: 30_000 });
    await expect(layer(page).locator('canvas')).toHaveCSS('opacity', '1');
    await sceneOnly(page);
    const { cx } = await sphereOnScreen(page);
    // Mid-height, between the compact card above and the network below
    // (Phase 5 layout): the walls frame the edges; the light falls in the open centre.
    const y = 915 * 0.45;
    const [leftWall = 0, rightWall = 0, open = 0] = await luminance(page, [
      { x: 0, y: y - 60, w: 14, h: 120 },
      { x: 398, y: y - 60, w: 14, h: 120 },
      { x: cx - 15, y: y - 20, w: 30, h: 40 },
    ]);
    expect(leftWall).toBeLessThan(open * 0.85);
    expect(rightWall).toBeLessThan(open * 0.85);
  });

  test("the water reflects the sphere's light below it", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await requireScene(page);
    await expect(layer(page)).toHaveAttribute('data-scene-ready', 'true', { timeout: 30_000 });
    await expect(layer(page)).toHaveAttribute('data-hologram-stage', /morphing|static/, {
      timeout: 30_000,
    });
    await sceneOnly(page);
    const { cx, cy, r } = await sphereOnScreen(page);
    // Where the reflection's rim meets the water directly below the sphere,
    // compared with the same height off to the side.
    const y = Math.min(895, cy + r * 1.35);
    const [below = 0, aside = 0] = await luminance(page, [
      { x: cx - r * 0.9, y, w: r * 1.8, h: 4 },
      { x: cx + r * 1.4, y, w: r * 0.6, h: 4 },
    ]);
    expect(below).toBeGreaterThan(aside);
  });
});

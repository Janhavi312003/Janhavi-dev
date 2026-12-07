import { expect, test, type Page } from '@playwright/test';
import { OPENING } from '../../src/config/environment.ts';
import { layer, luminance, sphereOnScreen } from './scene-helpers.ts';

const card = (page: Page) => page.locator('.identity-card');
const opacity = (page: Page) =>
  card(page).evaluate((element) => Number(getComputedStyle(element).opacity));

/** Hide the HTML layer so screenshots show the scene alone. */
async function sceneOnly(page: Page) {
  await page.addStyleTag({ content: '.navigation-view { visibility: hidden !important; }' });
}

test.describe('underwater environment (BLUEPRINT §3, DESIGN_SYSTEM §2)', () => {
  test('fills the view behind the sphere once its first frame is ready', async ({ page }) => {
    await page.goto('/');
    await expect(layer(page)).toHaveAttribute('data-scene-ready', 'true', { timeout: 30_000 });
    await expect(layer(page).locator('canvas')).toHaveCSS('opacity', '1', { timeout: 5_000 });
  });

  test('composition: dark framed edges, open lit centre, light from above', async ({ page }) => {
    test.slow(); // full-page screenshots of the scene
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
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

test.describe('sequenced opening (INTERACTIONS §2, C2)', () => {
  test('the identity card enters after the scene is ready', async ({ page }) => {
    await page.goto('/');
    const main = page.locator('.navigation-view');
    // The card is in the HTML from the first render, before the scene.
    await expect(page.getByRole('heading', { level: 1, name: 'Janhavi Sonurkar' })).toBeAttached();
    await expect(main).toHaveAttribute('data-opening', 'revealed', { timeout: 30_000 });
    // Allow its 600 ms entrance to finish on a loaded (software-rendered) page.
    await expect.poll(() => opacity(page), { timeout: 6000 }).toBeGreaterThan(0.99);
  });

  test('a slow scene never holds the card behind the maximum wait', async ({ page }) => {
    // Hold the 3D chunk for 8 s: the opening must continue without it.
    await page.route('**/assets/SceneRoot-*.js', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 8000));
      await route.continue();
    });
    const start = Date.now();
    await page.goto('/');
    // What the visitor sees: the card fully visible by the maximum wait plus
    // its 600 ms entrance (enforced in CSS, so it does not depend on a timer).
    await expect
      .poll(() => opacity(page), { timeout: OPENING.maxWaitMs + 2500 })
      .toBeGreaterThan(0.99);
    expect(Date.now() - start).toBeLessThan(OPENING.maxWaitMs + 3500);
    await expect(layer(page)).toHaveAttribute('data-scene-ready', 'false');
    // The script state follows (its timer is sensitive to a loaded machine).
    await expect(page.locator('.navigation-view')).toHaveAttribute('data-opening', 'revealed', {
      timeout: 10_000,
    });
  });

  test('a busy main thread cannot hold the card past the maximum wait', async ({ page }) => {
    // Keep the scene away so only the maximum wait can reveal the card.
    await page.route('**/assets/SceneRoot-*.js', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 10_000));
      await route.continue();
    });
    await page.goto('/');
    // Start from a rendered card with its entrance scheduled.
    await expect(page.getByRole('heading', { level: 1, name: 'Janhavi Sonurkar' })).toBeAttached();
    const scheduled = await page.evaluate(
      () =>
        new Promise<boolean>((resolve) => {
          requestAnimationFrame(() => {
            const card = document.querySelector('.identity-card');
            resolve(card?.getAnimations().some((a) => a.playState === 'running') ?? false);
          });
        }),
    );
    expect(scheduled).toBe(true);
    // Block the main thread past the maximum wait and its entrance: the
    // JavaScript timer cannot fire in time, so only the CSS fallback (run by
    // the animation clock, not a script timer) can have revealed it.
    const before = await page.evaluate((blockMs) => {
      const end = performance.now() + blockMs;
      while (performance.now() < end) {
        // busy
      }
      return document.querySelector('.navigation-view')?.getAttribute('data-opening');
    }, OPENING.maxWaitMs + 900);
    expect(before).toBe('pending');
    // On the very next frame the card is already fully visible. A late
    // script reveal would only now begin its delayed fade from 0.
    const after = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          requestAnimationFrame(() => {
            const card = document.querySelector('.identity-card');
            resolve(card ? Number(getComputedStyle(card).opacity) : 0);
          });
        }),
    );
    expect(after).toBeGreaterThan(0.99);
  });

  test('focusing a control in the card reveals it immediately', async ({ page }) => {
    await page.route('**/assets/SceneRoot-*.js', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 8000));
      await route.continue();
    });
    await page.goto('/');
    await page.getByRole('link', { name: /Explore Work/ }).focus();
    await expect.poll(() => opacity(page), { timeout: 1000 }).toBeGreaterThan(0.99);
  });

  test('a deep link skips the opening', async ({ page }) => {
    await page.goto('/projects');
    await expect(page.locator('.navigation-view')).toHaveAttribute('data-opening', 'skipped');
  });

  test('reduced motion skips the opening', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('.navigation-view')).toHaveAttribute('data-opening', 'skipped');
    expect(
      await page
        .locator('.identity-card')
        .evaluate((element) => Number(getComputedStyle(element).opacity)),
    ).toBe(1);
    await context.close();
  });
});

import { expect, test } from '@playwright/test';
import { HOLOGRAM_PARTICLES } from '../../src/config/rendering.ts';
import { layer, luminance, requireScene, sceneOnly, sphereOnScreen } from './scene-helpers.ts';

test.describe('hologram (INTERACTIONS §3)', () => {
  test('assembles from scattered particles on first load, then morphs continuously', async ({
    page,
  }) => {
    await page.goto('/');
    await requireScene(page);
    await expect(layer(page)).toHaveAttribute('data-hologram-stage', 'assembling', {
      timeout: 15_000,
    });
    await expect(layer(page)).toHaveAttribute('data-hologram-stage', 'morphing', {
      timeout: 15_000,
    });
  });

  test('draws the particle count for the current rendering profile', async ({ page }) => {
    await page.goto('/');
    await requireScene(page);
    await expect(layer(page)).toHaveAttribute('data-hologram-particles', /\d+/, {
      timeout: 15_000,
    });
    const profile = (await layer(page).getAttribute('data-render-profile')) as
      'high' | 'medium' | 'low';
    await expect(layer(page)).toHaveAttribute(
      'data-hologram-particles',
      String(HOLOGRAM_PARTICLES[profile]),
    );
  });

  test('is visible inside the sphere', async ({ page }) => {
    await page.goto('/');
    await requireScene(page);
    await expect(layer(page)).toHaveAttribute('data-hologram-stage', 'morphing', {
      timeout: 15_000,
    });
    await sceneOnly(page);
    const { cx, cy, r } = await sphereOnScreen(page);
    const [inside = 0, corner = 0] = await luminance(page, [
      { x: cx - r * 0.35, y: cy - r * 0.35, w: r * 0.7, h: r * 0.7 },
      { x: 4, y: 4, w: 40, h: 40 },
    ]);
    expect(inside).toBeGreaterThan(corner + 8);
  });

  test('responds to the pointer inside the sphere, then settles when it leaves', async ({
    page,
  }) => {
    await page.goto('/');
    await requireScene(page);
    await expect(layer(page)).toHaveAttribute('data-hologram-stage', 'morphing', {
      timeout: 15_000,
    });
    const { cx, cy } = await sphereOnScreen(page);
    await page.mouse.move(cx + 5, cy + 5);
    await page.mouse.move(cx, cy, { steps: 5 });
    await expect(layer(page)).toHaveAttribute('data-hologram-pointer', 'active');
    await page.mouse.move(5, 5, { steps: 5 });
    await expect(layer(page)).toHaveAttribute('data-hologram-pointer', 'idle', { timeout: 5000 });
  });

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('shows a static, fully formed neural web and ignores the pointer', async ({ page }) => {
      await page.goto('/');
      await requireScene(page);
      await expect(layer(page)).toHaveAttribute('data-hologram-stage', 'static', {
        timeout: 15_000,
      });
      const { cx, cy } = await sphereOnScreen(page);
      await page.mouse.move(cx, cy, { steps: 5 });
      await page.waitForTimeout(300);
      await expect(layer(page)).toHaveAttribute('data-hologram-pointer', 'idle');
    });
  });
});

test.describe('glass sphere (DESIGN_SYSTEM §3)', () => {
  test('is stationary: its silhouette edge does not change while the hologram animates', async ({
    page,
  }) => {
    // Several full-page screenshots of the scene: slow under software rendering.
    test.slow();
    await page.goto('/');
    await requireScene(page);
    await expect(layer(page)).toHaveAttribute('data-hologram-stage', 'morphing', {
      timeout: 15_000,
    });
    await sceneOnly(page);
    const { cx, cy, r } = await sphereOnScreen(page);
    // Thin bands just inside the silhouette, outside the hologram's radius.
    const edges = [
      { x: cx - r * 0.99, y: cy - 4, w: r * 0.05, h: 8 },
      { x: cx + r * 0.94, y: cy - 4, w: r * 0.05, h: 8 },
      { x: cx - 4, y: cy - r * 0.99, w: 8, h: r * 0.05 },
    ];
    const first = await luminance(page, edges);
    await page.waitForTimeout(1500);
    const second = await luminance(page, edges);
    first.forEach((value, i) => {
      expect(Math.abs(value - (second[i] ?? 0))).toBeLessThan(3);
    });
    // The rim itself is visible against the background.
    const [rim = 0, background = 0] = await luminance(page, [
      edges[0] ?? { x: 0, y: 0, w: 1, h: 1 },
      { x: 4, y: 4, w: 40, h: 40 },
    ]);
    expect(rim).toBeGreaterThan(background + 4);
  });
});

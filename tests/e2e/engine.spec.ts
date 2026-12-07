import { expect, test, type Page } from '@playwright/test';
import { dialogNamed, openDestination } from './helpers.ts';

const SCENE_CHUNK = '**/SceneRoot-*.js';

function sceneLayer(page: Page) {
  return page.locator('[data-scene-layer]');
}

async function expectStatus(page: Page, status: string) {
  await expect(sceneLayer(page)).toHaveAttribute('data-render-status', status, { timeout: 15_000 });
}

test.describe('loading order (ARCHITECTURE §8 Loading strategy)', () => {
  test('the HTML interface renders and works before the 3D chunk arrives', async ({ page }) => {
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(SCENE_CHUNK, async (route) => {
      await held;
      await route.continue();
    });

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Janhavi Sonurkar' })).toBeVisible();
    await openDestination(page, 'Skills');
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(sceneLayer(page)).toHaveAttribute('data-render-status', 'loading');

    release();
    await expectStatus(page, 'running');
    await expect(page.locator('canvas')).toHaveCount(1);
    await expect(dialogNamed(page, 'Skills')).toBeVisible();
  });

  test('if the 3D chunk fails to load, the HTML fallback keeps working', async ({ page }) => {
    await page.route(SCENE_CHUNK, (route) => route.abort());
    await page.goto('/projects');
    await expectStatus(page, 'fallback');
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(dialogNamed(page, 'Projects')).toBeVisible();
    await expect(page).toHaveURL(/\/projects$/);
  });

  test('records performance marks in loading order', async ({ page }) => {
    await page.goto('/');
    await expectStatus(page, 'running');
    await expect
      .poll(() =>
        page.evaluate(() =>
          performance
            .getEntriesByType('mark')
            .some((m) => m.name === 'portfolio:scene-first-frame'),
        ),
      )
      .toBe(true);
    const marks = await page.evaluate(() =>
      Object.fromEntries(
        performance
          .getEntriesByType('mark')
          .filter((m) => m.name.startsWith('portfolio:'))
          .map((m) => [m.name, m.startTime]),
      ),
    );
    const ui = marks['portfolio:ui-first-render'];
    const chunk = marks['portfolio:scene-chunk-loaded'];
    const frame = marks['portfolio:scene-first-frame'];
    expect(ui).toBeDefined();
    expect(chunk).toBeDefined();
    expect(frame).toBeDefined();
    expect(ui ?? Infinity).toBeLessThan(chunk ?? -Infinity);
    expect(chunk ?? Infinity).toBeLessThanOrEqual(frame ?? -Infinity);
  });
});

test.describe('the canvas is a decorative layer', () => {
  test('one persistent canvas, hidden from assistive technology, not a pointer target', async ({
    page,
  }) => {
    await page.goto('/');
    await expectStatus(page, 'running');
    await expect(sceneLayer(page)).toHaveAttribute('aria-hidden', 'true');
    await expect(sceneLayer(page)).toHaveCSS('pointer-events', 'none');

    await openDestination(page, 'Experience');
    await dialogNamed(page, 'Experience').getByRole('link', { name: 'Home' }).click();
    await openDestination(page, 'Contact');
    await expect(page.locator('canvas')).toHaveCount(1);
  });
});

test.describe('rendering profile', () => {
  test('starts from capability signals: software rendering starts low, otherwise medium', async ({
    page,
  }) => {
    await page.goto('/');
    await expectStatus(page, 'running');
    const software = await sceneLayer(page).getAttribute('data-render-software');
    const profile = await sceneLayer(page).getAttribute('data-render-profile');
    expect(['high', 'medium', 'low']).toContain(profile);
    if (software === 'true') expect(profile).toBe('low');
  });
});

test.describe('frame loop policy', () => {
  test('runs continuously when visible, pauses while hidden, resumes when visible', async ({
    page,
  }) => {
    await page.goto('/');
    await expectStatus(page, 'running');
    await expect(sceneLayer(page)).toHaveAttribute('data-frameloop', 'always');

    const setVisibility = (state: 'hidden' | 'visible') =>
      page.evaluate((value) => {
        Object.defineProperty(document, 'visibilityState', {
          configurable: true,
          get: () => value,
        });
        Object.defineProperty(document, 'hidden', {
          configurable: true,
          get: () => value === 'hidden',
        });
        document.dispatchEvent(new Event('visibilitychange'));
      }, state);

    await setVisibility('hidden');
    await expect(sceneLayer(page)).toHaveAttribute('data-frameloop', 'never');
    await setVisibility('visible');
    await expect(sceneLayer(page)).toHaveAttribute('data-frameloop', 'always');
  });

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('renders only on change', async ({ page }) => {
      await page.goto('/');
      await expectStatus(page, 'running');
      await expect(sceneLayer(page)).toHaveAttribute('data-frameloop', 'demand');
    });
  });
});

test.describe('WebGL context loss (ARCHITECTURE §8)', () => {
  async function loseContext(page: Page, restoreAfterMs: number | null) {
    await page.evaluate((restore) => {
      const canvas = document.querySelector('canvas');
      const gl = canvas?.getContext('webgl2') ?? canvas?.getContext('webgl');
      const extension = gl?.getExtension('WEBGL_lose_context');
      if (!extension) throw new Error('WEBGL_lose_context unavailable');
      extension.loseContext();
      if (restore !== null) {
        setTimeout(() => {
          extension.restoreContext();
        }, restore);
      }
    }, restoreAfterMs);
  }

  test('recovers when the context is restored', async ({ page }) => {
    await page.goto('/');
    await expectStatus(page, 'running');
    await loseContext(page, 300);
    await expectStatus(page, 'recovering');
    await expectStatus(page, 'running');
    await expect(page.locator('canvas')).toHaveCount(1);
  });

  test('falls back to the HTML layer when recovery fails, keeping the URL and content', async ({
    page,
  }) => {
    await page.goto('/skills');
    await expectStatus(page, 'running');
    await loseContext(page, null);
    await expectStatus(page, 'recovering');
    await expectStatus(page, 'fallback');
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(page).toHaveURL(/\/skills$/);
    await expect(dialogNamed(page, 'Skills')).toBeVisible();
  });
});

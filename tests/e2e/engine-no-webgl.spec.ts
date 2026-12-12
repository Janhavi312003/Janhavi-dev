import { expect, test } from '@playwright/test';
import { currentPanel, expectAt, sceneCanvas, sceneLayer, STOPS } from './helpers.ts';

// A browser without WebGL: the automatic HTML fallback (ARCHITECTURE §8).
// The capability probe looks for the WebGL APIs, so removing them before the
// page's scripts run stands in for such a browser in every engine.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const scope = window as unknown as Record<string, unknown>;
    delete scope['WebGL2RenderingContext'];
    delete scope['WebGLRenderingContext'];
  });
});

test('without WebGL there is no canvas and every stop still works', async ({ page }) => {
  await page.goto('/');
  await expect(sceneLayer(page)).toHaveAttribute('data-render-status', 'unavailable');
  await expect(sceneCanvas(page)).toHaveCount(0);

  for (const [index, stop] of STOPS.entries()) {
    await page.keyboard.press(String(index + 1));
    await expectAt(page, stop.id);
    await expect(
      currentPanel(page).getByRole('heading', { name: stop.heading, exact: true }),
    ).toBeVisible();
  }
});

test('without WebGL the 3D chunk is never downloaded', async ({ page }) => {
  const sceneRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('SceneRoot-')) sceneRequests.push(request.url());
  });
  await page.goto('/');
  await expect(sceneLayer(page)).toHaveAttribute('data-render-status', 'unavailable');
  await page.waitForTimeout(500);
  expect(sceneRequests).toEqual([]);
});

test('without WebGL travel arrives at once and updates the address', async ({ page }) => {
  await page.goto('/');
  await expect(sceneLayer(page)).toHaveAttribute('data-render-status', 'unavailable');
  await page.getByRole('link', { name: 'Explore the work' }).click();
  // Nothing animates the camera: the stop is reached immediately.
  await expect(page).toHaveURL(/\/projects$/, { timeout: 2_000 });
  await expect(currentPanel(page)).toHaveAttribute('data-panel', 'projects');
});

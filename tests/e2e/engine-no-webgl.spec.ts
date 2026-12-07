import { expect, test } from '@playwright/test';
import { dialogNamed, openDestination } from './helpers.ts';

// A browser with WebGL switched off: the automatic HTML fallback (ARCHITECTURE §8).
test.use({ launchOptions: { args: ['--disable-webgl', '--disable-webgl2', '--disable-3d-apis'] } });

test('without WebGL there is no canvas and every destination still works', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-scene-layer]')).toHaveAttribute(
    'data-render-status',
    'unavailable',
  );
  await expect(page.locator('canvas')).toHaveCount(0);

  for (const name of ['Skills', 'Experience', 'Projects', 'Certifications', 'Contact']) {
    await openDestination(page, name);
    await dialogNamed(page, name).getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
});

test('without WebGL the navigation view returns as soon as a destination closes', async ({
  page,
}) => {
  // No scene reports the camera, so the route alone decides (Phase 6 return timing).
  await page.goto('/');
  await openDestination(page, 'Contact');
  await expect(page.locator('.navigation-view')).toHaveAttribute('data-away', 'true');
  await dialogNamed(page, 'Contact').getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('.navigation-view')).toHaveAttribute('data-away', 'false', {
    timeout: 1_000,
  });
});

test('without WebGL the 3D chunk is never downloaded', async ({ page }) => {
  const sceneRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('SceneRoot-')) sceneRequests.push(request.url());
  });
  await page.goto('/');
  await expect(page.locator('[data-scene-layer]')).toHaveAttribute(
    'data-render-status',
    'unavailable',
  );
  expect(sceneRequests).toEqual([]);
});

test('without WebGL the navigation is a plain, complete list with nothing hidden', async ({
  page,
}) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Destinations' });
  await expect(nav).toHaveAttribute('data-mode', 'list');
  await expect(nav.locator('li[data-revealed="true"]')).toHaveCount(6);
  await expect(page.locator('.scroll-prompt')).toHaveCount(0);
});

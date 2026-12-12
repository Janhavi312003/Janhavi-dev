import { expect, test } from '@playwright/test';
import { currentPanel, expectAt, HOME_TITLE, pathOf, STOPS } from './helpers.ts';

// Every stop has its own address, and the address alone decides where the
// journey starts (D-024).

for (const stop of STOPS) {
  test(`a deep link to ${stop.path} starts at ${stop.label}`, async ({ page }) => {
    await page.goto(stop.path);
    await expectAt(page, stop.id);
    await expect(
      currentPanel(page).getByRole('heading', { name: stop.heading, exact: true }),
    ).toBeVisible();
  });
}

test('an unknown path starts at Home and corrects the address', async ({ page }) => {
  await page.goto('/nowhere');
  await expect.poll(() => pathOf(page)).toBe('/');
  await expect(currentPanel(page)).toHaveAttribute('data-panel', 'home');
  await expect(page).toHaveTitle(HOME_TITLE);
});

test('a trailing slash still finds the stop', async ({ page }) => {
  await page.goto('/contact/');
  await expect(currentPanel(page)).toHaveAttribute('data-panel', 'contact');
});

test('the HTML interface works without the 3D layer (it is the full fallback)', async ({
  page,
}) => {
  await page.route('**/SceneRoot-*.js', (route) => route.abort());
  await page.goto('/experience');
  await expect(page.locator('[data-scene-layer] canvas')).toHaveCount(0);
  await expectAt(page, 'experience');
  await expect(
    currentPanel(page).getByRole('heading', { name: 'Work & milestones' }),
  ).toBeVisible();
});

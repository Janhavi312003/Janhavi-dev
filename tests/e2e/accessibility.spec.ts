import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { currentPanel, expectAt, projectNodes, settled, STOPS } from './helpers.ts';

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.map((violation) => ({
      id: violation.id,
      nodes: violation.nodes.map((node) => node.target.join(' ')),
    })),
  ).toEqual([]);
}

test.describe('automated accessibility scans (axe)', () => {
  for (const stop of STOPS) {
    test(`no violations at ${stop.path}`, async ({ page }) => {
      await page.goto(stop.path);
      await settled(page);
      await expectAt(page, stop.id);
      await expectNoAxeViolations(page);
    });
  }

  test('no violations with a project card open', async ({ page }) => {
    await page.goto('/projects');
    await settled(page);
    await projectNodes(page).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test('no violations with a role expanded', async ({ page }) => {
    await page.goto('/experience');
    await settled(page);
    await page.getByRole('button', { name: 'What I did' }).click();
    await expectNoAxeViolations(page);
  });
});

test.describe('keyboard and screen-reader structure', () => {
  test('Tab starts at the skip link, then the site mark, then the navigation', async ({
    page,
    browserName,
  }) => {
    // Safari moves Tab only between form controls unless the visitor turns
    // on "Press Tab to highlight each item"; links are skipped by default.
    test.skip(browserName === 'webkit', 'WebKit skips links on Tab by default');
    await page.goto('/');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Janhavi Sonurkar, home' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('navigation', { name: 'Destinations' }).getByRole('link', { name: 'Home' }),
    ).toBeFocused();
  });

  test('the skip link moves focus to the content', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Skip to content' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#abyss-main')).toBeFocused();
  });

  test('only the current stop is reachable; the others are inert', async ({ page }) => {
    await page.goto('/skills');
    await expectAt(page, 'skills');
    await expect(currentPanel(page)).toHaveCount(1);
    await expect(page.locator('.abyss-panel[inert]')).toHaveCount(STOPS.length - 1);
    // An inert panel's controls are out of the accessibility tree.
    await expect(page.getByRole('button', { name: 'Next role' })).toHaveCount(0);
  });

  test('the page has one main landmark and one level-one heading', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('main')).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Janhavi Sonurkar');
  });

  test('the project card is modal: Tab never reaches the page behind it', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === 'webkit', 'WebKit skips links on Tab by default');
    await page.goto('/projects');
    await projectNodes(page).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    for (let i = 0; i < 20; i += 1) {
      await page.keyboard.press('Tab');
      // Inside the card, or out in the browser's own controls (body).
      const outside = await page.evaluate(() => {
        const active = document.activeElement;
        return active !== null && active !== document.body && active.closest('dialog') === null;
      });
      expect(outside).toBe(false);
    }
  });
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('every stop is still reachable from the keyboard', async ({ page }) => {
    await page.goto('/');
    for (const [index, stop] of STOPS.entries()) {
      await page.keyboard.press(String(index + 1));
      await expectAt(page, stop.id);
    }
  });
});

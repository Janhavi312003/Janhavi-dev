import { expect, test, type Page } from '@playwright/test';
import {
  currentPanel,
  destinationNav,
  expectAt,
  HOME_TITLE,
  isPortrait,
  navLink,
  projectNodes,
  STOPS,
} from './helpers.ts';

// The journey's controls (D-024, D-040, D-055): a progress navigation of six
// stops, keyboard travel, previous and next buttons, and the site mark.

const header = (page: Page) => page.locator('header.abyss-top');

test.describe('progress navigation', () => {
  test('lists the six stops in route order', async ({ page }) => {
    await page.goto('/skills');
    await expect(destinationNav(page).getByRole('link')).toHaveText(
      STOPS.map((stop) => stop.label),
    );
    for (const stop of STOPS) {
      await expect(navLink(page, stop.label)).toHaveAttribute('href', stop.path);
    }
  });

  test('stays out of the way at Home and appears at every other stop', async ({ page }) => {
    await page.goto('/');
    await expect(header(page)).toHaveAttribute('data-hidden', 'true');
    await page.goto('/experience');
    await expect(header(page)).toHaveAttribute('data-hidden', 'false');
    await expect(navLink(page, 'Experience')).toHaveAttribute('aria-current', 'page');
    await expect(destinationNav(page).locator('[aria-current="page"]')).toHaveCount(1);
  });

  test('a stop in the navigation travels there', async ({ page }) => {
    await page.goto('/skills');
    await navLink(page, 'Experience').click();
    await expectAt(page, 'experience');
    await navLink(page, 'Home').click();
    await expectAt(page, 'home');
    await expect(header(page)).toHaveAttribute('data-hidden', 'true');
  });

  test('keyboard focus shows the hidden navigation at Home', async ({ page }) => {
    await page.goto('/');
    await navLink(page, 'Skills').focus();
    await expect(header(page)).toHaveCSS('opacity', '1');
    await page.keyboard.press('Enter');
    await expectAt(page, 'skills');
  });
});

test.describe('keyboard travel', () => {
  test('arrows and Page keys step one stop at a time', async ({ page }) => {
    await page.goto('/');
    await expectAt(page, 'home');
    await page.keyboard.press('ArrowDown');
    await expectAt(page, 'skills');
    await page.keyboard.press('PageDown');
    await expectAt(page, 'projects');
    await page.keyboard.press('ArrowRight');
    await expectAt(page, 'experience');
    await page.keyboard.press('ArrowUp');
    await expectAt(page, 'projects');
    await page.keyboard.press('PageUp');
    await expectAt(page, 'skills');
  });

  test('number keys, Home and End go straight to a stop', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('5');
    await expectAt(page, 'career');
    await page.keyboard.press('Home');
    await expectAt(page, 'home');
    await page.keyboard.press('End');
    await expectAt(page, 'contact');
  });

  test('keys do nothing while a project is open', async ({ page }) => {
    await page.goto('/projects');
    await projectNodes(page).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('6');
    await page.waitForTimeout(400);
    await expect(page).toHaveURL(/\/projects$/);
    await expect(page.getByRole('dialog')).toBeVisible();
  });
});

test.describe('other ways to move', () => {
  test('the previous and next buttons step along the route', async ({ page }) => {
    test.skip(isPortrait(page), 'portrait phones show the scroll hint instead');
    await page.goto('/');
    await page.getByRole('button', { name: 'Next: Skills' }).click();
    await expectAt(page, 'skills');
    await page.getByRole('button', { name: 'Next: Projects' }).click();
    await expectAt(page, 'projects');
    await page.getByRole('button', { name: 'Previous: Skills' }).click();
    await expectAt(page, 'skills');
  });

  test('"Explore the work" goes to Projects', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Explore the work' }).click();
    await expectAt(page, 'projects');
  });

  test('the site mark goes Home', async ({ page }) => {
    // Wide screens: on narrow ones the mark gives way to the navigation.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/career');
    await page.getByRole('link', { name: 'Janhavi Sonurkar, home' }).click();
    await expectAt(page, 'home');
    await expect(page).toHaveTitle(HOME_TITLE);
  });
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('cuts straight to the stop instead of travelling', async ({ page }) => {
    await page.goto('/');
    await expectAt(page, 'home');
    await page.keyboard.press('6');
    // A cut arrives at once: no camera travel to wait for.
    await expect(page).toHaveURL(/\/contact$/, { timeout: 2_000 });
    await expect(currentPanel(page)).toHaveAttribute('data-panel', 'contact');
  });
});

/**
 * Home's hero against the controls at the bottom of the screen: the scroll
 * hint and the previous/next buttons must never lie on its text (owner
 * report: on a sideways phone the hint covered the hero's facts).
 */
const HOME_VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'laptop', width: 1280, height: 720 },
  { name: 'short laptop', width: 1366, height: 600 },
  { name: 'tablet', width: 1024, height: 768 },
  { name: 'portrait phone', width: 390, height: 844 },
  { name: 'small phone', width: 375, height: 667 },
  { name: 'sideways phone', width: 844, height: 390 },
  { name: 'small sideways phone', width: 667, height: 375 },
] as const;

test.describe('Home layout', () => {
  for (const viewport of HOME_VIEWPORTS) {
    test(`${viewport.name} (${String(viewport.width)}×${String(viewport.height)}): nothing covers the hero`, async ({
      page,
    }) => {
      // Layout only: the 3D scene is not needed.
      await page.route('**/SceneRoot-*.js', (route) => route.abort());
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto('/');
      await expect(page.locator('[data-scene-layer]')).toHaveAttribute(
        'data-render-status',
        /fallback|unavailable/,
      );
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      // Let the hint's entrance settle.
      await page.waitForTimeout(800);

      const clashes = await page.evaluate(() => {
        const shown = (element: Element) => {
          const style = getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          return (
            style.display !== 'none' &&
            style.visibility !== 'hidden' &&
            Number(style.opacity) > 0.05 &&
            rect.width > 0 &&
            rect.height > 0
          );
        };
        const hero = [
          ...document.querySelectorAll(
            '.abyss-identity :is(h1, p, li, a.abyss-button, a.abyss-social-link)',
          ),
        ].filter(shown);
        const controls = [
          ...document.querySelectorAll('.abyss-hint > span:first-child, .abyss-step-button'),
        ].filter((element) => {
          // The hint fades with its parent.
          const owner = element.closest('.abyss-hint, .abyss-step');
          return shown(element) && (!owner || shown(owner));
        });
        const found: string[] = [];
        for (const control of controls) {
          const c = control.getBoundingClientRect();
          for (const block of hero) {
            const b = block.getBoundingClientRect();
            if (c.left < b.right && b.left < c.right && c.top < b.bottom && b.top < c.bottom) {
              found.push(
                `${control.textContent.trim()} × ${block.textContent.trim().slice(0, 40)}`,
              );
            }
          }
        }
        return found;
      });
      expect(clashes).toEqual([]);
    });
  }

  test('a sideways phone hides the scroll hint', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/');
    await expect(page.locator('.abyss-hint')).toBeHidden();
  });

  test('a portrait phone shows the scroll hint at Home', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.locator('.abyss-hint')).toBeVisible();
    await expect(page.locator('.abyss-hint')).toHaveAttribute('data-show', 'true');
  });
});

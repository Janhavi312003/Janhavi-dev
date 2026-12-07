import { expect, test, type Page } from '@playwright/test';
import { destinationNav, dialogNamed } from './helpers.ts';
import { layer, sphereOnScreen } from './scene-helpers.ts';

interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

const revealed = (page: Page) => destinationNav(page).locator('li[data-revealed="true"]');

async function sceneReady(page: Page) {
  await expect(layer(page)).toHaveAttribute('data-scene-ready', 'true', { timeout: 30_000 });
}

/** Real page scroll through the whole opening (INTERACTIONS §2). */
async function scrollThroughOpening(page: Page) {
  await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  await expect(revealed(page)).toHaveCount(6);
}

async function boxes(page: Page) {
  return page.evaluate(() => {
    const box = (element: Element | null): Box | null => {
      if (!element) return null;
      const r = element.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    };
    return {
      card: box(document.querySelector('.identity-card')),
      controls: [...document.querySelectorAll('.destination-nav .node-control')].map((element) => ({
        name: element.textContent.trim(),
        box: box(element),
      })),
    };
  });
}

const overlaps = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

const touchesCircle = (b: Box, cx: number, cy: number, r: number) => {
  const nx = Math.max(b.left, Math.min(cx, b.right));
  const ny = Math.max(b.top, Math.min(cy, b.bottom));
  return (nx - cx) ** 2 + (ny - cy) ** 2 < r * r;
};

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'laptop', width: 1280, height: 720 },
  { name: 'tablet landscape', width: 1024, height: 768 },
  { name: 'Pixel 7', width: 412, height: 915 },
  { name: 'iPhone SE', width: 375, height: 667 },
] as const;

test.describe('home composition (BLUEPRINT §2, §5)', () => {
  for (const viewport of VIEWPORTS) {
    test(`${viewport.name}: card, sphere and all six controls never overlap`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto('/');
      await sceneReady(page);
      await scrollThroughOpening(page);
      const { cx, cy, r } = await sphereOnScreen(page);
      const { card, controls } = await boxes(page);
      expect(card).not.toBeNull();
      expect(controls).toHaveLength(6);
      if (!card) return;
      // The identity text stays clear of the sphere.
      expect(touchesCircle(card, cx, cy, r)).toBe(false);
      for (const { name, box } of controls) {
        expect(box, name).not.toBeNull();
        if (!box) continue;
        expect(overlaps(box, card), `${name} overlaps the identity card`).toBe(false);
        expect(touchesCircle(box, cx, cy, r), `${name} overlaps the sphere`).toBe(false);
        expect(box.left, `${name} is inside the viewport`).toBeGreaterThanOrEqual(0);
        expect(box.right, `${name} is inside the viewport`).toBeLessThanOrEqual(viewport.width);
        expect(box.bottom, `${name} is inside the viewport`).toBeLessThanOrEqual(viewport.height);
        // Comfortably tappable (BLUEPRINT §8).
        expect(box.bottom - box.top).toBeGreaterThanOrEqual(44);
      }
      for (let i = 0; i < controls.length; i += 1) {
        for (let j = i + 1; j < controls.length; j += 1) {
          const a = controls[i];
          const b = controls[j];
          if (a?.box && b?.box) {
            expect(overlaps(a.box, b.box), `${a.name} overlaps ${b.name}`).toBe(false);
          }
        }
      }
    });
  }
});

test('each destination orb carries its own decorative icon', async ({ page }) => {
  await page.goto('/');
  for (const name of ['Skills', 'Experience', 'Projects', 'Certifications', 'Contact']) {
    const control = destinationNav(page).getByRole('link', { name, exact: true });
    const icon = control.locator('svg.node-icon');
    await expect(icon).toHaveCount(1);
    // Decorative: the label names the destination.
    await expect(icon).toHaveAttribute('aria-hidden', 'true');
  }
  // The accessible names stay the plain labels.
  await expect(destinationNav(page).getByRole('link', { name: 'Skills', exact: true })).toHaveCount(
    1,
  );
});

test.describe('progressive reveal (INTERACTIONS §2)', () => {
  test('scrolling reveals the network progressively; then all six stay visible', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await sceneReady(page);
    await expect(revealed(page)).toHaveCount(0);
    await expect(page.locator('.scroll-prompt')).toBeVisible();

    const range = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight,
    );
    expect(range).toBeGreaterThan(0);
    await page.mouse.wheel(0, range * 0.5);
    await expect.poll(async () => revealed(page).count()).toBeGreaterThan(0);
    const partial = await revealed(page).count();
    expect(partial).toBeLessThan(6);

    await scrollThroughOpening(page);
    // The navigation view is reached: scrolling no longer applies.
    await expect(page.locator('.navigation-view')).toHaveAttribute('data-opening-scroll', 'false');
    await page.mouse.wheel(0, -2000);
    await expect(revealed(page)).toHaveCount(6);
  });

  test('focusing a control reveals its node without scrolling', async ({ page }) => {
    await page.goto('/');
    await sceneReady(page);
    const certifications = destinationNav(page).getByRole('link', { name: 'Certifications' });
    await certifications.focus();
    await expect(certifications.locator('xpath=..')).toHaveAttribute('data-revealed', 'true');
    await expect(revealed(page)).toHaveCount(1);
  });

  test('a deep link skips the opening: all six are visible on return', async ({ page }) => {
    await page.goto('/skills');
    await expect(dialogNamed(page, 'Skills')).toBeVisible();
    await dialogNamed(page, 'Skills').getByRole('button', { name: 'Close' }).click();
    await expect(revealed(page)).toHaveCount(6);
  });

  test('after visiting a destination all six stay visible on every return Home', async ({
    page,
  }) => {
    await page.goto('/');
    await sceneReady(page);
    const projects = destinationNav(page).getByRole('link', { name: 'Projects' });
    await projects.focus();
    await projects.click();
    await expect(dialogNamed(page, 'Projects')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(revealed(page)).toHaveCount(6);
  });
});

test.describe('camera transitions (INTERACTIONS §5)', () => {
  test('travels to a destination and back, re-framed at home', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await sceneReady(page);
    await scrollThroughOpening(page);
    await destinationNav(page).getByRole('link', { name: 'Skills' }).click();
    await expect(dialogNamed(page, 'Skills')).toBeVisible();
    await expect(layer(page)).toHaveAttribute('data-camera', 'destination', { timeout: 15_000 });

    await page.keyboard.press('Escape');
    await expect(layer(page)).toHaveAttribute('data-camera', 'home', { timeout: 15_000 });
    // Focus returns to the control that opened the destination.
    await expect(destinationNav(page).getByRole('link', { name: 'Skills' })).toBeFocused();
  });

  test('an interrupted move is redirected, not restarted', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await sceneReady(page);
    await scrollThroughOpening(page);
    await destinationNav(page).getByRole('link', { name: 'Contact' }).click();
    await expect(layer(page)).toHaveAttribute('data-camera', 'travelling');
    // Change of mind mid-travel: back to the navigation view.
    await page.keyboard.press('Escape');
    await expect(layer(page)).toHaveAttribute('data-camera', 'home', { timeout: 15_000 });
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('the panel opens and takes focus at once; its appearance follows the camera', async ({
    page,
  }) => {
    await page.goto('/');
    await sceneReady(page);
    await scrollThroughOpening(page);
    await destinationNav(page).getByRole('link', { name: 'Experience' }).click();
    const dialog = dialogNamed(page, 'Experience');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Experience' })).toBeFocused();
    await expect
      .poll(() => dialog.evaluate((element) => Number(getComputedStyle(element).opacity)), {
        timeout: 5000,
      })
      .toBe(1);
  });

  test('reduced motion: a short fade instead of camera travel', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto('/');
    await sceneReady(page);
    await scrollThroughOpening(page);
    await destinationNav(page).getByRole('link', { name: 'Skills' }).click();
    await expect(dialogNamed(page, 'Skills')).toBeVisible();
    await expect(dialogNamed(page, 'Skills')).toHaveClass(/arrival-fade/);
    await expect(layer(page)).toHaveAttribute('data-camera', 'destination', { timeout: 10_000 });
    await context.close();
  });
});

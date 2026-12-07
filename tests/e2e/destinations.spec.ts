import { expect, test, type Page } from '@playwright/test';
import { destinationNav, dialogNamed } from './helpers.ts';
import { layer, luminance } from './scene-helpers.ts';

/** Mirrors destinationFocus() in homeLayout.ts: where the destination sits on screen. */
function focusPoint(width: number, height: number) {
  const wide = width >= 768 && width / height >= 0.9;
  if (wide) {
    const panelRight = 24 + Math.min(480, width - 48);
    return { x: (panelRight + width) / 2, y: height / 2 };
  }
  return { x: width / 2, y: height * 0.2 };
}

async function openContact(page: Page) {
  await page.goto('/');
  await expect(layer(page)).toHaveAttribute('data-scene-ready', 'true', { timeout: 30_000 });
  const control = destinationNav(page).getByRole('link', { name: 'Contact' });
  await control.focus();
  await control.click();
  await expect(dialogNamed(page, 'Contact')).toBeVisible();
  await expect(layer(page)).toHaveAttribute('data-camera', 'destination', { timeout: 15_000 });
}

/** Every supported way back to the navigation view (INTERACTIONS §5). */
const RETURN_PATHS: readonly (readonly [string, (page: Page) => Promise<unknown>])[] = [
  ['Escape', (page) => page.keyboard.press('Escape')],
  ['Close', (page) => dialogNamed(page, 'Contact').getByRole('button', { name: 'Close' }).click()],
  ['Home', (page) => dialogNamed(page, 'Contact').getByRole('link', { name: 'Home' }).click()],
  ['Back', (page) => page.goBack()],
];

interface Sample {
  readonly camera: string | null;
  readonly away: string | null;
  readonly card: number;
  readonly control: number;
  readonly focused: string | null;
}

/** Starts sampling, once per browser frame, what the visitor sees of the navigation view. */
async function startRecording(page: Page) {
  await page.evaluate(() => {
    // Opacity as rendered: the element's own times every ancestor's.
    const shown = (element: Element | null) => {
      let value = 1;
      for (let node = element; node; node = node.parentElement) {
        value *= Number(getComputedStyle(node).opacity);
      }
      return value;
    };
    const scope = window as unknown as { __samples: unknown[]; __recording: boolean };
    scope.__samples = [];
    scope.__recording = true;
    const sceneLayer = document.querySelector('[data-scene-layer]');
    const view = document.querySelector('.navigation-view');
    const card = document.querySelector('.identity-card');
    const control = document.querySelector('.destination-nav [data-destination="contact"]');
    const tick = () => {
      if (!scope.__recording) return;
      const active = document.activeElement;
      scope.__samples.push({
        camera: sceneLayer?.getAttribute('data-camera') ?? null,
        away: view?.getAttribute('data-away') ?? null,
        card: shown(card),
        control: shown(control),
        focused: active?.getAttribute('data-destination') ?? active?.tagName ?? null,
      });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

async function stopRecording(page: Page): Promise<Sample[]> {
  return page.evaluate(() => {
    const scope = window as unknown as { __samples: Sample[]; __recording: boolean };
    scope.__recording = false;
    return scope.__samples;
  });
}

/**
 * Leaves Contact by one return path and checks, frame by frame, that the
 * identity card and destination controls stay hidden until the camera has
 * completed its return, that focus is on the Contact control throughout the
 * return, and that the view reappears afterwards.
 */
async function expectHiddenUntilHome(page: Page, leave: (page: Page) => Promise<unknown>) {
  await openContact(page);
  await startRecording(page);
  await leave(page);
  await expect(layer(page)).toHaveAttribute('data-camera', 'home', { timeout: 15_000 });
  await page.waitForTimeout(400); // a few frames after arrival, through the fade-in
  const samples = await stopRecording(page);

  const away = samples.filter((sample) => sample.camera !== 'home');
  const moving = samples.findIndex((sample) => sample.camera === 'travelling');
  // The return (camera travel, or the reduced-motion fade) was actually observed.
  expect(moving).toBeGreaterThanOrEqual(0);
  // While the camera is not home, nothing of the navigation view shows.
  for (const sample of away) {
    expect(sample.away).toBe('true');
    expect(sample.card).toBeLessThan(0.05);
    expect(sample.control).toBeLessThan(0.05);
  }
  // From the moment the return starts, focus is on the control that opened Contact.
  for (const sample of samples.slice(moving)) expect(sample.focused).toBe('contact');

  // After arrival the view is back, and focus stayed put.
  await expect(page.locator('.navigation-view')).toHaveAttribute('data-away', 'false');
  const card = page.locator('.identity-card');
  await expect
    .poll(() => card.evaluate((element) => Number(getComputedStyle(element).opacity)))
    .toBeGreaterThan(0.99);
  await expect(destinationNav(page).getByRole('link', { name: 'Contact' })).toBeFocused();
}

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 412, height: 915 },
] as const;

test.describe('destination panels keep the destination visible (Phase 6)', () => {
  for (const viewport of VIEWPORTS) {
    test(`${viewport.name}: the panel leaves the destination and the camera's arrival in view`, async ({
      page,
    }) => {
      test.slow(); // full-page screenshots of the scene
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await openContact(page);
      const dialog = dialogNamed(page, 'Contact');
      const box = await dialog.boundingBox();
      expect(box).not.toBeNull();
      if (!box) return;
      const focus = focusPoint(viewport.width, viewport.height);
      // The panel never covers the destination.
      if (viewport.name === 'desktop') expect(box.x + box.width).toBeLessThan(focus.x - 60);
      else expect(box.y).toBeGreaterThan(focus.y + 60);

      // No full-screen blur: the backdrop only shades the panel's side.
      const backdrop = await dialog.evaluate((element) => {
        const style = getComputedStyle(element, '::backdrop');
        return { filter: style.backdropFilter, image: style.backgroundImage };
      });
      expect(backdrop.filter).toBe('none');
      expect(backdrop.image).toContain('gradient');

      // The Contact composition is visibly lit where the destination sits.
      await page.waitForTimeout(1500);
      const [destination = 0] = await luminance(page, [
        { x: focus.x - 30, y: focus.y - 30, w: 60, h: 60 },
      ]);
      expect(destination).toBeGreaterThan(45);
    });
  }

  for (const [path, leave] of RETURN_PATHS) {
    test(`${path}: the navigation view stays hidden until the camera is home`, async ({ page }) => {
      await expectHiddenUntilHome(page, leave);
    });
  }
});

test.describe('return timing under reduced motion (INTERACTIONS §12)', () => {
  test.use({ reducedMotion: 'reduce' });

  test('Escape: the navigation view stays hidden through the fade and returns after it', async ({
    page,
  }) => {
    await expectHiddenUntilHome(page, (p) => p.keyboard.press('Escape'));
  });
});

test.describe('Contact (INTERACTIONS §11)', () => {
  test('shows no options and no placeholder while none is verified', async ({ page }) => {
    await page.goto('/contact');
    const dialog = dialogNamed(page, 'Contact');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('.contact-options')).toHaveCount(0);
    // Only the dialog's own Home and Close controls.
    await expect(dialog.getByRole('link')).toHaveCount(1);
    await expect(dialog.getByRole('button')).toHaveCount(1);
  });

  test('reduced motion: the scene appears with a short fade and stays still', async ({
    browser,
  }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await openContact(page);
    await expect(dialogNamed(page, 'Contact')).toHaveClass(/arrival-fade/);
    await context.close();
  });
});

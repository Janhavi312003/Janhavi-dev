import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { destinationNav, dialogNamed, openDestination } from './helpers.ts';

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
}

async function activeElementSummary(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    return {
      tag: el?.tagName ?? null,
      text: el?.textContent.trim() ?? null,
      inDialog: el?.closest('dialog') !== null,
    };
  });
}

test.describe('required accessibility tests (ARCHITECTURE §9)', () => {
  test('Experience: Escape collapses an expanded card, a second Escape closes the dialog', async ({
    page,
  }) => {
    await page.goto('/');
    await openDestination(page, 'Experience');
    const experience = dialogNamed(page, 'Experience');
    const marker = experience.getByRole('button', { name: /Frontend Developer Intern/ });

    await marker.click();
    await expect(marker).toHaveAttribute('aria-expanded', 'true');

    await page.keyboard.press('Escape');
    await expect(marker).toHaveAttribute('aria-expanded', 'false');
    await expect(experience).toBeVisible();
    await expect(marker).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(/\/$/);
  });

  test('the Home control inside a destination dialog is reachable and works while the background is inert', async ({
    page,
  }) => {
    await page.goto('/');
    await openDestination(page, 'Skills');

    // Tabbing never leaves the modal dialog.
    for (let i = 0; i < 25; i += 1) {
      await page.keyboard.press('Tab');
      expect((await activeElementSummary(page)).inDialog).toBe(true);
    }

    const home = dialogNamed(page, 'Skills').getByRole('link', { name: 'Home' });
    await home.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('deep link: the dialog heading receives initial focus, no interactive control is focused', async ({
    page,
  }) => {
    await page.goto('/certifications');
    await expect(dialogNamed(page, 'Certifications')).toBeVisible();

    const focused = await activeElementSummary(page);
    expect(focused.tag).toBe('H2');
    expect(focused.text).toBe('Certifications');
    expect(focused.inDialog).toBe(true);
  });

  test('deep link: after returning to navigation, focus is on the corresponding destination control', async ({
    page,
  }) => {
    await page.goto('/contact');
    await dialogNamed(page, 'Contact').getByRole('button', { name: 'Close' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(destinationNav(page).getByRole('link', { name: 'Contact' })).toBeFocused();
  });
});

test.describe('focus management', () => {
  test('closing a destination returns focus to the control that opened it', async ({ page }) => {
    await page.goto('/');
    const control = destinationNav(page).getByRole('link', { name: 'Projects' });
    await control.focus();
    await page.keyboard.press('Enter');
    await expect(dialogNamed(page, 'Projects')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(control).toBeFocused();
  });

  test('closing a technology card returns focus to the technology that opened it', async ({
    page,
  }) => {
    await page.goto('/');
    await openDestination(page, 'Skills');
    const skills = dialogNamed(page, 'Skills');
    await skills.getByRole('button', { name: 'Backend' }).click();
    const technology = skills.getByRole('button', { name: 'FastAPI', exact: true });
    await technology.click();
    await expect(dialogNamed(page, 'FastAPI')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialogNamed(page, 'FastAPI')).toHaveCount(0);
    await expect(skills).toBeVisible();
    await expect(technology).toBeFocused();
  });

  test('the Home control marks the navigation view as current', async ({ page }) => {
    await page.goto('/');
    await expect(destinationNav(page).getByRole('link', { name: 'Home' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});

test.describe('automated accessibility scans (axe)', () => {
  for (const path of [
    '/',
    '/skills',
    '/experience',
    '/projects',
    '/projects/ragora',
    '/certifications',
    '/contact',
  ]) {
    test(`no violations at ${path}`, async ({ page }) => {
      await page.goto(path);
      await expectNoAxeViolations(page);
    });
  }

  test('no violations with a technology card open', async ({ page }) => {
    await page.goto('/skills');
    const skills = dialogNamed(page, 'Skills');
    await skills.getByRole('button', { name: 'Frontend' }).click();
    await skills.getByRole('button', { name: 'Next.js', exact: true }).click();
    await expect(dialogNamed(page, 'Next.js')).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test('no violations with an Experience card expanded', async ({ page }) => {
    await page.goto('/experience');
    await dialogNamed(page, 'Experience')
      .getByRole('button', { name: /Blockchain Developer Intern/ })
      .click();
    await expectNoAxeViolations(page);
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('all navigation still works with prefers-reduced-motion: reduce', async ({ page }) => {
    await page.goto('/');
    await openDestination(page, 'Projects');
    await dialogNamed(page, 'Projects')
      .getByRole('link', { name: /Ragora/ })
      .click();
    await expect(dialogNamed(page, 'Ragora')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialogNamed(page, 'Projects')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});

import { expect, test } from '@playwright/test';
import {
  currentPanel,
  expectAt,
  expectLeftSite,
  navLink,
  projectNodes,
  startFromUnrelatedPage,
} from './helpers.ts';

// History (D-024): each arrival after the first is one entry, Back and
// Forward travel between stops, and the site never consumes the history of
// the page the visitor came from. Each test starts from an unrelated page.

test('a deep link → Back leaves the site', async ({ page }) => {
  await startFromUnrelatedPage(page, '/projects');
  await expectAt(page, 'projects');
  await page.goBack();
  await expectLeftSite(page);
});

test('Home → Projects → Contact, then Back retraces each stop and leaves the site', async ({
  page,
}) => {
  await startFromUnrelatedPage(page, '/');
  await expectAt(page, 'home');

  await page.getByRole('link', { name: 'Explore the work' }).click();
  await expectAt(page, 'projects');
  await navLink(page, 'Contact').click();
  await expectAt(page, 'contact');

  await page.goBack();
  await expectAt(page, 'projects');
  await page.goBack();
  await expectAt(page, 'home');
  await page.goBack();
  await expectLeftSite(page);
});

test('Back then Forward returns to the same stop', async ({ page }) => {
  await startFromUnrelatedPage(page, '/');
  await expectAt(page, 'home');
  await page.keyboard.press('2');
  await expectAt(page, 'skills');

  await page.goBack();
  await expectAt(page, 'home');
  await page.goForward();
  await expectAt(page, 'skills');
});

test('Back with a project open closes it and returns to the previous stop', async ({ page }) => {
  await startFromUnrelatedPage(page, '/');
  await page.getByRole('link', { name: 'Explore the work' }).click();
  await expectAt(page, 'projects');

  await projectNodes(page).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();

  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expectAt(page, 'home');
  await expect(currentPanel(page)).toHaveAttribute('data-panel', 'home');
});

test('travelling Home from a deep link never consumes unrelated history', async ({ page }) => {
  await startFromUnrelatedPage(page, '/career');
  await expectAt(page, 'career');
  await page.keyboard.press('Home');
  await expectAt(page, 'home');

  await page.goBack();
  await expectAt(page, 'career');
  await page.goBack();
  await expectLeftSite(page);
});

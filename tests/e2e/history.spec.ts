import { expect, test } from '@playwright/test';
import { dialogNamed, expectLeftSite, openDestination, startFromUnrelatedPage } from './helpers.ts';

// Required end-to-end history tests (ARCHITECTURE §6). Each starts from an
// unrelated page and finishes by checking that page is still reachable.

test('direct project deep link → Back → / → Back leaves the site', async ({ page }) => {
  await startFromUnrelatedPage(page, '/projects/stealthpay');
  await expect(dialogNamed(page, 'StealthPay')).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.goBack();
  await expectLeftSite(page);
});

test('/ → Skills → related project → Back returns to Skills', async ({ page }) => {
  await startFromUnrelatedPage(page, '/');
  await openDestination(page, 'Skills');

  const skills = dialogNamed(page, 'Skills');
  await skills.getByRole('button', { name: 'Blockchain & Web3' }).click();
  await skills.getByRole('button', { name: 'Solidity', exact: true }).click();
  await dialogNamed(page, 'Solidity').getByRole('link', { name: 'AgriChain' }).click();

  await expect(page).toHaveURL(/\/projects\/agrichain$/);
  await expect(dialogNamed(page, 'AgriChain')).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/skills$/);
  await expect(dialogNamed(page, 'Skills')).toBeVisible();

  // Walk back out: card, Skills, Home, then the unrelated page.
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await page.goBack();
  await expectLeftSite(page);
});

test('Home from Projects → / → Back does not reopen Projects', async ({ page }) => {
  await startFromUnrelatedPage(page, '/');
  await openDestination(page, 'Projects');

  await dialogNamed(page, 'Projects').getByRole('link', { name: 'Home' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.goBack();
  await expectLeftSite(page);
});

test('expanded detail card → Back closes the card before leaving its destination', async ({
  page,
}) => {
  await startFromUnrelatedPage(page, '/');
  await openDestination(page, 'Skills');

  const skills = dialogNamed(page, 'Skills');
  await skills.getByRole('button', { name: 'Frontend' }).click();
  await skills.getByRole('button', { name: 'React', exact: true }).click();
  await expect(dialogNamed(page, 'React')).toBeVisible();

  await page.goBack();
  await expect(dialogNamed(page, 'React')).toHaveCount(0);
  await expect(dialogNamed(page, 'Skills')).toBeVisible();
  await expect(page).toHaveURL(/\/skills$/);

  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await page.goBack();
  await expectLeftSite(page);
});

test('card A → card B at the same level → Back closes card B and returns to the destination', async ({
  page,
}) => {
  await startFromUnrelatedPage(page, '/');
  await openDestination(page, 'Experience');

  const experience = dialogNamed(page, 'Experience');
  const first = experience.getByRole('button', { name: /Frontend Developer Intern/ });
  const second = experience.getByRole('button', { name: /Blockchain Developer Intern/ });

  await first.click();
  await expect(first).toHaveAttribute('aria-expanded', 'true');
  await second.click();
  await expect(second).toHaveAttribute('aria-expanded', 'true');
  await expect(first).toHaveAttribute('aria-expanded', 'false');

  await page.goBack();
  await expect(experience).toBeVisible();
  await expect(first).toHaveAttribute('aria-expanded', 'false');
  await expect(second).toHaveAttribute('aria-expanded', 'false');

  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await page.goBack();
  await expectLeftSite(page);
});

test('Home from a card after a deep link never consumes unrelated history', async ({ page }) => {
  await startFromUnrelatedPage(page, '/skills');
  const skills = dialogNamed(page, 'Skills');
  await skills.getByRole('button', { name: 'Databases' }).click();
  await skills.getByRole('button', { name: 'PostgreSQL', exact: true }).click();

  await dialogNamed(page, 'PostgreSQL').getByRole('link', { name: 'Home' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.goBack();
  await expectLeftSite(page);
});

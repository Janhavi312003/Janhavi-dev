import { expect, test, type Page } from '@playwright/test';
import { currentPanel, projectNodes } from './helpers.ts';

// What each stop's panel lets the visitor do (D-048, D-050, D-054).

const projectDialog = (page: Page) => page.locator('dialog.abyss-file');

async function nodeName(page: Page, index: number): Promise<string> {
  const name = await projectNodes(page).nth(index).locator('.abyss-project-name').textContent();
  return name?.trim() ?? '';
}

test.describe('Projects', () => {
  test('pointer hover shows a project preview', async ({ page, isMobile }) => {
    test.skip(isMobile, 'touch screens have no hover: a tap opens the card');
    await page.goto('/projects');
    const node = projectNodes(page).first();
    const peek = page.locator('#project-peek-0');
    await expect(peek).toBeHidden();
    await node.hover();
    await expect(peek).toBeVisible();
    await expect(peek.locator('.abyss-peek-text')).not.toBeEmpty();
  });

  test('keyboard focus shows the same preview', async ({ page, isMobile }) => {
    test.skip(isMobile, 'phones skip the preview');
    await page.goto('/projects');
    await projectNodes(page).first().focus();
    await page.keyboard.press('Tab');
    await expect(projectNodes(page).nth(1)).toBeFocused();
    await expect(page.locator('#project-peek-1')).toBeVisible();
  });

  test('a phone tap opens the card straight away, with no preview', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'touch only');
    await page.goto('/projects');
    await projectNodes(page).first().tap();
    await expect(page.getByRole('dialog', { name: await nodeName(page, 0) })).toBeVisible();
    await expect(page.locator('#project-peek-0')).toBeHidden();
  });

  test('a click opens the card named after the project; Close shuts it', async ({ page }) => {
    await page.goto('/projects');
    const name = await nodeName(page, 0);
    await projectNodes(page).first().click();
    const dialog = page.getByRole('dialog', { name });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading', { name, level: 3 })).toBeVisible();
    await dialog.getByRole('button', { name: 'Close project details' }).click();
    await expect(projectDialog(page)).toBeHidden();
  });

  test('from the keyboard: Enter opens, Escape closes and focus returns to the project', async ({
    page,
  }) => {
    await page.goto('/projects');
    const node = projectNodes(page).nth(1);
    await node.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: await nodeName(page, 1) })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Close project details' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(projectDialog(page)).toBeHidden();
    await expect(node).toBeFocused();
  });

  test('the pager moves to the next project inside the card', async ({ page }) => {
    await page.goto('/projects');
    await projectNodes(page).first().click();
    const pager = page.getByRole('navigation', { name: 'Other projects' });
    const second = await nodeName(page, 1);
    await pager.getByRole('button', { name: new RegExp(`Next\\s*${second}`) }).click();
    await expect(page.getByRole('dialog', { name: second })).toBeVisible();
  });

  test('a click outside the card closes it', async ({ page }) => {
    await page.goto('/projects');
    await projectNodes(page).first().click();
    await expect(projectDialog(page)).toBeVisible();
    await page.mouse.click(4, 4);
    await expect(projectDialog(page)).toBeHidden();
  });
});

test.describe('Skills', () => {
  test('a module pins open on click; Escape lets it go', async ({ page }) => {
    await page.goto('/skills');
    const modules = page.getByRole('list', { name: 'Skill modules' }).getByRole('button');
    await expect(modules.first()).toBeVisible();
    const first = modules.first();
    await first.click();
    await expect(first).toHaveAttribute('aria-pressed', 'true');
    const name = (await first.locator('.abyss-orbit-name').textContent())?.trim() ?? '';
    await expect(page.getByRole('list', { name: `${name} skills` })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(first).toHaveAttribute('aria-pressed', 'false');
  });
});

test.describe('Experience', () => {
  test('the role deck steps through roles and opens the details', async ({ page }) => {
    await page.goto('/experience');
    const count = currentPanel(page).locator('.abyss-deck-count');
    await expect(count).toContainText(/1 \/ \d+/);
    await page.getByRole('button', { name: 'Next role' }).click();
    await expect(count).toContainText(/2 \/ \d+/);
    await page.getByRole('button', { name: 'Previous role' }).click();
    await expect(count).toContainText(/1 \/ \d+/);

    const toggle = page.getByRole('button', { name: 'What I did' });
    await toggle.click();
    await expect(page.getByRole('button', { name: 'Hide details' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await expect(page.locator('#abyss-deck-points li').first()).toBeVisible();
  });
});

test.describe('Contact', () => {
  test('offers the email address as a link', async ({ page }) => {
    await page.goto('/contact');
    const email = currentPanel(page).locator('a.abyss-email-link');
    await expect(email).toBeVisible();
    await expect(email).toHaveAttribute('href', /^mailto:.+@.+/);
  });
});

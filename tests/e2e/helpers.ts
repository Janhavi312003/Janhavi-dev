import { expect, type Page } from '@playwright/test';

/**
 * Helpers for the journey interface (prototype P1, D-024): one page, six
 * stops along a camera path, a progress navigation, and one panel per stop.
 */

/** The six stops in route order (D-055): label, address and panel heading. */
export const STOPS = [
  { id: 'home', label: 'Home', path: '/', heading: 'Janhavi Sonurkar' },
  { id: 'skills', label: 'Skills', path: '/skills', heading: 'Tools I build with' },
  { id: 'projects', label: 'Projects', path: '/projects', heading: 'Selected builds' },
  { id: 'experience', label: 'Experience', path: '/experience', heading: 'Work & milestones' },
  { id: 'career', label: 'Career', path: '/career', heading: 'My journey' },
  { id: 'contact', label: 'Contact', path: '/contact', heading: "Let's connect" },
] as const;

export const HOME_TITLE = 'Janhavi Sonurkar — Full-Stack Developer × Web3 Builder';

export function destinationNav(page: Page) {
  return page.getByRole('navigation', { name: 'Destinations' });
}

/** A stop's link in the progress navigation. */
export function navLink(page: Page, label: string) {
  return destinationNav(page).getByRole('link', { name: label, exact: true });
}

/** The panel the camera is at: the only one that is not inert. */
export function currentPanel(page: Page) {
  return page.locator('.abyss-panel:not([inert])');
}

export const sceneLayer = (page: Page) => page.locator('[data-scene-layer]');

/** The 3D scene's own canvas (the page also has decorative 2D canvases). */
export const sceneCanvas = (page: Page) => sceneLayer(page).locator('canvas');

/** Waits until the scene is on screen, or has settled on the HTML fallback. */
export async function settled(page: Page): Promise<void> {
  await expect(sceneLayer(page)).toHaveAttribute(
    'data-render-status',
    /running|fallback|unavailable/,
    { timeout: 30_000 },
  );
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const status = document
            .querySelector('[data-scene-layer]')
            ?.getAttribute('data-render-status');
          return (
            status !== 'running' || performance.getEntriesByName('portfolio:scene-ready').length > 0
          );
        }),
      { timeout: 30_000 },
    )
    .toBe(true);
}

/** Expects the camera to be at rest at a stop: address, panel and title agree. */
export async function expectAt(page: Page, id: (typeof STOPS)[number]['id']): Promise<void> {
  const stop = STOPS.find((entry) => entry.id === id);
  if (!stop) throw new Error(`unknown stop ${id}`);
  await expect(page).toHaveURL(new RegExp(`${stop.path === '/' ? '/' : stop.path}$`), {
    timeout: 15_000,
  });
  await expect(currentPanel(page)).toHaveAttribute('data-panel', id);
  await expect(page).toHaveTitle(id === 'home' ? HOME_TITLE : new RegExp(`· Janhavi Sonurkar$`));
}

/** Starts from an unrelated page, so a final Back can prove the site never consumes others' history. */
export async function startFromUnrelatedPage(page: Page, path: string): Promise<void> {
  await page.goto('about:blank');
  await page.goto(path);
}

export function pathOf(page: Page): string {
  return new URL(page.url()).pathname;
}

/** The unrelated page the test started from is still reachable. */
export async function expectLeftSite(page: Page): Promise<void> {
  await expect(page).toHaveURL('about:blank');
}

/** Portrait screens (phones): the layout of `max-aspect-ratio: 9/10`. */
export function isPortrait(page: Page): boolean {
  const size = page.viewportSize();
  return size !== null && size.width / size.height <= 0.9;
}

/** The project nodes in the Projects network. */
export function projectNodes(page: Page) {
  return page.locator('.abyss-panel[data-panel="projects"] .abyss-project-node');
}

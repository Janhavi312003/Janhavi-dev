import { expect, test, type Page } from '@playwright/test';

export const layer = (page: Page) => page.locator('[data-scene-layer]');

/**
 * Skips the test where the browser gives it no WebGL scene (headless engines
 * without a GPU path): these tests measure the 3D scene itself.
 */
export async function requireScene(page: Page) {
  await expect(layer(page)).toHaveAttribute('data-render-status', /running|fallback|unavailable/, {
    timeout: 30_000,
  });
  const status = await layer(page).getAttribute('data-render-status');
  test.skip(status !== 'running', `no WebGL scene in this browser (status ${String(status)})`);
}

/** Hide the HTML layer and the pointer effects so screenshots show the scene alone. */
export async function sceneOnly(page: Page) {
  await page.addStyleTag({
    content:
      '.abyss, .abyss-pointer-motes, .abyss-cursor, .abyss-cursor-dot { visibility: hidden !important; }',
  });
}

export async function sphereOnScreen(page: Page) {
  await expect(layer(page)).toHaveAttribute('data-sphere-screen', /\d/, { timeout: 15_000 });
  const raw = (await layer(page).getAttribute('data-sphere-screen')) ?? '';
  const [cx = 0, cy = 0, r = 0] = raw.split(',').map(Number);
  return { cx, cy, r };
}

/** Mean luminance (0..255) of screen regions, decoded in the page from a screenshot. */
export async function luminance(
  page: Page,
  regions: { x: number; y: number; w: number; h: number }[],
) {
  const png = (await page.screenshot()).toString('base64');
  return page.evaluate(
    async ({ data, areas }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('2D context unavailable');
      context.drawImage(image, 0, 0);
      const ratio = image.width / window.innerWidth;
      return areas.map(({ x, y, w, h }) => {
        const pixels = context.getImageData(
          Math.round(x * ratio),
          Math.round(y * ratio),
          Math.max(1, Math.round(w * ratio)),
          Math.max(1, Math.round(h * ratio)),
        ).data;
        let sum = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          sum +=
            0.2126 * (pixels[i] ?? 0) +
            0.7152 * (pixels[i + 1] ?? 0) +
            0.0722 * (pixels[i + 2] ?? 0);
        }
        return sum / (pixels.length / 4);
      });
    },
    { data: png, areas: regions },
  );
}

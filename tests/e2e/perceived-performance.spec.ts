import { devices, expect, test, type Page } from '@playwright/test';

/**
 * Perceived-performance measurements for desktop and an emulated mobile
 * device (CPU throttled). Records values; asserts only that the HTML
 * interface appears before the scene and that frames are produced. These
 * are interim measurements of the hologram and sphere only, not a pass of
 * the performance requirement (which needs the complete scene on real
 * devices).
 */
async function measure(page: Page) {
  // Record main-thread long tasks (> 50 ms) from the very start of the load.
  await page.addInitScript(() => {
    const store = window as unknown as { __longTasks: number[] };
    store.__longTasks = [];
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) store.__longTasks.push(entry.duration);
    }).observe({ type: 'longtask', buffered: true });
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Janhavi Sonurkar' })).toBeVisible();
  await expect(page.locator('[data-scene-layer]')).toHaveAttribute(
    'data-render-status',
    /running|fallback|unavailable/,
    { timeout: 30_000 },
  );
  const status = await page.locator('[data-scene-layer]').getAttribute('data-render-status');
  test.skip(status !== 'running', `no WebGL scene in this browser (status ${String(status)})`);
  await expect(page.locator('[data-scene-layer]')).toHaveAttribute(
    'data-hologram-stage',
    /assembling|morphing/,
    { timeout: 30_000 },
  );
  await expect
    .poll(() =>
      page.evaluate(() =>
        performance.getEntriesByType('mark').some((m) => m.name === 'portfolio:scene-first-frame'),
      ),
    )
    .toBe(true);

  // Travel time: from pressing Skills in the navigation to arriving there
  // (the address changes on arrival).
  const interactionMs = await page.evaluate(async () => {
    const link = document.querySelector<HTMLAnchorElement>('.abyss-node[href="/skills"]');
    if (!link) return null;
    const start = performance.now();
    link.click();
    await new Promise<void>((resolve) => {
      const check = () => {
        if (window.location.pathname === '/skills') resolve();
        else requestAnimationFrame(check);
      };
      check();
    });
    return performance.now() - start;
  });

  return page.evaluate(async (interaction) => {
    const mark = (name: string) => performance.getEntriesByName(name, 'mark')[0]?.startTime ?? null;
    const intervals: number[] = [];
    await new Promise<void>((resolve) => {
      let last = performance.now();
      const started = last;
      const step = (now: number) => {
        intervals.push(now - last);
        last = now;
        if (now - started < 3000) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
    const sorted = [...intervals].sort((a, b) => a - b);
    const pct = (p: number) =>
      sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? null;
    const layer = document.querySelector('[data-scene-layer]');
    return {
      profile: layer?.getAttribute('data-render-profile'),
      particles: layer?.getAttribute('data-hologram-particles'),
      softwareRendering: layer?.getAttribute('data-render-software') === 'true',
      firstContentfulPaintMs:
        performance.getEntriesByType('paint').find((e) => e.name === 'first-contentful-paint')
          ?.startTime ?? null,
      htmlInterfaceMs: mark('portfolio:ui-first-render'),
      sceneChunkMs: mark('portfolio:scene-chunk-loaded'),
      firstSceneFrameMs: mark('portfolio:scene-first-frame'),
      travelToSkillsMs: interaction,
      frameMedianMs: pct(0.5),
      frameP95Ms: pct(0.95),
      frames: intervals.length,
      longestTaskMs: Math.max(0, ...(window as unknown as { __longTasks: number[] }).__longTasks),
      longTasks: (window as unknown as { __longTasks: number[] }).__longTasks.length,
    };
  }, interactionMs);
}

test('desktop: perceived loading and interaction', async ({ page }, testInfo) => {
  const result = await measure(page);
  console.log(`PERF desktop ${JSON.stringify(result)}`);
  await testInfo.attach('perf-desktop.json', {
    body: JSON.stringify(result, null, 2),
    contentType: 'application/json',
  });
  expect(result.htmlInterfaceMs ?? Infinity).toBeLessThan(result.firstSceneFrameMs ?? -Infinity);
  expect(result.frames).toBeGreaterThan(0);
});

const pixel7 = devices['Pixel 7'];

test.describe('mobile (emulated Pixel 7, CPU throttled 4×)', () => {
  // CPU throttling is a Chromium DevTools feature.
  test.skip(({ browserName }) => browserName !== 'chromium', 'Chromium only');
  test.use({
    viewport: pixel7.viewport,
    deviceScaleFactor: pixel7.deviceScaleFactor,
    isMobile: pixel7.isMobile,
    hasTouch: pixel7.hasTouch,
    userAgent: pixel7.userAgent,
  });

  test('mobile: perceived loading and interaction', async ({ page }, testInfo) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const result = await measure(page);
    console.log(`PERF mobile ${JSON.stringify(result)}`);
    await testInfo.attach('perf-mobile.json', {
      body: JSON.stringify(result, null, 2),
      contentType: 'application/json',
    });
    expect(result.htmlInterfaceMs ?? Infinity).toBeLessThan(result.firstSceneFrameMs ?? -Infinity);
    expect(result.frames).toBeGreaterThan(0);
  });
});

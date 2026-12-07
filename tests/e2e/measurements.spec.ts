import { expect, test } from '@playwright/test';

/**
 * Measurement harness (ARCHITECTURE §8: measure before setting budgets).
 * Records loading size, time to first useful visual, time to first 3D frame
 * and frame timing. It asserts only that each measurement exists; values
 * from this machine are not budgets.
 */
test('records loading and rendering measurements', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page.locator('[data-scene-layer]')).toHaveAttribute(
    'data-render-status',
    'running',
    {
      timeout: 15_000,
    },
  );
  await expect
    .poll(() =>
      page.evaluate(() =>
        performance.getEntriesByType('mark').some((m) => m.name === 'portfolio:scene-first-frame'),
      ),
    )
    .toBe(true);

  const measurements = await page.evaluate(async () => {
    const mark = (name: string) => performance.getEntriesByName(name, 'mark')[0]?.startTime ?? null;
    const paint = (name: string) =>
      performance.getEntriesByType('paint').find((entry) => entry.name === name)?.startTime ?? null;
    const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    const sizeOf = (entries: PerformanceResourceTiming[]) =>
      entries.reduce((sum, entry) => sum + entry.encodedBodySize, 0);
    const scripts = resources.filter((entry) => entry.name.endsWith('.js'));
    const sceneChunk = scripts.filter((entry) => entry.name.includes('SceneRoot-'));
    const initialScripts = scripts.filter((entry) => !entry.name.includes('SceneRoot-'));
    const styles = resources.filter((entry) => entry.name.endsWith('.css'));

    // Frame timing: sample requestAnimationFrame intervals for ~2 seconds.
    const intervals: number[] = [];
    await new Promise<void>((resolve) => {
      let last = performance.now();
      const started = last;
      const step = (now: number) => {
        intervals.push(now - last);
        last = now;
        if (now - started < 2000) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
    const sorted = [...intervals].sort((a, b) => a - b);
    const percentile = (p: number) =>
      sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? null;

    const layer = document.querySelector('[data-scene-layer]');
    return {
      renderer: {
        status: layer?.getAttribute('data-render-status') ?? null,
        profile: layer?.getAttribute('data-render-profile') ?? null,
        softwareRendering: layer?.getAttribute('data-render-software') === 'true',
      },
      loadingBytes: {
        initialScripts: sizeOf(initialScripts),
        styles: sizeOf(styles),
        sceneChunk: sizeOf(sceneChunk),
      },
      timingsMs: {
        firstContentfulPaint: paint('first-contentful-paint'),
        uiFirstRender: mark('portfolio:ui-first-render'),
        sceneChunkLoaded: mark('portfolio:scene-chunk-loaded'),
        firstSceneFrame: mark('portfolio:scene-first-frame'),
      },
      frameIntervalsMs: {
        samples: intervals.length,
        median: percentile(0.5),
        p95: percentile(0.95),
      },
    };
  });

  await testInfo.attach('phase-2-measurements.json', {
    body: JSON.stringify(measurements, null, 2),
    contentType: 'application/json',
  });
  console.log(`MEASUREMENTS ${JSON.stringify(measurements)}`);

  expect(measurements.timingsMs.uiFirstRender).not.toBeNull();
  expect(measurements.timingsMs.firstSceneFrame).not.toBeNull();
  expect(measurements.loadingBytes.sceneChunk).toBeGreaterThan(0);
  expect(measurements.frameIntervalsMs.samples).toBeGreaterThan(0);
});

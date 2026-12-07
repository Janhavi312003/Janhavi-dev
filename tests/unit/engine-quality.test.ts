import { describe, expect, it } from 'vitest';
import { createQualityController, type QualityConfig } from '../../src/engine/quality.ts';

// Small, explicit test values — the real (provisional) values live in config/rendering.ts.
const config: QualityConfig = {
  windowSize: 4,
  slowFrameMs: 25,
  fastFrameMs: 15,
  maxSampleMs: 250,
  upgradeWindows: 2,
  cooldownWindows: 1,
  poorAtLowWindows: 2,
};

function feed(controller: ReturnType<typeof createQualityController>, ms: number, count: number) {
  const decisions = [];
  for (let i = 0; i < count; i += 1) decisions.push(controller.sample(ms));
  return decisions.filter((decision) => decision.type !== 'none');
}

describe('quality controller', () => {
  it('steps down one profile after a sustained slow window', () => {
    const controller = createQualityController('medium', config);
    expect(feed(controller, 40, 4)).toEqual([{ type: 'change', profile: 'low' }]);
    expect(controller.profile()).toBe('low');
  });

  it('ignores a single slow frame inside an otherwise healthy window', () => {
    const controller = createQualityController('medium', config);
    controller.sample(60);
    expect(feed(controller, 16, 3)).toEqual([]);
    expect(controller.profile()).toBe('medium');
  });

  it('steps up only after several consecutive fast windows', () => {
    const controller = createQualityController('medium', config);
    expect(feed(controller, 10, 4)).toEqual([]);
    expect(feed(controller, 10, 4)).toEqual([{ type: 'change', profile: 'high' }]);
  });

  it('waits out a cooldown window after a change (hysteresis)', () => {
    const controller = createQualityController('high', config);
    expect(feed(controller, 40, 4)).toEqual([{ type: 'change', profile: 'medium' }]);
    // The next window is cooldown: even a slow one does not step down again.
    expect(feed(controller, 40, 4)).toEqual([]);
    expect(feed(controller, 40, 4)).toEqual([{ type: 'change', profile: 'low' }]);
  });

  it('discards samples longer than maxSampleMs (e.g. after the tab was hidden)', () => {
    const controller = createQualityController('medium', config);
    expect(feed(controller, 5000, 10)).toEqual([]);
    expect(controller.profile()).toBe('medium');
  });

  it('offers the optional HTML version once when performance stays poor at the low profile', () => {
    const controller = createQualityController('low', config);
    expect(feed(controller, 40, 4)).toEqual([]);
    expect(feed(controller, 40, 4)).toEqual([{ type: 'offer-html-version' }]);
    expect(feed(controller, 40, 8)).toEqual([]);
    expect(controller.profile()).toBe('low');
  });

  it('never steps above high or below low', () => {
    const up = createQualityController('high', config);
    expect(feed(up, 10, 40)).toEqual([]);
    const down = createQualityController('low', config);
    expect(feed(down, 40, 4).some((decision) => decision.type === 'change')).toBe(false);
  });
});

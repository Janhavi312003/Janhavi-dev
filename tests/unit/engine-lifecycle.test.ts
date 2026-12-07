import { describe, expect, it } from 'vitest';
import { contextLossReducer, type ContextState } from '../../src/engine/context-loss.ts';
import { frameloopFor } from '../../src/engine/frameloop.ts';

describe('contextLossReducer', () => {
  const timeoutMs = 1000;
  const running: ContextState = { status: 'running' };

  it('moves to recovering when the context is lost', () => {
    expect(contextLossReducer(running, { type: 'lost', at: 100 }, timeoutMs)).toEqual({
      status: 'recovering',
      lostAt: 100,
    });
  });

  it('returns to running when the context is restored in time', () => {
    const recovering = contextLossReducer(running, { type: 'lost', at: 100 }, timeoutMs);
    expect(contextLossReducer(recovering, { type: 'restored' }, timeoutMs)).toEqual(running);
  });

  it('fails when recovery does not happen within the timeout', () => {
    const recovering = contextLossReducer(running, { type: 'lost', at: 100 }, timeoutMs);
    expect(contextLossReducer(recovering, { type: 'tick', at: 1099 }, timeoutMs).status).toBe(
      'recovering',
    );
    expect(contextLossReducer(recovering, { type: 'tick', at: 1100 }, timeoutMs).status).toBe(
      'failed',
    );
  });

  it('stays failed: a late restore does not bring the 3D layer back', () => {
    const failed: ContextState = { status: 'failed' };
    expect(contextLossReducer(failed, { type: 'restored' }, timeoutMs)).toEqual(failed);
  });

  it('ignores ticks while running', () => {
    expect(contextLossReducer(running, { type: 'tick', at: 99999 }, timeoutMs)).toEqual(running);
  });
});

describe('frameloopFor', () => {
  it('runs continuously when visible with normal motion', () => {
    expect(frameloopFor({ hidden: false, reducedMotion: false })).toBe('always');
  });

  it('renders only on change under reduced motion', () => {
    expect(frameloopFor({ hidden: false, reducedMotion: true })).toBe('demand');
  });

  it('pauses while the tab is hidden', () => {
    expect(frameloopFor({ hidden: true, reducedMotion: false })).toBe('never');
    expect(frameloopFor({ hidden: true, reducedMotion: true })).toBe('never');
  });
});

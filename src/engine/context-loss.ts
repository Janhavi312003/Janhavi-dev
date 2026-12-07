/**
 * WebGL context-loss lifecycle (ARCHITECTURE §8). three.js already asks the
 * browser to restore a lost context; this only decides whether recovery has
 * failed, in which case the HTML layer is used as the fallback.
 */

export type ContextState =
  | { readonly status: 'running' }
  | { readonly status: 'recovering'; readonly lostAt: number }
  | { readonly status: 'failed' };

export type ContextEvent =
  | { readonly type: 'lost'; readonly at: number }
  | { readonly type: 'restored' }
  | { readonly type: 'tick'; readonly at: number };

export function contextLossReducer(
  state: ContextState,
  event: ContextEvent,
  timeoutMs: number,
): ContextState {
  if (state.status === 'failed') return state;
  switch (event.type) {
    case 'lost':
      return state.status === 'recovering' ? state : { status: 'recovering', lostAt: event.at };
    case 'restored':
      return { status: 'running' };
    case 'tick':
      if (state.status === 'recovering' && event.at - state.lostAt >= timeoutMs) {
        return { status: 'failed' };
      }
      return state;
  }
}

import { createContext, useContext } from 'react';

/** True once the enclosing <Warm> group's shaders are compiled and it is shown. */
export const WarmContext = createContext(true);

export function useWarmReady(): boolean {
  return useContext(WarmContext);
}

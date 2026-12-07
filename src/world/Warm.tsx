import { useThree } from '@react-three/fiber';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { HalfFloatType, WebGLRenderTarget, type Group } from 'three';
import { WarmContext } from './warmContext.ts';

interface WarmProps {
  readonly children: ReactNode;
  /** Called once the group is compiled and shown. */
  readonly onReady?: () => void;
}

/**
 * Shader warm-up (ARCHITECTURE §8): compiles the shaders of its children
 * without blocking the main thread (three's compileAsync, using
 * KHR_parallel_shader_compile where available), and shows them only once
 * compiled. Compiling on first draw instead froze the interface for up to
 * seconds while new scene content arrived.
 */
export function Warm({ children, onReady }: WarmProps) {
  const group = useRef<Group>(null);
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  const [ready, setReady] = useState(false);
  const notify = useRef(onReady);

  useEffect(() => {
    notify.current = onReady;
  }, [onReady]);

  useEffect(() => {
    const current = group.current;
    if (!current) return;
    let active = true;
    // The group itself is hidden; each child is visible, so compile them one by one.
    const jobs = current.children.map((child) => gl.compileAsync(child, camera, scene));
    // The reflection and refraction passes draw into render targets, which
    // need their own program variants (no tone mapping, linear output).
    // Uncompiled, they stalled the first frame for about 1.7 s on an
    // integrated GPU (measured, D-042). Program parameters are read when
    // compileAsync is called, so the target only needs to be bound for the call.
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
    const previous = gl.getRenderTarget();
    gl.setRenderTarget(target);
    for (const child of current.children) jobs.push(gl.compileAsync(child, camera, scene));
    gl.setRenderTarget(previous);
    void Promise.all(jobs)
      .catch(() => undefined)
      .then(() => {
        target.dispose();
        if (!active) return;
        setReady(true);
      });
    return () => {
      active = false;
    };
  }, [gl, scene, camera, invalidate]);

  // Notify only after the group is committed as visible: listeners (the
  // low-profile environment cache) must see it on screen, not one frame early.
  useEffect(() => {
    if (!ready) return;
    invalidate();
    notify.current?.();
  }, [ready, invalidate]);

  return (
    <WarmContext.Provider value={ready}>
      <group ref={group} visible={ready}>
        {children}
      </group>
    </WarmContext.Provider>
  );
}

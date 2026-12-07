import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  PerspectiveCamera,
  PlaneGeometry,
  SRGBColorSpace,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type Camera,
  type Scene,
  type WebGLRenderer,
} from 'three';
import { LAYER, layerMask, SHARED, SHARED_VERSION } from '../shared.ts';

const CACHE_SOURCE_MASK = layerMask(LAYER.environment, LAYER.water);
const MAIN_MASK = layerMask(LAYER.centrepiece, LAYER.lens, LAYER.cached);
const CACHED_MASK = layerMask(LAYER.cached);

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uCached;
  varying vec2 vUv;
  void main() {
    gl_FragColor = vec4(texture2D(uCached, vUv).rgb, 1.0);
    #include <colorspace_fragment>
  }
`;

interface Cache {
  readonly target: WebGLRenderTarget;
  readonly view: PerspectiveCamera;
  readonly buffer: Vector2;
  key: string;
}

/**
 * Low profile: the environment is rendered once into a texture and redrawn
 * as a single full-screen image; only the hologram and glass are drawn each
 * frame. Ambient motion in the environment holds still. Software-rendered
 * devices cannot afford the full-screen environment shaders every frame.
 */
export function StaticEnvironment() {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const cache = useRef<Cache | null>(null);

  const geometry = useMemo(() => new PlaneGeometry(2, 2), []);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
        uniforms: { uCached: SHARED.uCached },
      }),
    [],
  );

  useEffect(() => {
    const target = new WebGLRenderTarget(1, 1);
    target.texture.colorSpace = SRGBColorSpace;
    cache.current = { target, view: new PerspectiveCamera(), buffer: new Vector2(), key: '' };
    return () => {
      cache.current = null;
      target.dispose();
    };
  }, []);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame(() => {
    const current = cache.current;
    if (current) refresh(current, gl, scene, camera);
  });

  useEffect(
    () => () => {
      camera.layers.enableAll();
    },
    [camera],
  );

  return (
    <mesh
      geometry={geometry}
      material={material}
      renderOrder={-100}
      frustumCulled={false}
      layers-mask={CACHED_MASK}
    />
  );
}

function refresh(cache: Cache, gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera) {
  const buffer = gl.getDrawingBufferSize(cache.buffer);
  camera.updateMatrixWorld();
  // Re-render only when the view or the environment content changes.
  const key = `${String(SHARED_VERSION.environment)}:${String(buffer.x)}x${String(buffer.y)}:${camera.matrixWorld.elements.join(',')}:${String(camera.fov)}`;
  if (key !== cache.key) {
    cache.key = key;
    if (cache.target.width !== buffer.x || cache.target.height !== buffer.y)
      cache.target.setSize(buffer.x, buffer.y);
    const view: Camera = cache.view.copy(camera, false);
    view.layers.mask = CACHE_SOURCE_MASK;
    gl.setRenderTarget(cache.target);
    gl.clear();
    gl.render(scene, view);
    gl.setRenderTarget(null);
    SHARED.uCached.value = cache.target.texture;
  }
  camera.layers.mask = MAIN_MASK;
}

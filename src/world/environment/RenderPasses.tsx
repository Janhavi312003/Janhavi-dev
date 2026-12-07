import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import {
  HalfFloatType,
  Matrix4,
  PerspectiveCamera,
  Plane,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type Camera,
  type Scene,
  type WebGLRenderer,
} from 'three';
import { WATER_LEVEL, type EnvironmentSettings } from '../../config/environment.ts';
import { LAYER, layerMask, SHARED } from '../shared.ts';

const REFLECTION_MASK = layerMask(LAYER.environment, LAYER.centrepiece);
const REFRACTION_MASK = layerMask(LAYER.environment, LAYER.water);

const BIAS = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const UP = new Vector3(0, 1, 0);

/**
 * Mirrors `camera` in the water plane (y = WATER_LEVEL), writes the matrix that
 * maps world positions to reflection-texture coordinates, and clips the
 * mirror camera's near plane to the water surface (oblique projection, as in
 * three's Reflector, Lengyel's method).
 */
function updateMirror(
  camera: PerspectiveCamera,
  mirror: PerspectiveCamera,
  textureMatrix: Matrix4,
) {
  const scratch = updateMirror.scratch;
  const cameraPosition = scratch.a.setFromMatrixPosition(camera.matrixWorld);
  const forward = scratch.b.set(0, 0, -1).transformDirection(camera.matrixWorld);
  const reflect = (v: Vector3) => v.set(v.x, 2 * WATER_LEVEL - v.y, v.z);

  const lookTarget = scratch.c.copy(cameraPosition).add(forward);
  mirror.position.copy(cameraPosition);
  reflect(mirror.position);
  reflect(lookTarget);
  mirror.up.set(0, 1, 0).transformDirection(camera.matrixWorld).reflect(UP);
  mirror.lookAt(lookTarget);
  mirror.updateMatrixWorld();
  mirror.projectionMatrix.copy(camera.projectionMatrix);

  textureMatrix.copy(BIAS).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);

  // Oblique near plane at the water surface: nothing below the water is drawn.
  const plane = scratch.plane.setFromNormalAndCoplanarPoint(UP, scratch.d.set(0, WATER_LEVEL, 0));
  plane.applyMatrix4(mirror.matrixWorldInverse);
  const clip = scratch.clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
  const e = mirror.projectionMatrix.elements;
  const q = scratch.q.set(
    (Math.sign(clip.x) + e[8]) / e[0],
    (Math.sign(clip.y) + e[9]) / e[5],
    -1,
    (1 + e[10]) / e[14],
  );
  clip.multiplyScalar(2 / clip.dot(q));
  e[2] = clip.x;
  e[6] = clip.y;
  e[10] = clip.z + 1 - 0.003;
  e[14] = clip.w;
  mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
}
updateMirror.scratch = {
  a: new Vector3(),
  b: new Vector3(),
  c: new Vector3(),
  d: new Vector3(),
  plane: new Plane(),
  clip: new Vector4(),
  q: new Vector4(),
};

interface Passes {
  readonly reflection: WebGLRenderTarget;
  readonly refraction: WebGLRenderTarget;
  readonly mirror: PerspectiveCamera;
  readonly behind: PerspectiveCamera;
  readonly buffer: Vector2;
}

function createPasses(): Passes {
  const mirror = new PerspectiveCamera();
  mirror.layers.mask = REFLECTION_MASK;
  const behind = new PerspectiveCamera();
  return {
    reflection: new WebGLRenderTarget(1, 1, { type: HalfFloatType }),
    refraction: new WebGLRenderTarget(1, 1, { type: HalfFloatType }),
    mirror,
    behind,
    buffer: new Vector2(),
  };
}

function renderPasses(
  passes: Passes,
  gl: WebGLRenderer,
  scene: Scene,
  camera: PerspectiveCamera,
  settings: EnvironmentSettings,
) {
  const buffer = gl.getDrawingBufferSize(passes.buffer);
  SHARED.uResolution.value.copy(buffer);
  camera.updateMatrixWorld();

  const render = (target: WebGLRenderTarget, view: Camera, scale: number) => {
    fit(target, buffer, scale);
    SHARED.uPassScale.value = target.height / Math.max(1, buffer.y);
    gl.setRenderTarget(target);
    gl.clear();
    gl.render(scene, view);
  };

  if (settings.reflection) {
    updateMirror(camera, passes.mirror, SHARED.uReflectionMatrix.value);
    render(passes.reflection, passes.mirror, settings.reflectionScale);
    // Bound here as well, so the texture is live even if the target was just created.
    SHARED.uReflection.value = passes.reflection.texture;
  }
  if (settings.refraction) {
    passes.behind.copy(camera, false);
    passes.behind.layers.mask = REFRACTION_MASK;
    render(passes.refraction, passes.behind, settings.refractionScale);
    SHARED.uRefraction.value = passes.refraction.texture;
  }
  gl.setRenderTarget(null);
  SHARED.uPassScale.value = 1;
}

function fit(target: WebGLRenderTarget, buffer: Vector2, scale: number) {
  const width = Math.max(1, Math.round(buffer.x * scale));
  const height = Math.max(1, Math.round(buffer.y * scale));
  if (target.width !== width || target.height !== height) target.setSize(width, height);
}

/**
 * The extra passes the water and glass need, rendered into reduced-size
 * targets before the main frame:
 * - reflection: the scene seen from the camera mirrored in the water;
 * - refraction: the scene behind the sphere, without the sphere and hologram.
 * Lower profiles turn either off; the shaders then use cheap approximations.
 */
export function RenderPasses({ settings }: { readonly settings: EnvironmentSettings }) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera) as PerspectiveCamera;

  const passes = useRef<Passes | null>(null);

  useEffect(() => {
    const created = createPasses();
    passes.current = created;
    return () => {
      passes.current = null;
      created.reflection.dispose();
      created.refraction.dispose();
    };
  }, []);

  useEffect(() => {
    const current = passes.current;
    SHARED.uReflection.value = settings.reflection && current ? current.reflection.texture : null;
    SHARED.uReflectionStrength.value = settings.reflection ? 1 : 0;
    SHARED.uRefraction.value = settings.refraction && current ? current.refraction.texture : null;
    SHARED.uRefractionStrength.value = settings.refraction ? 1 : 0;
  }, [settings.reflection, settings.refraction]);

  useFrame(() => {
    const current = passes.current;
    if (current) renderPasses(current, gl, scene, camera, settings);
  });

  return null;
}

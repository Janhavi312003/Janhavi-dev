import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial, type Camera } from 'three';
import { PALETTE } from '../config/palette.ts';
import { addLight } from '../world/blending.ts';
import { SHARED } from '../world/shared.ts';
import { random } from './places/materials.ts';
import { travel } from './journey.ts';

/**
 * Travel motes (owner request): small glowing crystal beads that stream past
 * while the camera travels, from scroll, touch, keys or direct navigation.
 * They live in camera space, move at the camera's own speed, and fade out
 * when it comes to rest. Off under reduced motion (no travel happens there).
 */

const COUNT = 240;
/** Camera-space volume: wide, a little taller than the view, ahead of the lens. */
const SPREAD_X = 4.2;
const SPREAD_Y = 2.6;
const NEAR = -0.6;
const FAR = -16;
/** World units the motes move per stop of camera travel. */
const STREAM = 11;

interface Motes {
  readonly points: Points;
  readonly positions: Float32Array;
  readonly attribute: BufferAttribute;
  readonly material: ShaderMaterial;
  intensity: number;
}

function createMotes(): Motes {
  const rand = random(211);
  const positions = new Float32Array(COUNT * 3);
  const seeds = new Float32Array(COUNT * 2);
  for (let i = 0; i < COUNT; i += 1) {
    positions.set(
      [(rand() - 0.5) * 2 * SPREAD_X, (rand() - 0.5) * 2 * SPREAD_Y, FAR + rand() * (NEAR - FAR)],
      i * 3,
    );
    // Size (world units) and twinkle phase. Most are tiny; a few are larger beads.
    const size = rand() < 0.12 ? 0.05 + rand() * 0.04 : 0.014 + rand() * 0.022;
    seeds.set([size, rand() * 6.283], i * 2);
  }
  const geometry = new BufferGeometry();
  const attribute = new BufferAttribute(positions, 3);
  geometry.setAttribute('position', attribute);
  geometry.setAttribute('aSeed', new BufferAttribute(seeds, 2));

  const material = addLight(
    new ShaderMaterial({
      vertexShader: /* glsl */ `
        uniform float uPointScale;
        uniform float uPassScale;
        uniform float uTime;
        uniform float uIntensity;
        attribute vec2 aSeed;
        varying float vAlpha;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float depth = -mv.z;
          // Grow slightly while streaming fast, like a bead catching the light.
          float size = aSeed.x * (1.0 + uIntensity * 0.6);
          gl_PointSize = max(size * uPointScale * uPassScale / max(depth, 0.1), 1.0);
          float twinkle = 0.7 + 0.3 * sin(uTime * 3.0 + aSeed.y);
          // Fade in from the far end and out right at the lens.
          float fade = smoothstep(${(-FAR).toFixed(1)}, ${(-FAR * 0.55).toFixed(1)}, depth) * smoothstep(0.6, 1.6, depth);
          vAlpha = uIntensity * twinkle * fade;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uCore;
        uniform vec3 uGlow;
        varying float vAlpha;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          float d = length(p) * 2.0;
          if (d > 1.0) discard;
          // A crystal bead: a hard bright core, a soft glow, and a faint
          // four-point glint.
          float core = smoothstep(0.32, 0.0, d);
          float glow = exp(-d * d * 4.0) * 0.55;
          float glint = (exp(-abs(p.x) * 40.0) + exp(-abs(p.y) * 40.0)) * (1.0 - d) * 0.25;
          vec3 col = uCore * core + uGlow * (glow + glint);
          gl_FragColor = vec4(col * vAlpha, 1.0);
          #include <colorspace_fragment>
        }
      `,
      uniforms: {
        uPointScale: SHARED.uPointScale,
        uPassScale: SHARED.uPassScale,
        uTime: SHARED.uTime,
        uIntensity: { value: 0 },
        uCore: { value: new Color(PALETTE.whiteMist) },
        uGlow: { value: new Color(PALETTE.cyan) },
      },
    }),
  );

  const points = new Points(geometry, material);
  points.frustumCulled = false;
  points.matrixAutoUpdate = false;
  points.renderOrder = 5;
  return { points, positions, attribute, material, intensity: 0 };
}

/** Moves the stream and follows the camera. Mutable three.js state, outside React. */
function step(motes: Motes, camera: Camera, dt: number): boolean {
  const velocity = travel.velocity;
  const speed = Math.abs(velocity);
  // Fast to appear, slower to settle, so a stop feels like drifting to rest.
  const goal = Math.min(1, speed * 1.4);
  const rate = goal > motes.intensity ? 6 : 1.8;
  motes.intensity += (goal - motes.intensity) * (1 - Math.exp(-rate * dt));
  if (motes.intensity < 0.002 && speed === 0) {
    motes.intensity = 0;
    motes.points.visible = false;
    return false;
  }
  motes.points.visible = true;

  // Forward travel streams the motes toward the lens; backward, away from it.
  const dz = velocity * STREAM * dt;
  const span = NEAR - FAR;
  const p = motes.positions;
  for (let i = 0; i < COUNT; i += 1) {
    let z = (p[i * 3 + 2] ?? FAR) + dz;
    if (z > NEAR) z -= span;
    else if (z < FAR) z += span;
    p[i * 3 + 2] = z;
  }
  motes.attribute.needsUpdate = true;

  // The camera moved this frame; its world matrix is otherwise only updated at render.
  camera.updateMatrixWorld();
  motes.points.matrix.copy(camera.matrixWorld);
  motes.points.matrixWorld.copy(camera.matrixWorld);
  const uniform = motes.material.uniforms['uIntensity'];
  if (uniform) uniform.value = motes.intensity;
  return true;
}

export function TravelMotes() {
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  const motes = useMemo(() => createMotes(), []);

  useFrame((_, delta) => {
    // Keep drawing while the stream fades out, even on an on-demand loop.
    if (step(motes, camera, Math.min(delta, 0.1))) invalidate();
  });

  useEffect(
    () => () => {
      motes.points.geometry.dispose();
      motes.material.dispose();
    },
    [motes],
  );

  return <primitive object={motes.points} />;
}

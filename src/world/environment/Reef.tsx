import { useEffect, useMemo } from 'react';
import {
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { WATER_LEVEL } from '../../config/environment.ts';
import { SHARED } from '../shared.ts';
import { glslCommon } from './glsl.ts';

/**
 * Reef growth (P3, owner reference "Sunlit Underwater Reef Canyon"): tall
 * kelp, sea-grass patches and anemone tufts that sway in the current, and
 * branching coral in violet, pink and peach. Two instanced draws in all.
 * Placed along the sides of the journey, clear of the camera path, the
 * sphere and the space behind the Home text.
 */

type Range = readonly [number, number];
interface Patch {
  readonly x: number;
  readonly z: number;
  readonly spread: number;
  readonly count: number;
  readonly height: Range;
  readonly width: Range;
  readonly tints: readonly string[];
}

const KELP = ['#4e8a3e', '#6f9c45', '#3d7556', '#86a64c'] as const;
const GRASS = ['#5f9b52', '#4b8a5c', '#7aa65a'] as const;
const ANEMONE = ['#ecc9a2', '#f0b993', '#e7d3b5'] as const;
const CORAL = ['#8e5bc9', '#b65aa6', '#e07fa6', '#e89f7c', '#a463d6'] as const;

const kelp = (x: number, z: number): Patch => ({
  x,
  z,
  spread: 0.9,
  count: 9,
  height: [1.6, 3.6],
  width: [0.12, 0.2],
  tints: KELP,
});
const grass = (x: number, z: number): Patch => ({
  x,
  z,
  spread: 1.1,
  count: 22,
  height: [0.22, 0.6],
  width: [0.04, 0.07],
  tints: GRASS,
});
const anemone = (x: number, z: number): Patch => ({
  x,
  z,
  spread: 0.22,
  count: 26,
  height: [0.16, 0.32],
  width: [0.025, 0.04],
  tints: ANEMONE,
});

const PATCHES: readonly Patch[] = [
  kelp(4.2, -3),
  kelp(5.6, -7),
  kelp(-5.6, -7.5),
  kelp(-4.4, -13),
  kelp(4.6, -17),
  kelp(-4.8, -22),
  kelp(4.8, -26),
  kelp(-4.6, -31),
  kelp(5, -36),
  kelp(-3.8, -40),
  grass(2.8, -1.4),
  grass(-3.4, -4.5),
  grass(3, -10),
  grass(-2.8, -18),
  grass(2.6, -23.5),
  grass(-2.6, -28),
  grass(3.2, -33),
  grass(-3, -38),
  anemone(3.4, -2.2),
  anemone(-3.8, -11),
  anemone(3.6, -19.5),
  anemone(-3.2, -26.5),
  anemone(3, -37),
];

/** Coral heads [x, z, scale]. */
const CORALS: readonly (readonly [number, number, number])[] = [
  [3, -2.8, 0.9],
  [3.8, -5.2, 1.1],
  [5.6, -1, 0.8],
  [-4.4, -6, 1.2],
  [-3, -9.5, 0.9],
  [4.2, -14, 1.1],
  [-3.6, -19, 1],
  [3.2, -24, 0.9],
  [-3.4, -29.5, 1.2],
  [4, -31.8, 1],
  [-2.6, -36.5, 0.9],
  [2.6, -40.5, 1.1],
  [-5, -24.5, 1.3],
  [5.4, -21, 1.2],
];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const between = (random: () => number, [low, high]: Range) => low + random() * (high - low);

// ---------------------------------------------------------------- blades

const bladeVertex = /* glsl */ `
  attribute float aSeed;
  attribute vec3 aTint;
  uniform float uTime;
  varying vec3 vWorld;
  varying vec3 vTint;
  varying vec2 vUv;
  void main() {
    vec3 p = position;
    float y = uv.y;
    // Tapers toward the tip and twists a little, so blades never look flat.
    p.x *= 1.0 - y * 0.7;
    float twist = (aSeed - 0.5) * 1.4 * y;
    p.xz = mat2(cos(twist), -sin(twist), sin(twist), cos(twist)) * p.xz;
    vec4 world = modelMatrix * instanceMatrix * vec4(p, 1.0);
    // Sway in the current: more toward the tip, in proportion to height.
    float height = length(instanceMatrix[1].xyz);
    float bend = pow(y, 1.6) * height;
    world.x += sin(uTime * 0.7 + aSeed * 12.0 + world.z * 0.3) * 0.11 * bend;
    world.z += sin(uTime * 0.5 + aSeed * 7.0 + world.x * 0.2) * 0.06 * bend;
    vWorld = world.xyz;
    vTint = aTint;
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const bladeFragment = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vTint;
  varying vec2 vUv;
  ${glslCommon}
  void main() {
    float y = vUv.y;
    vec3 v = normalize(cameraPosition - vWorld);
    // Darker at the root, lit toward the tip.
    vec3 col = vTint * (0.28 + 0.6 * y);
    // Light passing through the blade when it stands against the sun.
    float through = pow(max(dot(-v, SUN_DIR), 0.0), 3.0);
    col += vTint * through * 0.5 + R_SUN * 0.1 * y;
    // A faint midrib.
    col *= 0.86 + 0.28 * (1.0 - smoothstep(0.0, 0.1, abs(vUv.x - 0.5)));
    gl_FragColor = vec4(applyHaze(col, vWorld), 1.0);
    #include <colorspace_fragment>
  }
`;

function buildBlades(): InstancedMesh {
  const random = mulberry32(31);
  const geometry = new PlaneGeometry(1, 1, 1, 8);
  geometry.translate(0, 0.5, 0);
  const total = PATCHES.reduce((sum, patch) => sum + patch.count, 0);
  const material = new ShaderMaterial({
    vertexShader: bladeVertex,
    fragmentShader: bladeFragment,
    side: DoubleSide,
    uniforms: { uTime: SHARED.uTime },
  });
  const mesh = new InstancedMesh(geometry, material, total);
  const seeds = new Float32Array(total);
  const tints = new Float32Array(total * 3);
  const matrix = new Matrix4();
  const rotation = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const colour = new Color();
  let i = 0;
  for (const patch of PATCHES) {
    for (let k = 0; k < patch.count; k += 1) {
      const angle = random() * Math.PI * 2;
      const r = Math.sqrt(random()) * patch.spread;
      const position = new Vector3(
        patch.x + Math.cos(angle) * r,
        WATER_LEVEL - 0.02,
        patch.z + Math.sin(angle) * r,
      );
      rotation.setFromAxisAngle(up, random() * Math.PI);
      const height = between(random, patch.height);
      matrix.compose(position, rotation, new Vector3(between(random, patch.width), height, 1));
      mesh.setMatrixAt(i, matrix);
      seeds[i] = random();
      colour.set(patch.tints[Math.floor(random() * patch.tints.length)] ?? '#4e8a3e');
      colour.toArray(tints, i * 3);
      i += 1;
    }
  }
  geometry.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 1));
  geometry.setAttribute('aTint', new InstancedBufferAttribute(tints, 3));
  mesh.frustumCulled = false;
  return mesh;
}

// ---------------------------------------------------------------- coral

/** One branching coral: a few levels of tapering branches, merged. */
function coralGeometry(seed: number): BufferGeometry {
  const random = mulberry32(seed);
  const parts: BufferGeometry[] = [];
  const up = new Vector3(0, 1, 0);
  const grow = (start: Vector3, direction: Vector3, length: number, radius: number, depth: number) => {
    const piece = new CylinderGeometry(radius * 0.72, radius, length, 6, 1, true);
    piece.translate(0, length / 2, 0);
    piece.applyQuaternion(new Quaternion().setFromUnitVectors(up, direction));
    piece.translate(start.x, start.y, start.z);
    parts.push(piece);
    const end = start.clone().addScaledVector(direction, length);
    if (depth === 0) {
      // A rounded tip.
      const tip = new CylinderGeometry(0, radius * 0.72, radius * 1.6, 6, 1, true);
      tip.translate(0, radius * 0.8, 0);
      tip.applyQuaternion(new Quaternion().setFromUnitVectors(up, direction));
      tip.translate(end.x, end.y, end.z);
      parts.push(tip);
      return;
    }
    const children = 2 + (random() < 0.5 ? 1 : 0);
    for (let c = 0; c < children; c += 1) {
      const spin = (c / children) * Math.PI * 2 + random() * 1.2;
      const lean = 0.35 + random() * 0.4;
      const side = new Vector3(Math.cos(spin), 0, Math.sin(spin));
      const next = direction.clone().multiplyScalar(Math.cos(lean)).addScaledVector(side, Math.sin(lean));
      next.y = Math.max(next.y, 0.35);
      grow(end, next.normalize(), length * (0.68 + random() * 0.12), radius * 0.68, depth - 1);
    }
  };
  grow(new Vector3(0, -0.05, 0), up.clone(), 0.32, 0.07, 3);
  const merged = mergeGeometries(parts.map((part) => part.toNonIndexed()));
  for (const part of parts) part.dispose();
  return merged;
}

const coralVertex = /* glsl */ `
  attribute vec3 aTint;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vTint;
  varying float vHeight;
  void main() {
    mat4 m = modelMatrix * instanceMatrix;
    vec4 world = m * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(m) * normal);
    vTint = aTint;
    vHeight = position.y;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const coralFragment = /* glsl */ `
  uniform float uTime;
  uniform float uCaustics;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vTint;
  varying float vHeight;
  ${glslCommon}
  void main() {
    vec3 n = normalize(vNormal);
    if (!gl_FrontFacing) n = -n;
    vec3 v = normalize(cameraPosition - vWorld);
    // Deeper colour at the base, paler sunlit tips.
    float tip = smoothstep(0.1, 0.9, vHeight);
    vec3 col = vTint * (0.32 + 0.4 * tip);
    col += vTint * sunlit(n) * 0.45 + R_SUN * sunlit(n) * tip * 0.08;
    col += R_HORIZON * 0.08;
    col += R_SHALLOW * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.12;
    if (uCaustics > 0.0) {
      col += R_SUN * caustics(vWorld.xz * 1.4 + vWorld.y, uTime * 1.3) * max(n.y, 0.0) * 0.25 * uCaustics;
    }
    gl_FragColor = vec4(applyHaze(col, vWorld), 1.0);
    #include <colorspace_fragment>
  }
`;

function buildCoral(): InstancedMesh {
  const random = mulberry32(57);
  const geometry = coralGeometry(19);
  const material = new ShaderMaterial({
    vertexShader: coralVertex,
    fragmentShader: coralFragment,
    side: DoubleSide,
    uniforms: { uTime: SHARED.uTime, uCaustics: SHARED.uCaustics },
  });
  // Each head is two or three corals grown together.
  const perHead = 3;
  const total = CORALS.length * perHead;
  const mesh = new InstancedMesh(geometry, material, total);
  const tints = new Float32Array(total * 3);
  const matrix = new Matrix4();
  const rotation = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const colour = new Color();
  let i = 0;
  for (const [x, z, scale] of CORALS) {
    for (let k = 0; k < perHead; k += 1) {
      const angle = random() * Math.PI * 2;
      const r = k === 0 ? 0 : 0.25 + random() * 0.25;
      rotation.setFromAxisAngle(up, random() * Math.PI * 2);
      const s = scale * (k === 0 ? 1 : 0.6 + random() * 0.3);
      matrix.compose(
        new Vector3(x + Math.cos(angle) * r, WATER_LEVEL, z + Math.sin(angle) * r),
        rotation,
        new Vector3(s, s * (0.9 + random() * 0.3), s),
      );
      mesh.setMatrixAt(i, matrix);
      colour.set(CORAL[Math.floor(random() * CORAL.length)] ?? '#8e5bc9');
      colour.toArray(tints, i * 3);
      i += 1;
    }
  }
  geometry.setAttribute('aTint', new InstancedBufferAttribute(tints, 3));
  mesh.frustumCulled = false;
  return mesh;
}

export function Reef() {
  const blades = useMemo(buildBlades, []);
  const coral = useMemo(buildCoral, []);
  useEffect(
    () => () => {
      for (const mesh of [blades, coral]) {
        mesh.geometry.dispose();
        (mesh.material as ShaderMaterial).dispose();
        mesh.dispose();
      }
    },
    [blades, coral],
  );
  return (
    <>
      <primitive object={blades} />
      <primitive object={coral} />
    </>
  );
}

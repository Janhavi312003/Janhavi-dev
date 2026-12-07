import { useEffect, useMemo } from 'react';
import {
  CylinderGeometry,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import { WATER_LEVEL } from '../../config/environment.ts';
import { addLight } from '../blending.ts';
import { SHARED } from '../shared.ts';
import { glslCommon, SUN_DIRECTION, SURFACE_Y } from './glsl.ts';

const vertexShader = /* glsl */ `
  attribute float aSeed;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying float vSeed;
  void main() {
    mat4 m = modelMatrix * instanceMatrix;
    vec4 world = m * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(m) * normal);
    vUv = uv;
    vSeed = aSeed;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec2 vUv;
  varying float vSeed;
  ${glslCommon}
  void main() {
    vec3 v = normalize(cameraPosition - vWorld);
    // Side-on faces are the beam's edges: fade them so it reads as volume.
    float body = pow(abs(dot(normalize(vNormal), v)), 2.4);
    float h = vUv.y;
    // Fades in under the surface and out before the sand.
    float fade = smoothstep(0.0, 0.35, h) * (1.0 - smoothstep(0.88, 1.0, h));
    // Slow streaks drifting down the beam, and a slow swell in brightness.
    float streak = 0.5 + 0.5 * noise2(vec2(vUv.x * 14.0 + vSeed * 9.0, h * 1.5 - uTime * 0.03));
    float swell = 0.6 + 0.4 * sin(uTime * (0.18 + vSeed * 0.12) + vSeed * 30.0);
    // Distant beams soften into the water.
    float far = exp(-length(cameraPosition - vWorld) * 0.035);
    vec3 col = mix(R_SURFACE, R_SUN, h) * body * fade * streak * swell * far * uIntensity;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

/**
 * Where each beam reaches the sand [x, z], and its width. Spread along the
 * journey (Home at z = 0 to Contact near z = -41), kept off the sphere.
 */
const RAYS: readonly (readonly [number, number, number])[] = [
  [-2.6, -2.5, 1.0],
  [2.4, -4.5, 1.3],
  [-0.6, -8.5, 0.8],
  [3.6, -12, 1.1],
  [-3.2, -16, 1.2],
  [1.8, -21, 0.9],
  [-1.6, -25.5, 1.3],
  [3.4, -30, 1.0],
  [-2.8, -35, 1.1],
  [1.2, -39, 1.4],
  [-6.5, -10, 1.6],
  [7, -20, 1.8],
];

/**
 * Sun rays (P3): soft beams slanting down from the sunlit surface to the
 * sand, one instanced draw. They replace the single cave light shaft.
 */
export function SunRays() {
  const mesh = useMemo(() => {
    const sun = new Vector3(...SUN_DIRECTION);
    const length = (SURFACE_Y - WATER_LEVEL) / sun.y;
    const geometry = new CylinderGeometry(0.55, 1.15, length, 32, 1, true);
    const material = addLight(
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        side: DoubleSide,
        uniforms: { uTime: SHARED.uTime, uIntensity: { value: 0.06 } },
      }),
    );
    const instanced = new InstancedMesh(geometry, material, RAYS.length);
    const tilt = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), sun);
    const matrix = new Matrix4();
    const seeds = new Float32Array(RAYS.length);
    RAYS.forEach(([x, z, width], index) => {
      const base = new Vector3(x, WATER_LEVEL, z);
      const centre = base.addScaledVector(sun, length / 2);
      matrix.compose(centre, tilt, new Vector3(width, 1, width));
      instanced.setMatrixAt(index, matrix);
      seeds[index] = (index * 0.618) % 1;
    });
    geometry.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 1));
    instanced.frustumCulled = false;
    instanced.renderOrder = -6;
    return instanced;
  }, []);
  useEffect(
    () => () => {
      mesh.geometry.dispose();
      (mesh.material as ShaderMaterial).dispose();
      mesh.dispose();
    },
    [mesh],
  );
  return <primitive object={mesh} />;
}

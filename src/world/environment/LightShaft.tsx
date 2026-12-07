import { useEffect, useMemo } from 'react';
import { CylinderGeometry, DoubleSide, ShaderMaterial } from 'three';
import { WATER_LEVEL } from '../../config/environment.ts';
import { addLight } from '../blending.ts';
import { SHARED } from '../shared.ts';
import { glslCommon, SHAFT } from './glsl.ts';

const vertexShader = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec2 vUv;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec2 vUv;
  ${glslCommon}
  void main() {
    vec3 v = normalize(cameraPosition - vWorld);
    // Faces seen side-on are the cone's edges: fade them so it reads as volume.
    float facing = abs(dot(normalize(vNormal), v));
    float body = pow(facing, 2.6);
    float h = vUv.y;
    float fade = smoothstep(WATER_LEVEL, WATER_LEVEL + 2.2, vWorld.y) * (1.0 - smoothstep(0.82, 1.0, h));
    // Slow, soft streaks drifting through the beam.
    float streak = 0.55 + 0.45 * noise2(vec2(vUv.x * 16.0 + uTime * 0.04, h * 1.2 - uTime * 0.025));
    // Brightest where it enters; it thins out toward the water.
    float falloff = mix(0.3, 1.0, h * h);
    vec3 col = mix(C_TEAL, C_AQUA, h * 0.8) * body * fade * streak * falloff * uIntensity;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

function shaftMaterial(intensity: number): ShaderMaterial {
  return addLight(
    new ShaderMaterial({
      vertexShader,
      fragmentShader,
      side: DoubleSide,
      uniforms: { uTime: SHARED.uTime, uIntensity: { value: intensity } },
    }),
  );
}

/**
 * The one primary overhead volumetric light shaft (DESIGN_SYSTEM §2): two
 * nested soft cones entering from above, just behind the sphere.
 */
export function LightShaft() {
  const height = SHAFT.top - WATER_LEVEL;
  const outer = useMemo(() => new CylinderGeometry(0.8, 3.1, height, 48, 1, true), [height]);
  const inner = useMemo(() => new CylinderGeometry(0.32, 1.5, height, 40, 1, true), [height]);
  const outerMaterial = useMemo(() => shaftMaterial(0.03), []);
  const innerMaterial = useMemo(() => shaftMaterial(0.04), []);
  useEffect(
    () => () => {
      outer.dispose();
      inner.dispose();
      outerMaterial.dispose();
      innerMaterial.dispose();
    },
    [outer, inner, outerMaterial, innerMaterial],
  );
  const position: [number, number, number] = [SHAFT.x, WATER_LEVEL + height / 2, SHAFT.z];
  return (
    <group position={position}>
      <mesh geometry={outer} material={outerMaterial} renderOrder={-6} />
      <mesh geometry={inner} material={innerMaterial} renderOrder={-6} />
    </group>
  );
}

import { useEffect, useMemo } from 'react';
import { PlaneGeometry, ShaderMaterial } from 'three';
import { HAZE_LAYERS, WATER_LEVEL } from '../../config/environment.ts';
import { addLight } from '../blending.ts';
import { SHARED } from '../shared.ts';
import { glslCommon } from './glsl.ts';

const vertexShader = /* glsl */ `
  varying vec3 vWorld;
  varying vec2 vUv;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uStrength;
  uniform float uSeed;
  varying vec3 vWorld;
  varying vec2 vUv;
  ${glslCommon}
  void main() {
    // Strongest just above the water, fading to nothing at the surface so
    // the plane never shows a hard line where it meets the water.
    float low = exp(-max(vWorld.y - WATER_LEVEL, 0.0) / 1.9) * smoothstep(WATER_LEVEL, WATER_LEVEL + 0.9, vWorld.y);
    vec2 q = vec2(vWorld.x * 0.16 + uTime * 0.018 + uSeed, vWorld.y * 0.32);
    float n = noise2(q) * 0.65 + noise2(q * 2.3 - uTime * 0.012) * 0.35;
    float edges = smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x))
      * (1.0 - smoothstep(0.55, 1.0, vUv.y));
    vec3 col = mix(C_BLUE, C_TEAL, n) * low * (0.35 + n) * edges * uStrength;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

/** Depth, width and strength of each drifting haze layer (near to far). */
const LAYERS: readonly (readonly [number, number, number])[] = [
  [-5.5, 44, 0.05],
  [-11, 64, 0.06],
  [-18, 90, 0.07],
];

/** Blue underwater haze drifting low over the water in a few depth layers. */
export function Haze({ layers }: { readonly layers: number }) {
  const planes = useMemo(
    () =>
      LAYERS.slice(0, HAZE_LAYERS).map(([z, width, strength], index) => ({
        z,
        geometry: new PlaneGeometry(width, 11),
        material: addLight(
          new ShaderMaterial({
            vertexShader,
            fragmentShader,
            uniforms: {
              uTime: SHARED.uTime,
              uStrength: { value: strength },
              uSeed: { value: index * 17.3 },
            },
          }),
        ),
      })),
    [],
  );
  useEffect(
    () => () => {
      for (const plane of planes) {
        plane.geometry.dispose();
        plane.material.dispose();
      }
    },
    [planes],
  );
  // Lower profiles keep the farthest layers: they carry most of the depth.
  const visibleFrom = planes.length - layers;
  return (
    <group>
      {planes.map((plane, index) => (
        <mesh
          key={plane.z}
          geometry={plane.geometry}
          material={plane.material}
          position={[0, WATER_LEVEL + 3.5, plane.z]}
          renderOrder={-7}
          visible={index >= visibleFrom}
        />
      ))}
    </group>
  );
}

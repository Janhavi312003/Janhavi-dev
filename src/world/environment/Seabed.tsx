import { useEffect, useMemo } from 'react';
import { PlaneGeometry, ShaderMaterial } from 'three';
import { WATER_LEVEL } from '../../config/environment.ts';
import { LAYER, layerMask, SHARED } from '../shared.ts';
import { glslCommon } from './glsl.ts';

const vertexShader = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uCaustics;
  varying vec3 vWorld;
  ${glslCommon}

  void main() {
    vec2 p = vWorld.xz;
    float dist = length(cameraPosition - vWorld);

    // Sand ripples: long, gently warped ridges, with fine grain up close.
    // Both fade with distance, so the far floor never shimmers.
    float warp = noise2(p * 0.32) * 2.4;
    float ridge = sin(p.x * 2.9 + p.y * 1.2 + warp * 2.2) * 0.5 + 0.5;
    float grain = noise2(p * 9.0);
    float detail = 1.0 - smoothstep(5.0, 24.0, dist);
    float shade = mix(0.86, mix(0.74, 1.0, ridge) * mix(0.92, 1.04, grain), detail);
    vec3 col = mix(R_SAND_SHADE, R_SAND, shade) * 0.6;

    // Darker patches: weed and pebbles scattered over the sand.
    float patches = smoothstep(0.58, 0.82, noise2(p * 0.21 + 3.1));
    col = mix(col, R_SAND_SHADE * 0.42, patches * 0.5);

    // Caustics: the sun's light focused by the surface, drifting over the sand.
    if (uCaustics > 0.0) {
      float c = caustics(p * 0.85, uTime * 1.3) + 0.55 * caustics(p * 1.6 + 4.0, uTime * 1.8);
      col += R_SUN * c * 0.5 * uCaustics * (1.0 - smoothstep(10.0, 32.0, dist));
    } else {
      col += R_SUN * 0.05;
    }

    // The hologram's light pooling on the sand under the sphere.
    col += C_CYAN * exp(-dot(p, p) / 2.4) * 0.09;

    gl_FragColor = vec4(applyHaze(col, vWorld), 1.0);
    #include <colorspace_fragment>
  }
`;

const SEABED_MASK = layerMask(LAYER.water);

/**
 * The sunlit sand floor of the reef (P3): ripples, scattered patches and
 * drifting caustics. It replaces the dark reflective water, so the costly
 * reflection pass is no longer drawn. It keeps the water layer, so the glass
 * still refracts it.
 */
export function Seabed() {
  const geometry = useMemo(() => {
    const g = new PlaneGeometry(200, 200, 1, 1);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: { uTime: SHARED.uTime, uCaustics: SHARED.uCaustics },
      }),
    [],
  );
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  return (
    <mesh
      geometry={geometry}
      material={material}
      position={[0, WATER_LEVEL, 0]}
      layers-mask={SEABED_MASK}
      frustumCulled={false}
    />
  );
}

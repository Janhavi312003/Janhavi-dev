import { useEffect, useMemo } from 'react';
import { BackSide, ShaderMaterial, SphereGeometry } from 'three';
import { SHARED } from '../shared.ts';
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
  varying vec3 vWorld;
  ${glslCommon}
  void main() {
    vec3 d = normalize(vWorld - cameraPosition);
    vec3 col = cavernBackdrop(d);
    // The rippling, sunlit surface overhead: bright interference lines that
    // drift slowly, strongest straight up.
    if (d.y > 0.2) {
      vec2 uv = d.xz / d.y * 2.6;
      float a = noise2(uv + vec2(uTime * 0.05, uTime * 0.035));
      float b = noise2(uv * 2.1 - vec2(uTime * 0.06, -uTime * 0.04) + a);
      float lines = pow(1.0 - abs(a + b - 1.0), 7.0);
      col += R_SURFACE * lines * smoothstep(0.2, 0.75, d.y) * 0.4;
    }
    // Dither: dark gradients band without it.
    col += (hash12(gl_FragCoord.xy) - 0.5) * 0.0016;
    gl_FragColor = vec4(max(col, 0.0), 1.0);
    #include <colorspace_fragment>
  }
`;

/**
 * The open water: a large inward-facing dome shaded by view direction, so it
 * matches the haze on nearer objects, with the sunlit surface overhead (P3).
 */
export function Backdrop() {
  const geometry = useMemo(() => new SphereGeometry(80, 48, 24), []);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        side: BackSide,
        depthWrite: false,
        uniforms: { uTime: SHARED.uTime },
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
  return <mesh geometry={geometry} material={material} renderOrder={-10} frustumCulled={false} />;
}

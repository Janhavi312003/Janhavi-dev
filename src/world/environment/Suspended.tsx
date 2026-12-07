import { useEffect, useMemo } from 'react';
import { BufferAttribute, BufferGeometry, ShaderMaterial, Sphere, Vector3 } from 'three';
import { WATER_LEVEL } from '../../config/environment.ts';
import { addLight } from '../blending.ts';
import { SHARED } from '../shared.ts';
import { glslCommon } from './glsl.ts';

const MAX_PARTICLES = 900;
const BOX = { x: 14, height: 9, zNear: 6, zFar: -20 } as const;

const vertexShader = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uPointScale;
  uniform float uPassScale;
  varying float vAlpha;
  ${glslCommon}
  const float BOX_HEIGHT = ${BOX.height.toFixed(1)};

  void main() {
    vec3 p = position;
    // Slow rise with a gentle sway; wraps within the water column.
    float rise = mod(p.y - WATER_LEVEL + uTime * (0.025 + aSeed * 0.04), BOX_HEIGHT);
    p.y = WATER_LEVEL + rise;
    p.x += sin(uTime * 0.11 + aSeed * 20.0) * 0.35;
    p.z += cos(uTime * 0.09 + aSeed * 13.0) * 0.3;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float depth = max(0.001, -mv.z);
    float size = (0.012 + aSeed * aSeed * 0.03) * uPointScale * uPassScale / depth;
    gl_PointSize = max(size, 1.2);

    float ends = smoothstep(0.0, 0.8, rise) * (1.0 - smoothstep(BOX_HEIGHT - 1.2, BOX_HEIGHT, rise));
    // Keep a clear space around the sphere: no drifting droplets around it (DESIGN_SYSTEM §3).
    float clearSphere = smoothstep(1.8, 2.8, length(p));
    float near = smoothstep(1.5, 3.5, depth);
    float far = 1.0 - smoothstep(18.0, 34.0, depth);
    // Sub-pixel points are drawn at a minimum size and dimmed to match.
    float coverage = min(1.0, size / 1.2);
    vAlpha = ends * clearSphere * near * far * coverage * (0.25 + aSeed * 0.4);
  }
`;

const fragmentShader = /* glsl */ `
  varying float vAlpha;
  ${glslCommon}
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = dot(c, c) * 4.0;
    if (d > 1.0) discard;
    vec3 col = C_AQUA * exp(-d * 3.0) * vAlpha;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

/** Fine particles suspended in the water, drifting slowly upward. */
export function Suspended({ count }: { readonly count: number }) {
  const geometry = useMemo(() => {
    let seed = 4242;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const positions = new Float32Array(MAX_PARTICLES * 3);
    const seeds = new Float32Array(MAX_PARTICLES);
    for (let i = 0; i < MAX_PARTICLES; i += 1) {
      positions[i * 3] = (random() * 2 - 1) * BOX.x;
      positions[i * 3 + 1] = WATER_LEVEL + random() * BOX.height;
      positions[i * 3 + 2] = BOX.zFar + random() * (BOX.zNear - BOX.zFar);
      seeds[i] = random();
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(positions, 3));
    g.setAttribute('aSeed', new BufferAttribute(seeds, 1));
    g.boundingSphere = new Sphere(new Vector3(0, WATER_LEVEL, -7), 30);
    return g;
  }, []);
  const material = useMemo(
    () =>
      addLight(
        new ShaderMaterial({
          vertexShader,
          fragmentShader,
          uniforms: {
            uTime: SHARED.uTime,
            uPointScale: SHARED.uPointScale,
            uPassScale: SHARED.uPassScale,
          },
        }),
      ),
    [],
  );
  useEffect(() => {
    geometry.setDrawRange(0, Math.min(count, MAX_PARTICLES));
  }, [geometry, count]);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  return <points geometry={geometry} material={material} renderOrder={-5} frustumCulled={false} />;
}

import { useEffect, useMemo } from 'react';
import { PlaneGeometry, ShaderMaterial } from 'three';
import { WATER_LEVEL } from '../../config/environment.ts';
import { LAYER, layerMask, SHARED } from '../shared.ts';
import { SPHERE_RADIUS } from '../sphere/constants.ts';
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
  uniform sampler2D uReflection;
  uniform mat4 uReflectionMatrix;
  uniform float uReflectionStrength;
  uniform vec2 uResolution;
  varying vec3 vWorld;
  ${glslCommon}
  const float SPHERE_R = ${SPHERE_RADIUS.toFixed(3)};

  void main() {
    vec3 toCamera = cameraPosition - vWorld;
    float dist = length(toCamera);
    vec3 v = toCamera / dist;

    // Calm, slow ripples; they fade with distance so the far water stays still.
    vec2 p = vWorld.xz;
    float t = uTime;
    vec2 slope = vec2(
      sin(p.x * 1.6 + t * 0.55 + sin(p.y * 0.8 + t * 0.21) * 1.4) + 0.5 * sin(p.y * 3.1 - t * 0.7 + p.x * 0.6),
      sin(p.y * 1.9 - t * 0.45 + sin(p.x * 0.7 - t * 0.17) * 1.3) + 0.5 * sin(p.x * 2.7 + t * 0.62 - p.y * 0.4)
    ) * 0.016 * exp(-dist * 0.05);
    vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));

    float fresnel = 0.03 + 0.97 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
    vec3 r = reflect(-v, n);

    // Approximation used without the reflection pass: the backdrop plus an
    // analytic reflection of the glass sphere's light.
    vec3 approx = cavernBackdrop(r);
    float along = dot(-vWorld, r);
    float miss = sqrt(max(dot(vWorld, vWorld) - along * along, 0.0));
    if (along > 0.0) {
      float inside = 1.0 - smoothstep(SPHERE_R * 0.7, SPHERE_R, miss);
      float rim = exp(-pow((miss - SPHERE_R * 0.97) / 0.07, 2.0));
      approx += C_TEAL * inside * 0.18 + C_CYAN * rim * 0.22;
    }

    vec4 projected = uReflectionMatrix * vec4(vWorld, 1.0);
    vec2 uv = projected.xy / projected.w + slope * 0.35;
    // Four taps soften the reduced-size reflection's aliased edges.
    vec2 texel = 1.5 / uResolution;
    vec3 rendered = 0.25 * (
      texture2D(uReflection, uv + vec2(texel.x, texel.y)).rgb +
      texture2D(uReflection, uv + vec2(-texel.x, texel.y)).rgb +
      texture2D(uReflection, uv + vec2(texel.x, -texel.y)).rgb +
      texture2D(uReflection, uv + vec2(-texel.x, -texel.y)).rgb
    );
    vec3 reflected = mix(approx, rendered, uReflectionStrength);

    // Dark water: mostly reflection, a little depth colour.
    vec3 col = C_DEEP * 0.3 + reflected * (0.2 + fresnel * 0.9);

    // The hologram's light pooling faintly on the surface below the sphere.
    col += C_TEAL * exp(-dot(vWorld.xz, vWorld.xz) / 3.5) * 0.04;

    // Lighter haze over water than over rock, so the reflection survives.
    vec3 hazed = applyHaze(col, vWorld);
    // Full haze in the distance, so the far water meets the backdrop without a seam.
    gl_FragColor = vec4(mix(col, hazed, mix(0.7, 1.0, smoothstep(12.0, 40.0, dist))), 1.0);
    #include <colorspace_fragment>
  }
`;

const WATER_MASK = layerMask(LAYER.water);

/** Dark, calm, reflective water (DESIGN_SYSTEM §2). */
export function Water() {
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
        uniforms: {
          uTime: SHARED.uTime,
          uReflection: SHARED.uReflection,
          uReflectionMatrix: SHARED.uReflectionMatrix,
          uReflectionStrength: SHARED.uReflectionStrength,
          uResolution: SHARED.uResolution,
        },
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
      layers-mask={WATER_MASK}
      frustumCulled={false}
    />
  );
}

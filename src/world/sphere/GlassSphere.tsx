import { useEffect, useMemo } from 'react';
import { BackSide, Color, FrontSide, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { PALETTE } from '../../config/palette.ts';
import { addLight } from '../blending.ts';
import { LAYER, layerMask, SHARED } from '../shared.ts';
import { SPHERE_RADIUS } from './constants.ts';

const glassVertexShader = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vPositionWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPositionWorld = world.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const glassFragmentShader = /* glsl */ `
  uniform vec3 uRim;
  uniform vec3 uHighlight;
  uniform vec3 uLightDirection;
  uniform float uSide;        // 1 front surface, -1 inner (back) surface
  uniform float uStrength;    // inner surface is much fainter
  uniform float uSpecular;    // highlights only on the outer surface
  varying vec3 vNormalWorld;
  varying vec3 vPositionWorld;

  void main() {
    vec3 n = normalize(vNormalWorld) * uSide;
    vec3 v = normalize(cameraPosition - vPositionWorld);
    vec3 l = normalize(uLightDirection);
    float facing = clamp(abs(dot(n, v)), 0.0, 1.0);
    float edge = 1.0 - facing;

    // Clear glass (concept image 3): no body colour at all. Small linear
    // values become visible after sRGB encoding, so the Fresnel edge uses a
    // steep power: face-on the glass adds nothing, only the silhouette glows.
    float rim = pow(edge, 9.0) * 0.55;
    // A crisp glint, and a soft reflection of the overhead opening that
    // slides across the surface as the camera circles.
    float specular = pow(max(dot(n, normalize(l + v)), 0.0), 900.0) * 1.1;
    vec3 r = reflect(-v, n);
    float window = pow(max(dot(r, l), 0.0), 28.0) * (0.04 + 0.16 * pow(edge, 1.5));
    // Faint light on the lower edge, as if lit from below.
    float under = pow(max(-n.y, 0.0), 3.0) * pow(edge, 7.0) * 0.12;

    vec3 colour =
      uRim * (rim + under) +
      uHighlight * (specular + window) * uSpecular;
    gl_FragColor = vec4(colour * uStrength, 1.0);
    #include <colorspace_fragment>
  }
`;

/** Overhead light direction (world space): above, slightly left and forward. */
const LIGHT_DIRECTION = new Vector3(-0.45, 1, 0.55).normalize();

function glassMaterial(side: 1 | -1, strength: number): ShaderMaterial {
  const material = new ShaderMaterial({
    vertexShader: glassVertexShader,
    fragmentShader: glassFragmentShader,
    side: side === 1 ? FrontSide : BackSide,
    uniforms: {
      // A pale aqua edge reads as glass; saturated cyan read as a glowing ball.
      uRim: { value: new Color(PALETTE.softAqua) },
      uHighlight: { value: new Color(PALETTE.whiteMist) },
      uLightDirection: { value: LIGHT_DIRECTION },
      uSide: { value: side },
      uStrength: { value: strength },
      uSpecular: { value: side === 1 ? 1 : 0 },
    },
  });
  return addLight(material);
}

const lensVertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

/**
 * Subtle refraction (DESIGN_SYSTEM §3): toward the rim, the scene behind the
 * sphere is drawn slightly displaced, as a thick glass shell bends it. The
 * centre is left untouched so the hologram stays clear. The scene behind is
 * captured by the refraction pass without the sphere and hologram.
 */
const lensFragmentShader = /* glsl */ `
  uniform sampler2D uRefraction;
  uniform float uRefractionStrength;
  uniform vec2 uResolution;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(cameraPosition - vWorld);
    float edge = 1.0 - max(dot(n, v), 0.0);
    vec3 viewNormal = normalize((viewMatrix * vec4(n, 0.0)).xyz);
    vec2 uv = gl_FragCoord.xy / uResolution;
    vec2 offset = -viewNormal.xy * pow(edge, 2.2) * 0.045;
    vec3 behind = texture2D(uRefraction, uv + offset).rgb;
    float alpha = smoothstep(0.25, 0.9, edge) * uRefractionStrength;
    gl_FragColor = vec4(behind * 0.94, alpha);
    #include <colorspace_fragment>
  }
`;

const CENTREPIECE_MASK = layerMask(LAYER.centrepiece);
const LENS_MASK = layerMask(LAYER.lens);

/**
 * The outer glass sphere (DESIGN_SYSTEM §3): transparent, a restrained cyan
 * rim and a specular highlight from the overhead light. It is stationary —
 * it has no frame callback and never rotates, scales, floats or deforms.
 * Draw order: the refraction lens (when enabled), the inner surface, the
 * hologram, then the outer surface.
 */
export function GlassSphere({ refraction }: { readonly refraction: boolean }) {
  const geometry = useMemo(() => new SphereGeometry(SPHERE_RADIUS, 96, 64), []);
  const inner = useMemo(() => glassMaterial(-1, 0.18), []);
  const outer = useMemo(() => glassMaterial(1, 1), []);
  const lens = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: lensVertexShader,
        fragmentShader: lensFragmentShader,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uRefraction: SHARED.uRefraction,
          uRefractionStrength: SHARED.uRefractionStrength,
          uResolution: SHARED.uResolution,
        },
      }),
    [],
  );

  useEffect(
    () => () => {
      geometry.dispose();
      inner.dispose();
      outer.dispose();
      lens.dispose();
    },
    [geometry, inner, outer, lens],
  );

  return (
    <group>
      <mesh
        geometry={geometry}
        material={lens}
        renderOrder={-1}
        layers-mask={LENS_MASK}
        visible={refraction}
      />
      <mesh geometry={geometry} material={inner} renderOrder={0} layers-mask={CENTREPIECE_MASK} />
      <mesh geometry={geometry} material={outer} renderOrder={2} layers-mask={CENTREPIECE_MASK} />
    </group>
  );
}

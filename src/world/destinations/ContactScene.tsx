import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  type Group,
} from 'three';
import type { HomeLayout } from '../../app/layout/homeLayout.ts';
import { PALETTE } from '../../config/palette.ts';
import { portfolio } from '../../content/portfolio.ts';
import { published } from '../../content/selectors.ts';
import { contactState } from '../../state/contact.ts';
import { navigationState, useNavigationState } from '../../state/navigation.ts';
import { addLight } from '../blending.ts';
import { homePose, nodeWorld, type Vec3 } from '../camera/poses.ts';
import { dampToward } from '../hologram/pointer.ts';
import { LAYER, layerMask, SHARED } from '../shared.ts';

const MASK = layerMask(LAYER.centrepiece);
/** PROVISIONAL composition sizes (world units, seen from ~2.6 away). */
const ORB_RADIUS = 0.3;
const MOTES = 36;

/** Always drawn over the environment, like the navigation network. */
function overlay<T extends ShaderMaterial>(material: T): T {
  material.depthTest = false;
  return addLight(material);
}

const glassVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const glassFragment = /* glsl */ `
  uniform vec3 uRim;
  uniform vec3 uBody;
  uniform float uShown;
  uniform float uGlow;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(cameraPosition - vWorld);
    float facing = max(dot(n, v), 0.0);
    float rim = pow(1.0 - facing, 3.0);
    vec3 col = (uRim * rim * 0.55 + uBody * pow(facing, 2.0) * 0.06) * uShown * uGlow;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

const haloVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const haloFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uShown;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float glow = exp(-d * d * 4.0) * (1.0 - smoothstep(0.85, 1.0, d));
    gl_FragColor = vec4(uColor * glow * 0.12 * uShown, 1.0);
    #include <colorspace_fragment>
  }
`;

const lineVertex = /* glsl */ `
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const lineFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uShown;
  void main() {
    gl_FragColor = vec4(uColor * 0.85 * uShown, 1.0);
    #include <colorspace_fragment>
  }
`;

const moteVertex = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uPointScale;
  varying float vFade;
  void main() {
    // Slow orbits around the orb, each on its own tilted circle.
    float angle = aSeed * 6.2831 + uTime * (0.12 + aSeed * 0.1);
    float radius = ${(ORB_RADIUS * 1.5).toFixed(3)} + aSeed * ${(ORB_RADIUS * 0.9).toFixed(3)};
    float tilt = (aSeed - 0.5) * 1.2;
    vec3 p = vec3(cos(angle) * radius, sin(angle) * radius * 0.35 + tilt * 0.12, sin(angle) * radius * 0.5);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vFade = 0.35 + 0.65 * fract(aSeed * 7.31);
    gl_PointSize = max(1.5, 0.02 * uPointScale / max(0.001, -mv.z));
  }
`;

const moteFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uShown;
  varying float vFade;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = dot(c, c) * 4.0;
    if (d > 1.0) discard;
    gl_FragColor = vec4(uColor * exp(-d * 3.0) * vFade * 0.6 * uShown, 1.0);
    #include <colorspace_fragment>
  }
`;

/** An envelope drawn in line segments, centred on the origin, facing +z. */
function envelope(width: number, height: number): Float32Array {
  const w = width / 2;
  const h = height / 2;
  const corners: Vec3[] = [
    [-w, -h, 0],
    [w, -h, 0],
    [w, h, 0],
    [-w, h, 0],
  ];
  const fold: Vec3 = [0, -h * 0.15, 0];
  const segments: [Vec3, Vec3][] = [
    [corners[0] ?? fold, corners[1] ?? fold],
    [corners[1] ?? fold, corners[2] ?? fold],
    [corners[2] ?? fold, corners[3] ?? fold],
    [corners[3] ?? fold, corners[0] ?? fold],
    [corners[3] ?? fold, fold],
    [fold, corners[2] ?? fold],
  ];
  return new Float32Array(segments.flatMap(([a, b]) => [...a, ...b]));
}

function shownUniform(material: ShaderMaterial, value: number) {
  const uniform = material.uniforms['uShown'];
  if (uniform) uniform.value = value;
}

/**
 * The Contact destination (DESIGN_SYSTEM §6, ARCHITECTURE §4): a calm open
 * area with a subtle glowing communication object — a glass orb holding an
 * envelope — and the floating contact options. Options float only for
 * verified destinations (CONTENT.md §8); the panel's links are their
 * controls. Fades in as the camera arrives.
 */
export function ContactScene({ reducedMotion }: { readonly reducedMotion: boolean }) {
  const layout = useNavigationState((state) => state.layout);
  if (!layout) return null;
  return <Composition layout={layout} reducedMotion={reducedMotion} />;
}

function Composition({
  layout,
  reducedMotion,
}: {
  readonly layout: HomeLayout;
  readonly reducedMotion: boolean;
}) {
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  const position = useMemo(() => {
    const fov = (camera as { fov: number }).fov;
    return nodeWorld(layout, homePose(layout, fov), fov, layout.nodes.contact);
  }, [layout, camera]);

  const options = useMemo(
    () => published(portfolio.contact).filter((option) => option.href !== undefined),
    [],
  );

  const parts = useMemo(() => {
    const color = (hex: string) => ({ value: new Color(hex) });
    const glass = overlay(
      new ShaderMaterial({
        vertexShader: glassVertex,
        fragmentShader: glassFragment,
        uniforms: {
          uRim: color(PALETTE.cyan),
          uBody: color(PALETTE.softAqua),
          uShown: { value: 0 },
          uGlow: { value: 1 },
        },
      }),
    );
    const halo = overlay(
      new ShaderMaterial({
        vertexShader: haloVertex,
        fragmentShader: haloFragment,
        uniforms: { uColor: color(PALETTE.oceanTeal), uShown: { value: 0 } },
      }),
    );
    const line = overlay(
      new ShaderMaterial({
        vertexShader: lineVertex,
        fragmentShader: lineFragment,
        uniforms: { uColor: color(PALETTE.softAqua), uShown: { value: 0 } },
      }),
    );
    const mote = overlay(
      new ShaderMaterial({
        vertexShader: moteVertex,
        fragmentShader: moteFragment,
        uniforms: {
          uColor: color(PALETTE.softAqua),
          uShown: { value: 0 },
          uTime: SHARED.uTime,
          uPointScale: SHARED.uPointScale,
        },
      }),
    );
    const optionMaterials = options.map(() =>
      overlay(
        new ShaderMaterial({
          vertexShader: glassVertex,
          fragmentShader: glassFragment,
          uniforms: {
            uRim: color(PALETTE.cyan),
            uBody: color(PALETTE.softAqua),
            uShown: { value: 0 },
            uGlow: { value: 1 },
          },
        }),
      ),
    );
    const sphere = new SphereGeometry(1, 40, 20);
    const plane = new PlaneGeometry(1, 1);
    const glyph = new BufferGeometry();
    glyph.setAttribute('position', new BufferAttribute(envelope(0.26, 0.17), 3));
    const motes = new BufferGeometry();
    const seeds = new Float32Array(MOTES).map((_, i) => (((i * 0.618034) % 1) + 1) % 1);
    motes.setAttribute('position', new BufferAttribute(new Float32Array(MOTES * 3), 3));
    motes.setAttribute('aSeed', new BufferAttribute(seeds, 1));
    return { glass, halo, line, mote, optionMaterials, sphere, plane, glyph, motes };
  }, [options]);

  useEffect(
    () => () => {
      for (const material of [
        parts.glass,
        parts.halo,
        parts.line,
        parts.mote,
        ...parts.optionMaterials,
      ]) {
        material.dispose();
      }
      parts.sphere.dispose();
      parts.plane.dispose();
      parts.glyph.dispose();
      parts.motes.dispose();
    },
    [parts],
  );

  const shown = useRef(0);
  const glows = useRef<number[]>(options.map(() => 1));
  const facing = useRef<Group>(null);
  const group = useRef<Group>(null);

  useFrame((state, delta) => {
    const { route } = navigationState.getState();
    const target = route.kind === 'destination' && route.id === 'contact' ? 1 : 0;
    const dt = Math.min(delta, 0.1);
    const next = reducedMotion ? target : dampToward(shown.current, target, 2.4, dt);
    shown.current = Math.abs(next - target) < 0.002 ? target : next;
    if (shown.current !== target) invalidate();

    if (group.current) group.current.visible = shown.current > 0.001;
    // The envelope and halo face the camera.
    facing.current?.quaternion.copy(state.camera.quaternion);

    for (const material of [parts.glass, parts.halo, parts.line, parts.mote]) {
      shownUniform(material, shown.current);
    }
    const { highlighted } = contactState.getState();
    parts.optionMaterials.forEach((material, i) => {
      const targetGlow = options[i]?.id === highlighted ? 1.9 : 1;
      const current = glows.current[i] ?? 1;
      const glow = reducedMotion ? targetGlow : dampToward(current, targetGlow, 8, dt);
      glows.current[i] = glow;
      if (Math.abs(glow - targetGlow) > 0.01) invalidate();
      shownUniform(material, shown.current);
      const uniform = material.uniforms['uGlow'];
      if (uniform) uniform.value = glow;
    });
  });

  // Verified options float in a gentle arc below the orb.
  const optionPositions = options.map((_, i): Vec3 => {
    const spread = options.length > 1 ? i / (options.length - 1) - 0.5 : 0;
    return [spread * 0.9, -0.48 - Math.abs(spread) * -0.08, 0.05];
  });

  return (
    <group ref={group} position={position} visible={false}>
      <group ref={facing}>
        <mesh
          geometry={parts.plane}
          material={parts.halo}
          scale={1.6}
          renderOrder={5}
          layers-mask={MASK}
        />
        <lineSegments
          geometry={parts.glyph}
          material={parts.line}
          renderOrder={7}
          layers-mask={MASK}
        />
      </group>
      <mesh
        geometry={parts.sphere}
        material={parts.glass}
        scale={ORB_RADIUS}
        renderOrder={6}
        layers-mask={MASK}
      />
      {reducedMotion ? null : (
        <points
          geometry={parts.motes}
          material={parts.mote}
          renderOrder={6}
          layers-mask={MASK}
          frustumCulled={false}
        />
      )}
      {parts.optionMaterials.map((material, i) => (
        <mesh
          key={options[i]?.id ?? i}
          geometry={parts.sphere}
          material={material}
          position={optionPositions[i] ?? [0, 0, 0]}
          scale={0.07}
          renderOrder={6}
          layers-mask={MASK}
        />
      ))}
    </group>
  );
}

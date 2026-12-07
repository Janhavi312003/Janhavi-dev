import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  ShaderMaterial,
  SphereGeometry,
  type LineSegments,
  type Points,
} from 'three';
import type { HomeLayout } from '../../app/layout/homeLayout.ts';
import { revealState } from '../../app/layout/reveal.ts';
import { DESTINATIONS, type DestinationId } from '../../app/navigation/routes.ts';
import { PALETTE } from '../../config/palette.ts';
import { navigationState, useNavigationState, type NodeKey } from '../../state/navigation.ts';
import { addLight } from '../blending.ts';
import { homePose, nodeWorld, type Vec3 } from '../camera/poses.ts';
import { dampToward } from '../hologram/pointer.ts';
import { LAYER, layerMask } from '../shared.ts';
import { SPHERE_RADIUS } from '../sphere/constants.ts';

const MASK = layerMask(LAYER.centrepiece);
/** Destinations whose scene composition replaces the node orb on arrival (Phase 6). */
const COMPOSED: ReadonlySet<DestinationId> = new Set(['contact']);

/**
 * The network is navigation: nothing in the environment may cover it (cavern
 * walls can stand nearer the camera than the nodes on narrow screens).
 */
function alwaysVisible<T extends ShaderMaterial>(material: T): T {
  material.depthTest = false;
  return material;
}
const SAMPLES = 28;
const ROUTE_PARTICLES = 22;
/** PROVISIONAL: node orb diameter on screen at the home view (CSS px); holds an 18 px icon. */
const ORB_PX = 30;
/** The Home control's ring marker diameter (CSS px, global.css .node-home). */
const HOME_RING_PX = 12;

/** Neighbour links that make the routes read as one network (organic, not a ring). */
const LINKS: readonly (readonly [NodeKey, NodeKey])[] = [
  ['skills', 'experience'],
  ['projects', 'certifications'],
  ['certifications', 'contact'],
  ['experience', 'home'],
  ['contact', 'home'],
];

interface Curve {
  readonly from: NodeKey | 'sphere';
  readonly to: NodeKey;
  readonly points: readonly Vec3[];
}

function quadratic(a: Vec3, c: Vec3, b: Vec3, t: number): Vec3 {
  const u = 1 - t;
  return [0, 1, 2].map(
    (i) => u * u * (a[i] ?? 0) + 2 * u * t * (c[i] ?? 0) + t * t * (b[i] ?? 0),
  ) as unknown as Vec3;
}

/** A gently sagging curve between two points, bowed in the screen plane. */
function filament(a: Vec3, b: Vec3, bow: number): Vec3[] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const length = Math.hypot(dx, dy) || 1;
  const control: Vec3 = [
    (a[0] + b[0]) / 2 + (-dy / length) * length * bow,
    (a[1] + b[1]) / 2 + (dx / length) * length * bow,
    (a[2] + b[2]) / 2 + 0.12,
  ];
  return Array.from({ length: SAMPLES }, (_, i) => quadratic(a, control, b, i / (SAMPLES - 1)));
}

function buildNetwork(layout: HomeLayout, fov: number) {
  const home = homePose(layout, fov);
  const positions = Object.fromEntries([
    ...DESTINATIONS.map((id) => [id, nodeWorld(layout, home, fov, layout.nodes[id])]),
    ['home', nodeWorld(layout, home, fov, layout.home)],
  ]) as Record<NodeKey, Vec3>;
  // Where a route leaves the sphere: its visible edge, toward the node, so
  // filaments never cross in front of the hologram.
  const anchor = (to: Vec3): Vec3 => {
    const length = Math.hypot(to[0], to[1]) || 1;
    const k = (SPHERE_RADIUS * 1.03) / length;
    return [to[0] * k, to[1] * k, 0];
  };
  // World radius of each orb so all appear ORB_PX across on screen at the home
  // view, whatever their depth (nodes lifted above the water sit closer).
  const perPixel = (2 * Math.tan((fov * Math.PI) / 360)) / layout.height;
  const orbRadius = Object.fromEntries(
    DESTINATIONS.map((id) => {
      const depth = home.position[2] - positions[id][2];
      return [id, ORB_PX * 0.5 * perPixel * depth];
    }),
  ) as Record<DestinationId, number>;
  // Filaments stop at an orb's edge (or the Home ring's), so they never
  // cross the icon inside it.
  const edgeOf = (key: NodeKey) => {
    const depth = home.position[2] - positions[key][2];
    return key === 'home' ? HOME_RING_PX * 0.5 * perPixel * depth * 1.3 : orbRadius[key] * 1.15;
  };
  const trim = (from: Vec3, to: Vec3, by: number): Vec3 => {
    const d: Vec3 = [from[0] - to[0], from[1] - to[1], from[2] - to[2]];
    const length = Math.hypot(...d) || 1;
    return [
      to[0] + (d[0] / length) * by,
      to[1] + (d[1] / length) * by,
      to[2] + (d[2] / length) * by,
    ];
  };
  const bows = [0.16, -0.12, 0.1, -0.18, 0.14, -0.1, 0.12, -0.14, 0.18, -0.12, 0.1];
  const curves: Curve[] = [
    ...([...DESTINATIONS, 'home'] as NodeKey[]).map((key, i) => ({
      from: 'sphere' as const,
      to: key,
      points: filament(
        anchor(positions[key]),
        trim(anchor(positions[key]), positions[key], edgeOf(key)),
        bows[i] ?? 0.12,
      ),
    })),
    ...LINKS.map(([a, b], i) => ({
      from: a,
      to: b,
      points: filament(
        trim(positions[b], positions[a], edgeOf(a)),
        trim(positions[a], positions[b], edgeOf(b)),
        bows[i + 6] ?? -0.12,
      ),
    })),
  ];
  return { positions, curves, orbRadius };
}

const lineVertex = /* glsl */ `
  attribute float aCurve;
  uniform float uAlpha[11];
  uniform float uGlow[11];
  varying float vAlpha;
  varying float vGlow;
  void main() {
    int index = int(aCurve + 0.5);
    vAlpha = uAlpha[index];
    vGlow = uGlow[index];
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const lineFragment = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  varying float vGlow;
  void main() {
    // Faint at rest (DESIGN_SYSTEM §4); the selected path brightens.
    gl_FragColor = vec4(uColor * vAlpha * (0.16 + vGlow * 0.7), 1.0);
    #include <colorspace_fragment>
  }
`;

const orbVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const orbFragment = /* glsl */ `
  uniform vec3 uRim;
  uniform vec3 uCore;
  uniform float uBrightness;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(cameraPosition - vWorld);
    float facing = max(dot(n, v), 0.0);
    // A small glass orb: bright rim, soft glowing core.
    float rim = pow(1.0 - facing, 2.6);
    // Kept dim so the icon drawn on top stays readable.
    float core = pow(facing, 3.0) * 0.22;
    vec3 col = (uRim * rim * 0.9 + uCore * core) * uBrightness;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

const particleVertex = /* glsl */ `
  attribute float aFade;
  uniform float uPointScale;
  varying float vFade;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    vFade = aFade;
    gl_PointSize = max(2.0, 0.035 * uPointScale / max(0.001, -mv.z));
  }
`;

const particleFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uStrength;
  varying float vFade;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = dot(c, c) * 4.0;
    if (d > 1.0) discard;
    gl_FragColor = vec4(uColor * exp(-d * 3.5) * vFade * uStrength, 1.0);
    #include <colorspace_fragment>
  }
`;

interface NetworkProps {
  readonly reducedMotion: boolean;
}

/**
 * The neural navigation network (DESIGN_SYSTEM §4, INTERACTIONS §4): five
 * glowing glass node orbs placed organically around the sphere, faint
 * filaments between the sphere, the nodes and the Home control, and on
 * selection a brightened path with particles travelling along it (a static
 * highlight under reduced motion). The HTML controls are the hit targets.
 */
export function NavigationNetwork({ reducedMotion }: NetworkProps) {
  const layout = useNavigationState((state) => state.layout);
  const camera = useThree((state) => state.camera) as { fov: number };
  const fov = camera.fov;
  if (!layout) return null;
  return <Network layout={layout} fov={fov} reducedMotion={reducedMotion} />;
}

function Network({
  layout,
  fov,
  reducedMotion,
}: NetworkProps & { readonly layout: HomeLayout; readonly fov: number }) {
  const invalidate = useThree((state) => state.invalidate);
  const network = useMemo(() => buildNetwork(layout, fov), [layout, fov]);

  const lines = useMemo(() => {
    const segments = network.curves.length * (SAMPLES - 1) * 2;
    const position = new Float32Array(segments * 3);
    const curve = new Float32Array(segments);
    let v = 0;
    network.curves.forEach((c, index) => {
      for (let i = 0; i < SAMPLES - 1; i += 1) {
        for (const p of [c.points[i], c.points[i + 1]]) {
          position.set(p ?? [0, 0, 0], v * 3);
          curve[v] = index;
          v += 1;
        }
      }
    });
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(position, 3));
    geometry.setAttribute('aCurve', new BufferAttribute(curve, 1));
    return geometry;
  }, [network]);

  const lineMaterial = useMemo(
    () =>
      alwaysVisible(
        addLight(
          new ShaderMaterial({
            vertexShader: lineVertex,
            fragmentShader: lineFragment,
            uniforms: {
              uAlpha: { value: new Array<number>(11).fill(0) },
              uGlow: { value: new Array<number>(11).fill(0) },
              uColor: { value: new Color(PALETTE.cyan) },
            },
          }),
        ),
      ),
    [],
  );

  const orbGeometry = useMemo(() => new SphereGeometry(1, 32, 16), []);
  const orbMaterials = useMemo(
    () =>
      DESTINATIONS.map(() =>
        alwaysVisible(
          addLight(
            new ShaderMaterial({
              vertexShader: orbVertex,
              fragmentShader: orbFragment,
              uniforms: {
                uRim: { value: new Color(PALETTE.cyan) },
                uCore: { value: new Color(PALETTE.softAqua) },
                uBrightness: { value: 0 },
              },
            }),
          ),
        ),
      ),
    [],
  );

  const particles = useMemo(() => {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      'position',
      new BufferAttribute(new Float32Array(ROUTE_PARTICLES * 3), 3),
    );
    geometry.setAttribute('aFade', new BufferAttribute(new Float32Array(ROUTE_PARTICLES), 1));
    return geometry;
  }, []);
  const particleMaterial = useMemo(
    () =>
      alwaysVisible(
        addLight(
          new ShaderMaterial({
            vertexShader: particleVertex,
            fragmentShader: particleFragment,
            uniforms: {
              uColor: { value: new Color(PALETTE.softAqua) },
              uStrength: { value: 0 },
              uPointScale: { value: 1 },
            },
          }),
        ),
      ),
    [],
  );

  useEffect(
    () => () => {
      lines.dispose();
    },
    [lines],
  );
  useEffect(
    () => () => {
      lineMaterial.dispose();
      orbGeometry.dispose();
      for (const material of orbMaterials) material.dispose();
      particles.dispose();
      particleMaterial.dispose();
    },
    [lineMaterial, orbGeometry, orbMaterials, particles, particleMaterial],
  );

  // Animated values live in refs, eased toward their targets each frame.
  const shown = useRef<Record<NodeKey, number>>({
    skills: 0,
    experience: 0,
    projects: 0,
    certifications: 0,
    contact: 0,
    home: 0,
  });
  const glow = useRef<number[]>(new Array<number>(network.curves.length).fill(0));
  const awayDim = useRef(1);
  const linesRef = useRef<LineSegments>(null);
  const pointsRef = useRef<Points>(null);

  useFrame((state, delta) => {
    const nav = navigationState.getState();
    const reveal = revealState({
      progress: nav.progress,
      early: nav.early,
      latched: nav.latched,
      skip: nav.skip,
    });
    const selected: DestinationId | null =
      nav.route.kind === 'destination'
        ? nav.route.id
        : nav.route.kind === 'project'
          ? 'projects'
          : null;
    const dt = Math.min(delta, 0.1);
    let moving = false;

    const ease = (from: number, to: number, rate: number) => {
      const next = reducedMotion ? to : dampToward(from, to, rate, dt);
      if (Math.abs(next - to) > 0.002) moving = true;
      return Math.abs(next - to) <= 0.002 ? to : next;
    };

    awayDim.current = ease(awayDim.current, selected ? 0.35 : 1, 3);
    const keys: NodeKey[] = [...DESTINATIONS, 'home'];
    for (const key of keys) {
      const target = key === 'home' ? reveal.home : reveal.nodes[key];
      shown.current[key] = ease(shown.current[key], target ? 1 : 0, 5);
    }

    const lineMat = linesRef.current?.material;
    if (lineMat instanceof ShaderMaterial) {
      const alpha = lineMat.uniforms['uAlpha']?.value as number[] | undefined;
      const glowValues = lineMat.uniforms['uGlow']?.value as number[] | undefined;
      network.curves.forEach((curve, i) => {
        const from = curve.from === 'sphere' ? 1 : shown.current[curve.from];
        // At a destination the network recedes so its scene reads clearly.
        if (alpha) alpha[i] = Math.min(from, shown.current[curve.to]) * awayDim.current;
        // The route from the sphere to the selected (or hovered) node brightens.
        const isRoute = curve.from === 'sphere';
        const target =
          isRoute && curve.to === selected ? 1 : isRoute && curve.to === nav.hovered ? 0.45 : 0;
        glow.current[i] = ease(glow.current[i] ?? 0, target, 6);
        if (glowValues) glowValues[i] = glow.current[i] ?? 0;
      });
    }

    orbMaterials.forEach((material, i) => {
      const id = DESTINATIONS[i];
      if (!id) return;
      // A destination with its own composition takes over from its node orb.
      const emphasis =
        id === selected ? (COMPOSED.has(id) ? 0 : 1.6) : id === nav.hovered ? 1.35 : 1;
      const uniform = material.uniforms['uBrightness'];
      if (uniform) uniform.value = shown.current[id] * emphasis;
    });

    // Particles travel along the selected route (not under reduced motion).
    const pointsMat = pointsRef.current?.material;
    const route = selected
      ? network.curves.find((c) => c.from === 'sphere' && c.to === selected)
      : undefined;
    if (pointsMat instanceof ShaderMaterial) {
      const strength = pointsMat.uniforms['uStrength'];
      const scale = pointsMat.uniforms['uPointScale'];
      if (scale) {
        const perspective = state.camera as { fov: number };
        scale.value =
          (state.size.height * state.viewport.dpr) /
          (2 * Math.tan((perspective.fov * Math.PI) / 360));
      }
      // Particles travel with the camera; on arrival the path keeps a static glow.
      const travelling = route !== undefined && !reducedMotion && nav.camera === 'travelling';
      if (strength) strength.value = travelling ? 1 : 0;
      if (route && travelling) {
        const position = particles.getAttribute('position') as BufferAttribute;
        const fadeAttr = particles.getAttribute('aFade') as BufferAttribute;
        const time = state.clock.elapsedTime;
        for (let i = 0; i < ROUTE_PARTICLES; i += 1) {
          const t = (time * 0.32 + i / ROUTE_PARTICLES) % 1;
          const f = t * (SAMPLES - 1);
          const a = route.points[Math.floor(f)] ?? [0, 0, 0];
          const b = route.points[Math.min(SAMPLES - 1, Math.floor(f) + 1)] ?? a;
          const k = f - Math.floor(f);
          position.setXYZ(
            i,
            a[0] + (b[0] - a[0]) * k,
            a[1] + (b[1] - a[1]) * k,
            a[2] + (b[2] - a[2]) * k,
          );
          fadeAttr.setX(i, Math.sin(t * Math.PI));
        }
        position.needsUpdate = true;
        fadeAttr.needsUpdate = true;
        moving = true;
      }
    }

    if (moving) invalidate();
  });

  return (
    <group>
      <lineSegments
        ref={linesRef}
        geometry={lines}
        material={lineMaterial}
        renderOrder={3}
        layers-mask={MASK}
        frustumCulled={false}
      />
      {orbMaterials.map((material, i) => {
        const id = DESTINATIONS[i];
        return id ? (
          <mesh
            key={id}
            geometry={orbGeometry}
            material={material}
            position={network.positions[id]}
            scale={network.orbRadius[id]}
            renderOrder={3}
            layers-mask={MASK}
          />
        ) : null;
      })}
      <points
        ref={pointsRef}
        geometry={particles}
        material={particleMaterial}
        renderOrder={4}
        layers-mask={MASK}
        frustumCulled={false}
      />
    </group>
  );
}

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import {
  BufferAttribute,
  DoubleSide,
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Group,
  LatheGeometry,
  LineSegments,
  MathUtils,
  Mesh,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector2,
  Vector3,
  TubeGeometry,
  SphereGeometry,
  type Material,
} from 'three';
import { WATER_LEVEL } from '../../config/environment.ts';
import { addLight } from '../../world/blending.ts';
import { glslCommon } from '../../world/environment/glsl.ts';
import { SHARED } from '../../world/shared.ts';
import { dive } from '../focus.ts';
import { journey, LAST, STOPS, stopIndex, type StopId } from '../journey.ts';
import { PANELS } from '../content.ts';
import { useReducedMotion } from '../../state/motion.ts';
import {
  crystalMaterial,
  glowPointsMaterial,
  glowTubeMaterial,
  networkLineMaterial,
  random,
  rockGeometry,
  sizedPoints,
  stoneMaterial,
} from './materials.ts';

/**
 * The destination places (D-032). The glass sphere stays at Home; every
 * other destination is its own place further along the cave, centred on its
 * stop's camera target (journey.ts). Readable text stays in HTML.
 */

const FLOOR = WATER_LEVEL;
const target = (id: StopId) => new Vector3(...(STOPS[stopIndex(id)]?.target ?? [0, 0, 0]));

/** Skills: a crystal cluster grown from a rock, one large crystal per skill group. */
function skillsPlace(): Group {
  const group = new Group();
  const centre = target('skills');
  const glow = new Vector3(centre.x, centre.y + 0.2, centre.z);

  const base = new Mesh(rockGeometry(11, 0.22), stoneMaterial(glow, 1.6));
  base.scale.set(2.1, 0.75, 1.7);
  base.position.set(centre.x, FLOOR - 0.15, centre.z);
  group.add(base);

  const rand = random(7);
  const tips: Vector3[] = [];
  const tipSizes: number[] = [];
  const groups = Math.max(3, PANELS.skills.items.length);
  for (let g = 0; g < groups; g += 1) {
    const angle = (g / groups) * Math.PI * 2 + 0.4;
    for (let k = 0; k < 3; k += 1) {
      const big = k === 0;
      const height = big ? 0.95 + rand() * 0.6 : 0.35 + rand() * 0.35;
      const radius = big ? 0.13 + rand() * 0.05 : 0.06 + rand() * 0.04;
      const profile = [
        new Vector2(0, 0),
        new Vector2(radius, 0),
        new Vector2(radius * 0.92, height * 0.78),
        new Vector2(0, height),
      ];
      const crystal = new Mesh(new LatheGeometry(profile, 6), crystalMaterial(height, g * 1.7 + k));
      const spread = big ? 0.55 : 0.75 + rand() * 0.3;
      const a = angle + (k - 1) * 0.45;
      crystal.position.set(
        centre.x + Math.cos(a) * spread * 0.9,
        FLOOR + 0.35,
        centre.z + Math.sin(a) * spread * 0.7,
      );
      // Lean outward from the cluster's heart, as real crystal druses grow.
      crystal.rotation.set(Math.sin(a) * 0.38, rand() * Math.PI, -Math.cos(a) * 0.38);
      crystal.updateMatrixWorld(true);
      group.add(crystal);
      tips.push(new Vector3(0, height * 0.82, 0).applyMatrix4(crystal.matrixWorld));
      tipSizes.push(big ? 0.55 : 0.25);
    }
  }
  // A central spire.
  const spire = new Mesh(
    new LatheGeometry(
      [new Vector2(0, 0), new Vector2(0.2, 0), new Vector2(0.18, 1.5), new Vector2(0, 1.95)],
      6,
    ),
    crystalMaterial(1.95, 0.3),
  );
  spire.position.set(centre.x, FLOOR + 0.3, centre.z);
  group.add(spire);
  tips.push(new Vector3(centre.x, FLOOR + 1.9, centre.z));
  tipSizes.push(0.8);

  group.add(new Points(sizedPoints(tips, tipSizes), glowPointsMaterial(0.3)));
  return group;
}

/** Experience: a trail of lanterns along a rock ledge, one per role. */
function experiencePlace(): Group {
  const group = new Group();
  const centre = target('experience');
  const count = Math.max(2, PANELS.experience.items.length);
  const start = new Vector3(centre.x - 1.1, FLOOR, centre.z + 2.6);
  const end = new Vector3(centre.x + 1.0, FLOOR, centre.z - 2.8);
  const markers = Array.from({ length: count }, (_, i) =>
    start.clone().lerp(end, count === 1 ? 0.5 : i / (count - 1)),
  );

  const ledge = new Mesh(
    rockGeometry(23, 0.12),
    stoneMaterial(centre.clone().setY(FLOOR + 0.6), 1.2),
  );
  ledge.scale.set(1.25, 0.32, 4.4);
  ledge.position.set(centre.x - 0.05, FLOOR - 0.12, centre.z);
  ledge.rotation.y = Math.atan2(end.x - start.x, end.z - start.z);
  group.add(ledge);

  const postGeometry = new CylinderGeometry(0.05, 0.08, 0.72, 7);
  const postMaterial = stoneMaterial(centre.clone().setY(FLOOR + 1), 2.2, 0.6);
  const orbGeometry = new SphereGeometry(0.085, 20, 14);
  const orbMaterial = crystalMaterial(0.17, 0);
  const halos: Vector3[] = [];
  for (const marker of markers) {
    const post = new Mesh(postGeometry, postMaterial);
    post.position.set(marker.x, FLOOR + 0.5, marker.z);
    group.add(post);
    const orb = new Mesh(orbGeometry, orbMaterial);
    orb.position.set(marker.x, FLOOR + 0.95, marker.z);
    orb.scale.setScalar(1);
    group.add(orb);
    halos.push(orb.position.clone());
  }
  group.add(
    new Points(
      sizedPoints(
        halos,
        halos.map(() => 0.6),
      ),
      glowPointsMaterial(0.4),
    ),
  );

  // A thread of light joining the lanterns, running on past both ends.
  const before = start.clone().add(start.clone().sub(end).setY(0).normalize().multiplyScalar(1.6));
  const after = end.clone().add(end.clone().sub(start).setY(0).normalize().multiplyScalar(1.6));
  const lift = (v: Vector3) => v.clone().setY(FLOOR + 0.3);
  const curve = new CatmullRomCurve3([before, ...markers, after].map(lift));
  group.add(new Mesh(new TubeGeometry(curve, 80, 0.012, 6), glowTubeMaterial(1.4, true)));
  return group;
}

/** Projects: a network of light behind the floating project cards (HTML). */
function projectsPlace(): Group {
  const group = new Group();
  const centre = target('projects');
  const rand = random(31);
  const nodes: Vector3[] = [];
  for (let i = 0; i < 46; i += 1) {
    const x = (rand() - 0.5) * 5.4;
    const y = (rand() - 0.5) * 3.2;
    // A shallow bowl facing the camera, like the arc of panels in the reference.
    const z = -0.32 * x * x * 0.25 - rand() * 0.8;
    nodes.push(new Vector3(centre.x + x, centre.y + y, centre.z + z));
  }
  const pairs: number[] = [];
  const alphas: number[] = [];
  nodes.forEach((node, i) => {
    const nearest = nodes
      .map((other, j) => ({ j, d: node.distanceTo(other) }))
      .filter((entry) => entry.j > i)
      .sort((a, b) => a.d - b.d)
      .slice(0, 2);
    for (const { j, d } of nearest) {
      const other = nodes[j];
      if (!other || d > 1.7) continue;
      pairs.push(node.x, node.y, node.z, other.x, other.y, other.z);
      const a = 0.35 + rand() * 0.65;
      alphas.push(a, a * 0.4);
    }
  });
  const lines = new BufferGeometry();
  lines.setAttribute('position', new BufferAttribute(new Float32Array(pairs), 3));
  lines.setAttribute('aAlpha', new BufferAttribute(new Float32Array(alphas), 1));
  const lineMaterial = networkLineMaterial(0.55);
  const pointMaterial = glowPointsMaterial(0.8);
  group.add(new LineSegments(lines, lineMaterial));
  group.add(
    new Points(
      sizedPoints(
        nodes,
        nodes.map(() => 0.16 + rand() * 0.22),
      ),
      pointMaterial,
    ),
  );
  // Brightened while the camera dives in toward an open project (D-048).
  const glow: Glow[] = [
    { material: lineMaterial, base: 0.55 },
    { material: pointMaterial, base: 0.8 },
  ];
  group.userData['glow'] = glow;
  return group;
}

interface Glow {
  readonly material: ShaderMaterial;
  readonly base: number;
}

/** How much brighter the network is at the bottom of the dive. */
const DIVE_GLOW = 0.9;

/** Education & Achievements: a vertical line of light with a stone tablet per item. */
function educationPlace(): Group {
  const group = new Group();
  const centre = target('career');
  const surface = 10.4;
  const height = surface - FLOOR;
  const axis = new Vector3(centre.x + 0.25, 0, centre.z);

  const core = new Mesh(
    new CylinderGeometry(0.018, 0.018, height, 8, 1, true),
    glowTubeMaterial(1.1),
  );
  core.position.set(axis.x, FLOOR + height / 2, axis.z);
  group.add(core);
  const halo = new Mesh(
    new CylinderGeometry(0.16, 0.16, height, 16, 1, true),
    glowTubeMaterial(0.1),
  );
  halo.position.copy(core.position);
  group.add(halo);

  // One milestone per entry, up to five: the column stays within the light.
  // Each is a wireframe crystal of light that turns slowly on a branch from
  // the line (owner feedback: the dark stone tablets read as black files).
  const count = Math.min(5, Math.max(2, PANELS.career.items.length));
  const crystal = octahedronEdges(0.26, 0.36);
  const crystalMaterial = networkLineMaterial(1.6);
  const joints: Vector3[] = [];
  const cores: Vector3[] = [];
  const spinners: Spinner[] = [];
  for (let i = 0; i < count; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const y = FLOOR + 1.45 + i * 1.55;
    const at = new Vector3(axis.x + side * 0.85, y, axis.z);
    const node = new LineSegments(crystal, crystalMaterial);
    node.position.copy(at);
    node.rotation.set(0.35, i * 0.9, 0);
    group.add(node);
    spinners.push({ object: node, speed: (i % 2 === 0 ? 0.35 : -0.28) + i * 0.03 });
    cores.push(at);
    // A branch of light from the line to the crystal.
    const bridge = new Mesh(
      new CylinderGeometry(0.008, 0.008, 0.58, 6, 1, true),
      glowTubeMaterial(0.9),
    );
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(axis.x + side * 0.29, y, axis.z);
    group.add(bridge);
    joints.push(new Vector3(axis.x, y, axis.z));
  }
  group.add(
    new Points(
      sizedPoints([...joints, ...cores], [...joints.map(() => 0.5), ...cores.map(() => 0.35)]),
      glowPointsMaterial(0.45),
    ),
  );
  group.userData['spinners'] = spinners;
  return group;
}

interface Spinner {
  readonly object: LineSegments;
  readonly speed: number;
}

/** The twelve edges of an octahedron, as line segments with full alpha. */
function octahedronEdges(width: number, height: number): BufferGeometry {
  const v = [
    [width, 0, 0],
    [-width, 0, 0],
    [0, height, 0],
    [0, -height, 0],
    [0, 0, width],
    [0, 0, -width],
  ] as const;
  const edges = [
    [0, 2],
    [0, 3],
    [0, 4],
    [0, 5],
    [1, 2],
    [1, 3],
    [1, 4],
    [1, 5],
    [2, 4],
    [4, 3],
    [3, 5],
    [5, 2],
  ] as const;
  const positions = new Float32Array(edges.length * 6);
  edges.forEach(([a, b], index) => {
    positions.set([...v[a], ...v[b]], index * 6);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute(
    'aAlpha',
    new BufferAttribute(new Float32Array(edges.length * 2).fill(1), 1),
  );
  return geometry;
}

/** Contact: the light above. A rippling surface seen from below, with rays. */
function contactPlace(): Group {
  const group = new Group();
  const centre = target('contact');
  const surfaceY = 10.4;

  const surface = new Mesh(
    new PlaneGeometry(90, 90, 1, 1),
    addLight(
      new ShaderMaterial({
        vertexShader:
          'varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec2 uCentre;
          varying vec3 vWorld;
          ${glslCommon}
          void main() {
            vec2 p = vWorld.xz;
            float w1 = noise2(p * 0.42 + vec2(uTime * 0.12, uTime * 0.08));
            float w2 = noise2(p * 1.1 - vec2(uTime * 0.1, -uTime * 0.04) + w1 * 1.6);
            float ripple = pow(clamp(1.0 - abs(w1 + w2 - 1.0) * 2.0, 0.0, 1.0), 5.0);
            float d = length(p - uCentre);
            float window = exp(-d * d / 160.0);
            vec3 col = (C_TEAL * 0.1 + C_AQUA * ripple * 0.16 + C_AQUA * window * 0.06) * (0.3 + window * 0.7);
            // Seen through water: the surface dims with distance like everything else.
            col *= exp(-length(vWorld - cameraPosition) * 0.03);
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }
        `,
        uniforms: { uTime: SHARED.uTime, uCentre: { value: new Vector2(centre.x, centre.z) } },
        side: DoubleSide,
      }),
    ),
  );
  surface.rotation.x = Math.PI / 2;
  surface.position.set(centre.x, surfaceY, centre.z - 2);
  group.add(surface);

  // Shafts of light falling from the surface and fading with depth.
  const rayMaterial = addLight(
    new ShaderMaterial({
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying float vFacing;
        void main() {
          vUv = uv;
          vec4 world = modelMatrix * vec4(position, 1.0);
          vec3 n = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
          // A flat ray plane seen edge-on would show as a hard bright line.
          vFacing = abs(dot(n, normalize(cameraPosition - world.xyz)));
          gl_Position = projectionMatrix * viewMatrix * world;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uSeed;
        varying vec2 vUv;
        varying float vFacing;
        ${glslCommon}
        void main() {
          float across = 1.0 - abs(vUv.x - 0.5) * 2.0;
          float shimmer = 0.75 + 0.25 * noise2(vec2(vUv.x * 6.0 + uSeed, uTime * 0.25));
          float depth = pow(vUv.y, 1.6);
          gl_FragColor = vec4(C_AQUA * pow(across, 2.5) * depth * shimmer * 0.05 * smoothstep(0.15, 0.6, vFacing), 1.0);
          #include <colorspace_fragment>
        }
      `,
      uniforms: { uTime: SHARED.uTime, uSeed: { value: 0 } },
      side: DoubleSide,
    }),
  );
  const rand = random(53);
  for (let i = 0; i < 6; i += 1) {
    const width = 0.6 + rand() * 1.1;
    const length = 9 + rand() * 3;
    const ray = new Mesh(new PlaneGeometry(width, length), rayMaterial);
    ray.position.set(
      centre.x - 2.5 + rand() * 5.5,
      surfaceY - length / 2,
      centre.z - 1.5 - rand() * 4,
    );
    ray.rotation.set(0.12 * (rand() - 0.5), rand() * Math.PI, 0.18 * (rand() - 0.5));
    group.add(ray);
    const cross = ray.clone();
    cross.rotation.y += Math.PI / 2;
    group.add(cross);
  }
  return group;
}

/** Rising bubbles along the route; frozen with the rest under reduced motion. */
function bubbles(): Points {
  const rand = random(97);
  const streams = [
    new Vector3(-0.3, FLOOR, -8.6),
    new Vector3(2.6, FLOOR, -23.5),
    new Vector3(1.7, FLOOR, -36.2),
    new Vector3(-0.9, FLOOR, -33.5),
  ];
  const count = 160;
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const stream = streams[i % streams.length] ?? new Vector3(0, FLOOR, 0);
    positions.set(
      [stream.x + (rand() - 0.5) * 0.25, stream.y, stream.z + (rand() - 0.5) * 0.25],
      i * 3,
    );
    seeds.set([rand(), 0.35 + rand() * 0.5, 0.008 + rand() * 0.02], i * 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('aSeed', new BufferAttribute(seeds, 3));
  const material = addLight(
    new ShaderMaterial({
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uPointScale;
        uniform float uPassScale;
        attribute vec3 aSeed; // phase, speed, size
        varying float vFade;
        void main() {
          float rise = 11.6;
          float y = mod(aSeed.x * rise + uTime * aSeed.y, rise);
          vec3 p = position + vec3(sin(uTime * 1.7 + aSeed.x * 40.0) * 0.05, y, cos(uTime * 1.3 + aSeed.x * 30.0) * 0.05);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = aSeed.z * 1.4 * uPointScale * uPassScale / max(-mv.z, 0.1);
          vFade = smoothstep(0.0, 0.6, y) * smoothstep(rise, rise - 1.5, y) * exp(-max(-mv.z, 0.0) * 0.06);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vFade;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if (d > 1.0) discard;
          // A real bubble reads as a bright highlight from the light above and
          // a thin, uneven edge that is brightest on the lit side, not a ring.
          vec2 c = gl_PointCoord - 0.5;
          float lit = 0.35 + 0.65 * smoothstep(0.3, -0.5, c.y);
          float rim = smoothstep(0.78, 0.95, d) * (1.0 - smoothstep(0.95, 1.0, d)) * lit;
          float spot = exp(-pow(length(gl_PointCoord - vec2(0.4, 0.32)) * 9.0, 2.0));
          vec3 col = vec3(0.7, 0.92, 0.96) * (rim * 0.22 + spot * 0.6);
          gl_FragColor = vec4(col * vFade, 1.0);
          #include <colorspace_fragment>
        }
      `,
      uniforms: {
        uTime: SHARED.uTime,
        uPointScale: SHARED.uPointScale,
        uPassScale: SHARED.uPassScale,
      },
    }),
  );
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

function disposeAll(root: Group) {
  const seen = new Set<object>();
  root.traverse((object) => {
    const withParts = object as Partial<{
      geometry: BufferGeometry;
      material: Material | Material[];
    }>;
    const geometry = withParts.geometry;
    if (geometry && !seen.has(geometry)) {
      seen.add(geometry);
      geometry.dispose();
    }
    const materials = withParts.material;
    for (const material of Array.isArray(materials) ? materials : materials ? [materials] : []) {
      if (seen.has(material)) continue;
      seen.add(material);
      material.dispose();
    }
  });
}

/** How far (in stops) a place stays drawn: the next place appears while travelling. */
const DRAW_RANGE = 1.3;
/** How far (in stops) a place drawn only on the final approach appears. */
const NEAR_RANGE = 0.8;
/** Index of the Projects stop. */
const PROJECTS = stopIndex('projects');
/**
 * Places drawn only on the final approach, so they do not stand behind the
 * stop before them: since Projects comes first (D-055), the lanterns showed
 * through the project network, and Career's column of light rose behind the
 * Experience text and navigation.
 */
const LATE = [stopIndex('experience'), stopIndex('career')];

/**
 * Over how much of the journey (in stops) a place drawn only on the final
 * approach rises out of the water, so it never switches on in one frame.
 */
const NEAR_FADE = 0.35;

/** Each place's materials share one uAppear uniform (materials.ts). */
function shareAppear(place: Group): { value: number } {
  const appear = { value: 1 };
  place.traverse((object) => {
    const materials = (object as Partial<{ material: Material | Material[] }>).material;
    for (const material of Array.isArray(materials) ? materials : materials ? [materials] : []) {
      if (material instanceof ShaderMaterial && 'uAppear' in material.uniforms) {
        material.uniforms['uAppear'] = appear;
      }
    }
  });
  return appear;
}

/** Scene objects are mutable three.js state, updated outside React each frame. */
function showNear(places: readonly (readonly [number, Group])[], progress: number) {
  for (const [stop, place] of places) {
    // The surface above Contact stays in view from the stops before it. The
    // project network is busy, so it appears only on the approach to Projects
    // and does not clutter the stops on either side behind their text.
    const near = stop === PROJECTS || (LATE.includes(stop) && progress < stop);
    const range = stop === LAST ? DRAW_RANGE + 1.5 : near ? NEAR_RANGE : DRAW_RANGE;
    const distance = Math.abs(progress - stop);
    const appear = near
      ? 1 - MathUtils.smoothstep(distance, NEAR_RANGE - NEAR_FADE, NEAR_RANGE)
      : 1;
    place.visible = distance < range && appear > 0;
    const uniform = place.userData['appear'] as { value: number } | undefined;
    if (uniform) uniform.value = appear;
  }
}

/** The Projects network brightens as the camera dives into it (D-048). */
function glowWithDive(places: readonly (readonly [number, Group])[], weight: number) {
  for (const [, place] of places) {
    const glow = place.userData['glow'] as readonly Glow[] | undefined;
    if (!glow || !place.visible) continue;
    for (const { material, base } of glow) {
      const strength = material.uniforms['uStrength'];
      if (strength) strength.value = base * (1 + DIVE_GLOW * weight);
    }
  }
}

export function Places() {
  const { root, places } = useMemo(() => {
    const group = new Group();
    // Index = the stop each place belongs to.
    const byStop: [number, Group][] = [
      [stopIndex('skills'), skillsPlace()],
      [stopIndex('projects'), projectsPlace()],
      [stopIndex('experience'), experiencePlace()],
      [stopIndex('career'), educationPlace()],
      [stopIndex('contact'), contactPlace()],
    ];
    for (const [, place] of byStop) {
      place.userData['appear'] = shareAppear(place);
      group.add(place);
    }
    group.add(bubbles());
    return { root: group, places: byStop };
  }, []);

  const still = useReducedMotion();
  useFrame((_, delta) => {
    showNear(places, journey.getState().progress);
    glowWithDive(places, dive.weight);
    if (still) return;
    for (const [, place] of places) {
      if (!place.visible) continue;
      const spinners = place.userData['spinners'] as readonly Spinner[] | undefined;
      spinners?.forEach(({ object, speed }) => {
        object.rotation.y += speed * Math.min(delta, 0.05);
      });
    }
  });

  useEffect(
    () => () => {
      disposeAll(root);
    },
    [root],
  );
  return <primitive object={root} />;
}

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  LineBasicMaterial,
  Raycaster,
  ShaderMaterial,
  Sphere,
  Vector2,
  Vector3,
  type Group,
  type LineSegments,
  type PerspectiveCamera,
  type Points,
} from 'three';
import { HOLOGRAM_POINTER, HOLOGRAM_TIMING } from '../../config/motion.ts';
import { HOLOGRAM_PARTICLES } from '../../config/rendering.ts';
import { PALETTE } from '../../config/palette.ts';
import type { RenderingProfile } from '../../engine/profiles.ts';
import { renderActions } from '../../state/render.ts';
import { addLight } from '../blending.ts';
import { Warm } from '../Warm.tsx';
import { useWarmReady } from '../warmContext.ts';
import { LAYER, layerMask, SHARED } from '../shared.ts';
import { SPHERE_RADIUS } from '../sphere/constants.ts';
import { FORMATION_COUNT, FORMATION_RADIUS, type Formations } from './formations.ts';
import { loadFormations } from './loadFormations.ts';
import { closestPointOnRay, dampToward } from './pointer.ts';
import { hologramFragmentShader, hologramVertexShader } from './shaders.ts';
import { hologramFrameState } from './timeline.ts';

const MAX_PARTICLES = Math.max(...Object.values(HOLOGRAM_PARTICLES));
/**
 * The formations start building as soon as this module loads (with the scene
 * chunk), so the worker runs while WebGL starts up (D-045).
 */
const formationsReady = loadFormations(MAX_PARTICLES, 7);
/** World-space point size. PROVISIONAL (visual tuning). */
const POINT_SIZE = 0.021;
/** Overall particle brightness; kept low to avoid excessive glow (DESIGN_SYSTEM §8). PROVISIONAL */
const INTENSITY = 0.36;
/** Filament brightness in the neural web. PROVISIONAL */
const FILAMENT_OPACITY = 0.24;
/**
 * Fixed backward tilt of the hologram toward the viewer (radians), so the
 * figures open toward the camera; the idle spin turns around this tilted
 * axis. The glass sphere is unaffected. PROVISIONAL (visual tuning)
 */
const HOLOGRAM_TILT = 0.5;
/** A pointer counts as "moving" for this long after its last movement. */
const MOVE_WINDOW_MS = 140;
const CENTREPIECE_MASK = layerMask(LAYER.centrepiece);

interface HologramProps {
  readonly profile: RenderingProfile;
  readonly reducedMotion: boolean;
}

/**
 * The internal hologram: one GPU particle system blending continuously
 * between its formations (FORMATION_ORDER). Only this group rotates; the
 * glass stays clear and plain (owner, 2026-12-07: "transparent, not like earth").
 */
export function Hologram({ profile, reducedMotion }: HologramProps) {
  const [formations, setFormations] = useState<Formations | null>(null);
  const invalidate = useThree((state) => state.invalidate);

  // Generated in a worker so the HTML interface never waits on the main thread.
  useEffect(() => {
    let active = true;
    void formationsReady.then((result) => {
      if (!active) return;
      setFormations(result);
      invalidate();
    });
    return () => {
      active = false;
    };
  }, [invalidate]);

  if (formations === null) return null;
  return (
    <Warm>
      <HologramBody formations={formations} profile={profile} reducedMotion={reducedMotion} />
    </Warm>
  );
}

function HologramBody({
  formations,
  profile,
  reducedMotion,
}: HologramProps & { readonly formations: Formations }) {
  const group = useRef<Group>(null);
  const invalidate = useThree((state) => state.invalidate);

  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(formations.web, 3));
    g.setAttribute('aWeb', new BufferAttribute(formations.web, 3));
    g.setAttribute('aChain', new BufferAttribute(formations.chain, 3));
    g.setAttribute('aAtom', new BufferAttribute(formations.atom, 3));
    g.setAttribute('aCode', new BufferAttribute(formations.code, 3));
    g.setAttribute('aArmillary', new BufferAttribute(formations.armillary, 3));
    g.setAttribute('aKnot', new BufferAttribute(formations.knot, 3));
    g.setAttribute('aScatter', new BufferAttribute(formations.scatter, 3));
    g.setAttribute('aSeed', new BufferAttribute(formations.seeds, 1));
    g.setAttribute('aNode', new BufferAttribute(formations.nodes, 1));
    g.boundingSphere = new Sphere(new Vector3(), FORMATION_RADIUS);
    return g;
  }, [formations]);

  const material = useMemo(
    () =>
      addLight(
        new ShaderMaterial({
          vertexShader: hologramVertexShader,
          fragmentShader: hologramFragmentShader,
          uniforms: {
            uPhase: { value: 0 },
            uAssembly: { value: 0 },
            uTime: { value: 0 },
            uDrift: { value: 1 },
            uPointer: { value: new Vector3(0, 0, 10) },
            uPointerStrength: { value: 0 },
            uRadius: { value: FORMATION_RADIUS },
            uPointSize: { value: POINT_SIZE },
            uSizeScale: { value: 1 },
            uPassScale: SHARED.uPassScale,
            uCyan: { value: new Color(PALETTE.cyan) },
            uViolet: { value: new Color(PALETTE.violet) },
            uCore: { value: new Color(PALETTE.whiteMist) },
            uIntensity: { value: INTENSITY },
          },
        }),
      ),
    [],
  );

  const filamentGeometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(formations.filaments, 3));
    return g;
  }, [formations]);

  const filamentMaterial = useMemo(
    () =>
      addLight(
        new LineBasicMaterial({ color: new Color(PALETTE.cyan), opacity: 0, toneMapped: false }),
      ),
    [],
  );

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
      filamentGeometry.dispose();
      filamentMaterial.dispose();
    },
    [geometry, material, filamentGeometry, filamentMaterial],
  );

  // Lower profiles draw a prefix of the same particles: no reallocation, no recompilation.
  const count = HOLOGRAM_PARTICLES[profile];
  useEffect(() => {
    geometry.setDrawRange(0, count);
    renderActions.hologram({ hologramParticles: count });
    invalidate();
  }, [geometry, count, invalidate]);

  // Pointer and touch input, read from window events (HTML controls stay the hit targets).
  const pointer = useRef({ ndc: new Vector2(), movedAt: -Infinity, pulse: 0, inside: false });
  useEffect(() => {
    const toNdc = (event: PointerEvent) => {
      pointer.current.ndc.set(
        (event.clientX / window.innerWidth) * 2 - 1,
        -(event.clientY / window.innerHeight) * 2 + 1,
      );
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      toNdc(event);
      pointer.current.movedAt = performance.now();
    };
    const onDown = (event: PointerEvent) => {
      if (event.pointerType !== 'touch') return;
      toNdc(event);
      pointer.current.pulse = HOLOGRAM_POINTER.touchPulse;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
    };
  }, []);

  const shown = useWarmReady();
  const startedAt = useRef<number | null>(null);
  const strength = useRef(0);
  const scratch = useMemo(() => ({ raycaster: new Raycaster(), point: new Vector3() }), []);

  // Live objects are reached through refs in the frame loop (R3F pattern).
  const points = useRef<Points>(null);
  const filaments = useRef<LineSegments>(null);

  useFrame((state, delta) => {
    const pointsMaterial = points.current?.material;
    const lineMaterial = filaments.current?.material;
    if (
      !(pointsMaterial instanceof ShaderMaterial) ||
      !(lineMaterial instanceof LineBasicMaterial)
    ) {
      return;
    }
    // The entrance starts when the hologram is first shown, not while it compiles.
    if (!shown) return;
    const now = performance.now();
    startedAt.current ??= now;
    const frame = hologramFrameState(now - startedAt.current, reducedMotion, HOLOGRAM_TIMING);
    const uniforms = pointsMaterial.uniforms;
    const set = (name: string, value: number) => {
      const uniform = uniforms[name];
      if (uniform) uniform.value = value;
    };

    set('uPhase', frame.phase);
    set('uAssembly', frame.assembly);
    set('uTime', reducedMotion ? 0 : (now - startedAt.current) / 1000);
    set('uDrift', reducedMotion ? 0 : 1);
    const camera = state.camera as PerspectiveCamera;
    set(
      'uSizeScale',
      (state.size.height * state.viewport.dpr) / (2 * Math.tan((camera.fov * Math.PI) / 360)),
    );
    if (group.current) group.current.rotation.y = frame.rotation;

    // Pointer influence: the point on the pointer's ray nearest the sphere centre.
    let target = 0;
    if (!reducedMotion) {
      scratch.raycaster.setFromCamera(pointer.current.ndc, camera);
      const { origin, direction } = scratch.raycaster.ray;
      const nearest = closestPointOnRay(
        [origin.x, origin.y, origin.z],
        [direction.x, direction.y, direction.z],
      );
      scratch.point.set(nearest[0], nearest[1], nearest[2]);
      const inside = scratch.point.length() < SPHERE_RADIUS;
      const moving = now - pointer.current.movedAt < MOVE_WINDOW_MS;
      target = inside && moving ? 1 : 0;
      if (pointer.current.pulse > 0 && inside) {
        strength.current = Math.max(strength.current, pointer.current.pulse);
      }
      pointer.current.pulse = 0;
      if (group.current && (inside || strength.current > 0.001)) {
        const local = group.current.worldToLocal(scratch.point.clone());
        (uniforms['uPointer']?.value as Vector3 | undefined)?.copy(local);
      }
    } else {
      strength.current = 0;
    }
    const rate =
      target > strength.current ? HOLOGRAM_POINTER.responseRate : HOLOGRAM_POINTER.releaseRate;
    strength.current = dampToward(strength.current, target, rate, Math.min(delta, 0.1));
    set('uPointerStrength', strength.current);

    // Neural-web filaments fade with the web's share of the blend.
    const segment = Math.floor(frame.phase) % FORMATION_COUNT;
    const blend = frame.phase - Math.floor(frame.phase);
    const webShare = segment === 0 ? 1 - blend : segment === FORMATION_COUNT - 1 ? blend : 0;
    lineMaterial.opacity = FILAMENT_OPACITY * webShare * frame.assembly * frame.assembly;

    renderActions.hologram({
      hologramStage: frame.stage,
      hologramPointer: strength.current > 0.05 ? 'active' : 'idle',
    });
  });

  return (
    <group rotation={[HOLOGRAM_TILT, 0, 0]}>
      <group ref={group}>
        <lineSegments
          ref={filaments}
          geometry={filamentGeometry}
          material={filamentMaterial}
          renderOrder={1}
          layers-mask={CENTREPIECE_MASK}
        />
        <points
          ref={points}
          geometry={geometry}
          material={material}
          renderOrder={1}
          frustumCulled={false}
          layers-mask={CENTREPIECE_MASK}
        />
      </group>
    </group>
  );
}

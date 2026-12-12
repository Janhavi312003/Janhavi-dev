import { useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BufferAttribute, BufferGeometry, ShaderMaterial } from 'three';
import { addLight } from '../blending.ts';
import { useNavigationState } from '../../state/navigation.ts';
import { CAMERA_FOV, homeCameraDistance } from '../camera/homeFraming.ts';
import { homePose } from '../camera/poses.ts';
import { SHARED, SHARED_VERSION } from '../shared.ts';
import { Warm } from '../Warm.tsx';
import { useWarmReady } from '../warmContext.ts';
import { cavernLayout, ROCK_SHAPES, type GlowCluster } from './cavernLayout.ts';
import { glslCommon } from './glsl.ts';
import { rockNoiseGlsl, rockNoiseUniform } from './rockNoise.ts';
import { renderActions } from '../../state/render.ts';
import { loadRocks, type RockShapeSpec } from './loadRocks.ts';

/** Shape library: [seed, icosphere detail, displacement]. Walls get more detail. */
const SHAPES: readonly RockShapeSpec[] = [
  [11, 4, 0.42],
  [23, 4, 0.4],
  [37, 4, 0.36],
  [41, 3, 0.45],
  [53, 3, 0.3],
  [67, 2, 0.32],
];

/**
 * The rock library starts building as soon as this module loads (with the
 * scene chunk), so the worker runs while WebGL starts up instead of after
 * the canvas mounts (D-045: about 0.5 s sooner on an integrated GPU). The
 * geometries live for the whole visit, so they are shared, not disposed.
 */
const rocksReady = loadRocks(SHAPES.slice(0, ROCK_SHAPES));

const rockVertex = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vNormal;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const rockFragment = /* glsl */ `
  uniform float uTime;
  uniform float uCaustics;
  varying vec3 vWorld;
  varying vec3 vNormal;
  ${glslCommon}
  ${rockNoiseGlsl}

  void main() {
    // Rock below the sand is never seen.
    if (vWorld.y < WATER_LEVEL - 0.02) discard;

    // Craggy surface detail from noise, without extra geometry.
    vec3 w = vWorld * 3.2;
    vec3 bump = vec3(rnoise(w.yz), rnoise(w.xz + 7.1), rnoise(w.xy + 3.7)) - 0.5;
    vec3 n = normalize(normalize(vNormal) + bump * 0.7);
    vec3 v = normalize(cameraPosition - vWorld);
    float grain = rnoise(vWorld.xz * 2.1 + vWorld.y * 1.3) * 0.6 + rnoise(vWorld.xy * 6.0) * 0.4;
    float up = max(n.y, 0.0);

    // Reef stone (P3): cool blue-grey, darker in crevices, sunlit from above.
    vec3 col = mix(R_ROCK_DARK, R_ROCK, 0.25 + grain * 0.6);
    float sun = sunlit(n);
    col += R_SUN * sun * sun * (0.18 + grain * 0.22);
    // Algae on the tops, where the light falls.
    col = mix(col, R_ALGAE * (0.7 + grain * 0.6), smoothstep(0.55, 0.95, up) * 0.45);
    // Blue water light from all around fills the shadows.
    col += R_HORIZON * 0.16 * (1.0 - up);
    // Light bouncing up from the sand onto low, downward faces.
    float nearFloor = exp(-max(vWorld.y - WATER_LEVEL, 0.0) / 0.9);
    col += R_SAND * 0.08 * nearFloor * max(-n.y, 0.0);

    // A thin rim separates silhouettes from the water.
    float rim = pow(1.0 - max(dot(n, v), 0.0), 3.5);
    col += R_SHALLOW * rim * 0.14;

    // Caustics on upward faces.
    if (uCaustics > 0.0) {
      float c = rcaustics(vWorld.xz + vWorld.y * 0.3, uTime * 1.3);
      col += R_SUN * c * up * up * 0.38 * uCaustics;
    }

    gl_FragColor = vec4(applyHaze(col, vWorld), 1.0);
    #include <colorspace_fragment>
  }
`;

const glowVertex = /* glsl */ `
  attribute float aSeed;
  attribute float aViolet;
  uniform float uTime;
  uniform float uPointScale;
  uniform float uPassScale;
  varying float vAlpha;
  varying float vViolet;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float pulse = 0.8 + 0.2 * sin(uTime * (0.4 + aSeed * 0.5) + aSeed * 40.0);
    vAlpha = pulse * (0.45 + aSeed * 0.55);
    vViolet = aViolet;
    gl_PointSize = (0.018 + aSeed * 0.03) * uPointScale * uPassScale / max(0.001, -mv.z);
  }
`;

const glowFragment = /* glsl */ `
  varying float vAlpha;
  varying float vViolet;
  ${glslCommon}
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = dot(c, c) * 4.0;
    if (d > 1.0) discard;
    float core = exp(-d * 5.0);
    vec3 col = mix(C_CYAN, C_VIOLET, vViolet) * core * vAlpha * 0.9;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

function glowGeometry(clusters: readonly GlowCluster[]): BufferGeometry {
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const total = clusters.reduce((sum, cluster) => sum + cluster.count, 0);
  const positions = new Float32Array(total * 3);
  const seeds = new Float32Array(total);
  const violet = new Float32Array(total);
  let i = 0;
  for (const cluster of clusters) {
    for (let k = 0; k < cluster.count; k += 1) {
      // Clustered toward the centre, like a bed of small organisms.
      const spread = Math.pow(random(), 1.6);
      const angle = random() * Math.PI * 2;
      positions[i * 3] = cluster.centre[0] + Math.cos(angle) * spread * cluster.spread[0];
      positions[i * 3 + 1] = cluster.centre[1] + random() * cluster.spread[1];
      positions[i * 3 + 2] = cluster.centre[2] + Math.sin(angle) * spread * cluster.spread[2];
      seeds[i] = random();
      violet[i] = cluster.violet ? (random() < 0.85 ? 1 : 0) : random() < 0.15 ? 1 : 0;
      i += 1;
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('aSeed', new BufferAttribute(seeds, 1));
  geometry.setAttribute('aViolet', new BufferAttribute(violet, 1));
  return geometry;
}

/** Cavern walls, overhangs, waterline rocks, distant formations and bioluminescence. */
export function Cavern() {
  const size = useThree((state) => state.size);
  const aspect = size.width / Math.max(1, size.height);

  // Built in a worker; the scene counts as ready once the rocks are on screen.
  const [shapes, setShapes] = useState<readonly BufferGeometry[]>([]);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    let active = true;
    void rocksReady.then((result) => {
      if (!active) return;
      setShapes(result);
      invalidate();
    });
    return () => {
      active = false;
    };
  }, [invalidate]);

  // The scene counts as ready once the environment and its rocks are both
  // compiled and drawn (INTERACTIONS §2: the environment appears first).
  const environmentShown = useWarmReady();
  const [rocksShown, setRocksShown] = useState(false);
  const onRocksShown = useCallback(() => {
    SHARED_VERSION.environment += 1; // cached renders (low profile) refresh
    setRocksShown(true);
  }, []);
  const announced = useRef(false);
  useFrame(() => {
    if (announced.current || !environmentShown || !rocksShown) return;
    announced.current = true;
    // useFrame runs before drawing: announce once this frame is presented.
    requestAnimationFrame(() => {
      renderActions.sceneReady();
    });
  });

  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: rockVertex,
        fragmentShader: rockFragment,
        uniforms: {
          uTime: SHARED.uTime,
          uCaustics: SHARED.uCaustics,
          uRockNoise: rockNoiseUniform(),
        },
      }),
    [],
  );

  // The cavern frames the home view (ARCHITECTURE §7). Rebuilt only when the
  // view changes noticeably (rounded so tiny resizes don't rebuild).
  const homeLayout = useNavigationState((state) => state.layout);
  const home = useMemo(() => (homeLayout ? homePose(homeLayout, CAMERA_FOV) : null), [homeLayout]);
  const viewKey = home
    ? `${String(Math.round(aspect * 50))}:${home.position.map((v) => Math.round(v * 20)).join(',')}`
    : String(Math.round(aspect * 50));
  const layout = useMemo(() => {
    const [key, pose] = viewKey.split(':');
    const a = Number(key) / 50;
    if (!pose) return cavernLayout(a, homeCameraDistance(a));
    const [x = 0, y = 0, z = 0] = pose.split(',').map((v) => Number(v) / 20);
    return cavernLayout(a, z, { x, y });
  }, [viewKey]);

  const glows = useMemo(() => glowGeometry(layout.glows), [layout]);
  const glowMaterial = useMemo(
    () =>
      addLight(
        new ShaderMaterial({
          vertexShader: glowVertex,
          fragmentShader: glowFragment,
          uniforms: {
            uTime: SHARED.uTime,
            uPointScale: SHARED.uPointScale,
            uPassScale: SHARED.uPassScale,
          },
        }),
      ),
    [],
  );

  useEffect(
    () => () => {
      material.dispose();
      glowMaterial.dispose();
    },
    [material, glowMaterial],
  );
  useEffect(
    () => () => {
      glows.dispose();
    },
    [glows],
  );

  return (
    <group>
      {shapes.length > 0 ? (
        <Warm onReady={onRocksShown}>
          <group>
            {layout.rocks.map((rock, index) => {
              const geometry = shapes[rock.shape];
              return geometry ? (
                <mesh
                  key={index}
                  geometry={geometry}
                  material={material}
                  position={rock.position}
                  rotation={rock.rotation}
                  scale={rock.scale}
                />
              ) : null;
            })}
          </group>
        </Warm>
      ) : null}
      <points geometry={glows} material={glowMaterial} frustumCulled={false} renderOrder={-5} />
    </group>
  );
}

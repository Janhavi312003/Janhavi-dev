import {
  BufferAttribute,
  BufferGeometry,
  Color,
  IcosahedronGeometry,
  ShaderMaterial,
  Vector3,
} from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE } from '../../config/palette.ts';
import { addLight } from '../../world/blending.ts';
import { glslCommon } from '../../world/environment/glsl.ts';
import { rockNoiseGlsl, rockNoiseUniform } from '../../world/environment/rockNoise.ts';
import { SHARED } from '../../world/shared.ts';

/**
 * Materials for the destination places (D-032). Every one ends in the
 * environment's own haze (applyHaze), so new objects dissolve into the same
 * blue water as the cave instead of looking pasted on.
 */

const worldVertex = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vNormalW;
  varying vec3 vLocal;
  varying vec2 vUv;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vLocal = position;
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const header = /* glsl */ `
  uniform float uTime;
  uniform float uCaustics;
  uniform float uAppear;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  varying vec3 vLocal;
  varying vec2 vUv;
  ${glslCommon}
  // A place drawn only on the final approach rises out of the water as it
  // comes into range (uAppear 0 to 1, set by Places.tsx) instead of
  // switching on in one frame.
  vec3 emerge(vec3 col, vec3 worldPos) {
    return mix(cavernBackdrop(normalize(worldPos - cameraPosition)), col, uAppear);
  }
`;

/**
 * Reef stone, lit from above and by one nearby glow. Owner, 2026-12-07 ("look
 * real"): layered grain and a bump from the same noise, crevices that hold
 * shadow, sediment and a little algae where light falls, and sunlight plus
 * blue water light instead of a flat tint.
 */
export function stoneMaterial(light: Vector3, lightStrength: number, smooth = 0): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: worldVertex,
    fragmentShader: /* glsl */ `
      ${header}
      ${rockNoiseGlsl}
      uniform vec3 uLight;
      uniform float uLightStrength;
      uniform float uSmooth;
      void main() {
        vec3 n0 = normalize(vNormalW);
        float detail = 1.0 - uSmooth * 0.8;
        // Bump from noise on three planes at two scales (no UVs needed on
        // lumpy rock). rnoise reads a texture: quick to compile (D-049).
        vec3 bump = vec3(
          rnoise(vWorld.yz * 2.4) * 0.65 + rnoise(vWorld.yz * 7.1) * 0.35,
          rnoise(vWorld.xz * 2.4 + 5.2) * 0.65 + rnoise(vWorld.xz * 7.1 + 1.3) * 0.35,
          rnoise(vWorld.xy * 2.4 + 9.1) * 0.65 + rnoise(vWorld.xy * 7.1 + 4.7) * 0.35
        ) - 0.5;
        vec3 n = normalize(n0 + bump * 1.1 * detail);
        float up = clamp(n.y, 0.0, 1.0);

        float big = rfbm(vWorld.xz * 0.9 + vWorld.y * 0.8);
        float fine = rnoise(vWorld.xz * 9.0 + vWorld.y * 7.0);
        // Low noise values are crevices: they keep the light out.
        float cavity = mix(1.0, smoothstep(0.18, 0.62, big), detail);

        vec3 albedo = mix(R_ROCK_DARK, R_ROCK, 0.25 + big * 0.75) * (0.82 + fine * 0.36 * detail);
        // Fine sediment settles on top faces; algae where the light falls.
        albedo = mix(albedo, R_SAND_SHADE * (0.75 + fine * 0.4), smoothstep(0.62, 0.96, up) * 0.4 * detail);
        albedo = mix(albedo, R_ALGAE * 0.7, smoothstep(0.5, 0.9, up) * smoothstep(0.42, 0.7, big) * 0.35 * detail);

        // Sun from above, softened by the water; blue water light all around.
        float sun = sunlit(n);
        float wrap = clamp((dot(n, SUN_DIR) + 0.35) / 1.35, 0.0, 1.0);
        vec3 lighting = R_SUN * (sun * 0.55 + wrap * 0.2) + R_HORIZON * (0.35 + 0.45 * (n.y * 0.5 + 0.5));
        vec3 col = albedo * lighting * (0.4 + 0.6 * cavity);

        // The place's own glow, falling off with distance.
        vec3 toLight = uLight - vWorld;
        float d = length(toLight);
        float lambert = max(dot(n, toLight / d), 0.0);
        col += C_CYAN * uLightStrength * 0.55 * lambert * cavity / (1.0 + d * d * 1.6);
        // Caustics on upward faces.
        float c = rcaustics(vWorld.xz * 0.9, uTime);
        col += R_SUN * c * up * up * 0.2 * uCaustics * cavity;
        gl_FragColor = vec4(emerge(applyHaze(col, vWorld), vWorld), 1.0);
        #include <colorspace_fragment>
      }
    `,
    uniforms: {
      uTime: SHARED.uTime,
      uCaustics: SHARED.uCaustics,
      uLight: { value: light },
      uLightStrength: { value: lightStrength },
      uSmooth: { value: smooth },
      uAppear: { value: 1 },
      uRockNoise: rockNoiseUniform(),
    },
  });
}

/** Crystal: dark facets with a light that rises inside toward the tip. */
export function crystalMaterial(height: number, phase: number): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: worldVertex,
    fragmentShader: /* glsl */ `
      ${header}
      uniform float uHeight;
      uniform float uPhase;
      void main() {
        vec3 n = normalize(vNormalW);
        vec3 v = normalize(cameraPosition - vWorld);
        if (dot(n, v) < 0.0) n = -n;
        float facing = dot(n, v);
        // Glass (owner, 2026-12-07: "look real"): each facet shows the water
        // bent through it and mirrored off it, by Fresnel, with a faint light
        // inside toward the tip instead of an even glow.
        float fresnel = 0.04 + 0.96 * pow(1.0 - facing, 5.0);
        float h = clamp(vLocal.y / uHeight, 0.0, 1.0);
        float pulse = 0.9 + 0.1 * sin(uTime * 0.6 + uPhase);
        vec3 seen = cavernBackdrop(refract(-v, n, 0.75));
        vec3 mirrored = cavernBackdrop(reflect(-v, n));
        vec3 tint = mix(vec3(0.3, 0.7, 0.75), vec3(0.55, 0.95, 1.0), h);
        vec3 body = seen * tint * 0.6 + C_CYAN * pow(h, 5.0) * 0.32 * pulse;
        float glint = pow(max(dot(reflect(-v, n), SUN_DIR), 0.0), 48.0);
        vec3 col = mix(body, mirrored, fresnel) + R_SUN * glint * 0.7;
        gl_FragColor = vec4(emerge(applyHaze(col, vWorld), vWorld), 1.0);
        #include <colorspace_fragment>
      }
    `,
    uniforms: {
      uTime: SHARED.uTime,
      uCaustics: SHARED.uCaustics,
      uHeight: { value: height },
      uPhase: { value: phase },
      uAppear: { value: 1 },
    },
  });
}

/** A line of light on a thin cylinder: brightest down its axis. */
/** `alongX`: the tube's length runs along uv.x (TubeGeometry) instead of uv.y (CylinderGeometry). */
export function glowTubeMaterial(
  strength: number,
  alongX = false,
  colour = PALETTE.cyan,
): ShaderMaterial {
  return addLight(
    new ShaderMaterial({
      vertexShader: worldVertex,
      fragmentShader: /* glsl */ `
        ${header}
        uniform float uStrength;
        uniform vec3 uColour;
        uniform float uAlongX;
        void main() {
          vec3 n = normalize(vNormalW);
          vec3 v = normalize(cameraPosition - vWorld);
          float core = pow(abs(dot(n, v)), 2.5);
          float dist = length(vWorld - cameraPosition);
          float fade = exp(-dist * 0.035);
          // Ends of the tube dissolve.
          float along = mix(vUv.y, vUv.x, uAlongX);
          float ends = smoothstep(0.0, 0.08, along) * smoothstep(1.0, 0.85, along);
          gl_FragColor = vec4(uColour * core * uStrength * fade * ends * uAppear, 1.0);
          #include <colorspace_fragment>
        }
      `,
      uniforms: {
        uTime: SHARED.uTime,
        uCaustics: SHARED.uCaustics,
        uStrength: { value: strength },
        uColour: { value: new Color(colour) },
        uAlongX: { value: alongX ? 1 : 0 },
        uAppear: { value: 1 },
      },
    }),
  );
}

/** Soft round glows (lantern halos, crystal tips, network nodes). */
export function glowPointsMaterial(strength: number): ShaderMaterial {
  return addLight(
    new ShaderMaterial({
      vertexShader: /* glsl */ `
        uniform float uPointScale;
        uniform float uPassScale;
        attribute float aSize;
        varying float vFade;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uPointScale * uPassScale / max(-mv.z, 0.1);
          vFade = exp(-max(-mv.z, 0.0) * 0.04);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uStrength;
        uniform float uAppear;
        uniform vec3 uColour;
        varying float vFade;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          // A small bright core with a faint falloff, like light in water,
          // rather than a large even disc.
          float glow = (exp(-d * d * 22.0) * 0.8 + exp(-d * d * 4.0) * 0.18) * (1.0 - smoothstep(0.7, 1.0, d));
          gl_FragColor = vec4(uColour * glow * uStrength * vFade * uAppear, 1.0);
          #include <colorspace_fragment>
        }
      `,
      uniforms: {
        uPointScale: SHARED.uPointScale,
        uPassScale: SHARED.uPassScale,
        uStrength: { value: strength },
        uColour: { value: new Color(PALETTE.cyan) },
        uAppear: { value: 1 },
      },
    }),
  );
}

/** Faint network lines; per-vertex alpha in `aAlpha`. */
export function networkLineMaterial(strength: number): ShaderMaterial {
  return addLight(
    new ShaderMaterial({
      vertexShader: /* glsl */ `
        attribute float aAlpha;
        varying float vAlpha;
        varying float vFade;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vAlpha = aAlpha;
          vFade = exp(-max(-mv.z, 0.0) * 0.05);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uStrength;
        uniform float uAppear;
        uniform vec3 uColour;
        varying float vAlpha;
        varying float vFade;
        void main() {
          gl_FragColor = vec4(uColour * vAlpha * uStrength * vFade * uAppear, 1.0);
          #include <colorspace_fragment>
        }
      `,
      uniforms: {
        uStrength: { value: strength },
        uColour: { value: new Color(PALETTE.cyan) },
        uAppear: { value: 1 },
      },
    }),
  );
}

/** Points with a per-vertex world size (`aSize`). */
export function sizedPoints(
  positions: readonly Vector3[],
  sizes: readonly number[],
): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(positions.flatMap((p) => [p.x, p.y, p.z])), 3),
  );
  geometry.setAttribute('aSize', new BufferAttribute(new Float32Array(sizes), 1));
  return geometry;
}

/** Deterministic pseudo-random numbers, so places look the same every visit. */
export function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A lumpy rock: an icosphere pushed in and out along smooth noise. */
export function rockGeometry(seed: number, roughness = 0.28): BufferGeometry {
  // Shared vertices give smooth normals; the raw icosphere shades faceted.
  const geometry = mergeVertices(
    new IcosahedronGeometry(1, 5).deleteAttribute('uv').deleteAttribute('normal'),
  );
  const rand = random(seed);
  const waves = Array.from({ length: 6 }, () => ({
    dir: new Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(),
    freq: 1.5 + rand() * 3.5,
    phase: rand() * Math.PI * 2,
    amp: (0.35 + rand() * 0.65) / 6,
  }));
  const position = geometry.getAttribute('position');
  const v = new Vector3();
  for (let i = 0; i < position.count; i += 1) {
    v.fromBufferAttribute(position, i).normalize();
    let offset = 0;
    for (const w of waves) offset += Math.sin(v.dot(w.dir) * w.freq * 3 + w.phase) * w.amp;
    v.multiplyScalar(1 + offset * roughness * 3);
    position.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

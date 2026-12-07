/**
 * Hologram particle shaders (approach A, ARCHITECTURE §8): each particle
 * blends between its six procedurally generated targets on the GPU. The
 * CPU only updates a handful of uniforms per frame.
 */

export const hologramVertexShader = /* glsl */ `
  attribute vec3 aWeb;
  attribute vec3 aChain;
  attribute vec3 aAtom;
  attribute vec3 aCode;
  attribute vec3 aArmillary;
  attribute vec3 aKnot;
  attribute vec3 aScatter;
  attribute float aSeed;
  attribute float aNode;

  uniform float uPhase;          // 0..6: web -> chain -> atom -> code -> armillary -> knot -> web
  uniform float uAssembly;       // 0..1 first-load assembly
  uniform float uTime;           // seconds, for organic drift
  uniform float uDrift;          // 0 under reduced motion
  uniform vec3 uPointer;         // hologram-local influence point
  uniform float uPointerStrength;
  uniform float uRadius;         // particles never leave the sphere
  uniform float uPointSize;      // world-space size
  uniform float uSizeScale;      // drawing-buffer height / (2 tan(fov / 2))
  uniform float uPassScale;      // smaller render targets (reflection) scale points down

  varying float vSeed;
  varying float vNode;
  varying float vGlow;

  const float STAGGER = 0.35;

  vec3 formation(float index) {
    float k = mod(index, 6.0);
    if (k < 0.5) return aWeb;
    if (k < 1.5) return aChain;
    if (k < 2.5) return aAtom;
    if (k < 3.5) return aCode;
    if (k < 4.5) return aArmillary;
    return aKnot;
  }

  float webWeight(float segment, float t) {
    float k = mod(segment, 6.0);
    if (k < 0.5) return 1.0 - t;   // leaving the web
    if (k > 4.5) return t;         // returning to the web
    return 0.0;
  }

  void main() {
    float segment = floor(uPhase);
    float blend = uPhase - segment;

    // Staggered departure: each particle leaves on its own delay, so
    // formations dissolve into each other rather than swapping.
    float t = clamp(blend * (1.0 + STAGGER) - aSeed * STAGGER, 0.0, 1.0);
    t = t * t * (3.0 - 2.0 * t);
    vec3 p = mix(formation(segment), formation(segment + 1.0), t);

    // Organic drift, strongest mid-migration.
    float travel = t * (1.0 - t);
    float amplitude = (0.01 + travel * 0.11) * uDrift;
    p += amplitude * vec3(
      sin(uTime * 0.71 + aSeed * 31.0),
      sin(uTime * 0.59 + aSeed * 17.0 + 1.3),
      sin(uTime * 0.83 + aSeed * 23.0 + 2.1)
    );

    // First-load assembly from scattered particles (staggered ease-out).
    float a = clamp(uAssembly * (1.0 + STAGGER) - aSeed * STAGGER, 0.0, 1.0);
    a = 1.0 - pow(1.0 - a, 4.0);
    p = mix(aScatter, p, a);

    // Gentle pointer displacement; particles return as the strength decays.
    vec3 away = p - uPointer;
    float distance2 = dot(away, away);
    float falloff = exp(-distance2 / 0.16);
    p += normalize(away + vec3(1e-5)) * falloff * uPointerStrength * 0.2;

    // Keep every particle inside the glass.
    float len = length(p);
    if (len > uRadius) p *= uRadius / len;

    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float node = aNode * webWeight(segment, t);
    float size = uPointSize * (0.55 + aSeed * 0.9) * (1.0 + node * 0.45);
    gl_PointSize = size * uSizeScale * uPassScale / max(0.001, -mvPosition.z);

    vSeed = aSeed;
    vNode = node;
    vGlow = falloff * uPointerStrength;
  }
`;

export const hologramFragmentShader = /* glsl */ `
  uniform vec3 uCyan;
  uniform vec3 uViolet;
  uniform vec3 uCore;
  uniform float uIntensity;

  varying float vSeed;
  varying float vNode;
  varying float vGlow;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r = length(c);
    if (r > 0.5) discard;
    float falloff = pow(smoothstep(0.5, 0.0, r), 2.2);

    // Cyan dominant; violet a restrained accent (DESIGN_SYSTEM §1).
    vec3 colour = mix(uCyan, uViolet, step(0.84, vSeed) * 0.85);
    colour = mix(colour, uCore, clamp(vNode * 0.55 + vGlow * 0.4, 0.0, 1.0));

    float alpha = falloff * uIntensity * (0.6 + vNode * 0.4);
    gl_FragColor = vec4(colour * alpha, 1.0);
    #include <colorspace_fragment>
  }
`;

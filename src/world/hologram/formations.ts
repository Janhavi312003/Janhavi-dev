/**
 * Procedurally generated target formations for the hologram (ARCHITECTURE §8,
 * approach A): a neural web (BLUEPRINT §4), three that speak to the owner's
 * work (D-042): a chain of blocks (Web3), a </> code mark (development) and a
 * torus knot (engineering), two scientific instruments (owner, 2026-12-07:
 * "a scientific figure inside the sphere"): an atomic orbital model and an
 * armillary sphere with measurement ticks, and a lotus on its leaf (owner,
 * 2026-12-10: "add the lotus figure"; D-053), which follows the web. Three
 * more (owner, 2026-12-11: "add some more hologram images", D-054): a dotted
 * globe with arcs between places (networks), a DNA double helix (science) and
 * a three-layer stack (full-stack work). Original figures in the spirit of a
 * lab hologram, not copied from any film, product or portfolio.
 *
 * Every formation is a layout for the same particles (index-stable), so the
 * shader blends particle i between formations. Particles are paired by
 * azimuth so morphs read as a dissolve, then shuffled with one shared
 * permutation so any prefix (lower profiles) still covers every shape.
 */

/** Particles stay inside this radius; the glass sphere is slightly larger. */
export const FORMATION_RADIUS = 1.08;

/**
 * The cycle order; the shader, the geometry, the worker and the timeline all
 * follow it. Round figures are kept apart so neighbours read differently.
 */
export const FORMATION_ORDER = [
  'web',
  'lotus',
  'globe',
  'chain',
  'atom',
  'helix',
  'code',
  'stack',
  'armillary',
  'knot',
] as const;
export const FORMATION_COUNT = FORMATION_ORDER.length;

export type FormationName = (typeof FORMATION_ORDER)[number];

/** The vertex attribute that carries a formation's targets: web -> aWeb. */
export function formationAttribute(name: FormationName): string {
  return `a${name.charAt(0).toUpperCase()}${name.slice(1)}`;
}

export type Formations = Readonly<Record<FormationName, Float32Array>> & {
  /** Scattered start positions for the first-load assembly. */
  readonly scatter: Float32Array;
  /** 0..1 per particle: varies size, colour and departure time. */
  readonly seeds: Float32Array;
  /** 1 where a web particle sits on a glowing node. */
  readonly nodes: Float32Array;
  /** Filament segments between web nodes: [x1, y1, z1, x2, y2, z2, ...]. */
  readonly filaments: Float32Array;
};

type Vec3 = [number, number, number];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(random: () => number): number {
  const u = Math.max(random(), 1e-9);
  const v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function randomInBall(random: () => number, radius: number): Vec3 {
  const u = random();
  const cosTheta = 2 * random() - 1;
  const phi = 2 * Math.PI * random();
  const r = radius * Math.cbrt(u);
  const sinTheta = Math.sqrt(1 - cosTheta * cosTheta);
  return [r * sinTheta * Math.cos(phi), r * cosTheta, r * sinTheta * Math.sin(phi)];
}

function clampToRadius(p: Vec3): Vec3 {
  const length = Math.hypot(p[0], p[1], p[2]);
  if (length <= FORMATION_RADIUS) return p;
  const scale = FORMATION_RADIUS / length;
  return [p[0] * scale, p[1] * scale, p[2] * scale];
}

// ---------------------------------------------------------------- web

function neuralWeb(count: number, random: () => number) {
  const nodes: Vec3[] = [[0, 0, 0]];
  let attempts = 0;
  while (nodes.length < 34 && attempts < 5000) {
    attempts += 1;
    const candidate = randomInBall(random, 0.98);
    if (
      nodes.every(
        (node) =>
          Math.hypot(node[0] - candidate[0], node[1] - candidate[1], node[2] - candidate[2]) > 0.24,
      )
    ) {
      nodes.push(candidate);
    }
  }

  // Connect each node to its three nearest neighbours.
  const edges: [number, number][] = [];
  const seen = new Set<string>();
  nodes.forEach((node, i) => {
    const nearest = nodes
      .map((other, j) => ({
        j,
        d: Math.hypot(node[0] - other[0], node[1] - other[1], node[2] - other[2]),
      }))
      .filter((entry) => entry.j !== i)
      .sort((a, b) => a.d - b.d)
      .slice(0, 3);
    for (const { j } of nearest) {
      const key = i < j ? `${String(i)}-${String(j)}` : `${String(j)}-${String(i)}`;
      if (!seen.has(key)) {
        seen.add(key);
        edges.push([i, j]);
      }
    }
  });

  const lengths = edges.map(([i, j]) => {
    const a = nodes[i] ?? [0, 0, 0];
    const b = nodes[j] ?? [0, 0, 0];
    return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  });
  const total = lengths.reduce((sum, length) => sum + length, 0);

  const points: Vec3[] = [];
  const nodeFlags: number[] = [];
  // A small share per node keeps nodes glowing without blowing out to white.
  const nodeShare = Math.round(count * 0.05);
  for (let i = 0; i < count; i += 1) {
    if (i < nodeShare) {
      const node = nodes[i % nodes.length] ?? [0, 0, 0];
      const spread = 0.03;
      points.push(
        clampToRadius([
          node[0] + gaussian(random) * spread,
          node[1] + gaussian(random) * spread,
          node[2] + gaussian(random) * spread,
        ]),
      );
      nodeFlags.push(1);
      continue;
    }
    // Pick an edge proportionally to its length, then a point along it.
    let pick = random() * total;
    let edgeIndex = 0;
    for (; edgeIndex < lengths.length - 1; edgeIndex += 1) {
      pick -= lengths[edgeIndex] ?? 0;
      if (pick <= 0) break;
    }
    const [ia, ib] = edges[edgeIndex] ?? [0, 0];
    const a = nodes[ia] ?? [0, 0, 0];
    const b = nodes[ib] ?? [0, 0, 0];
    const t = random();
    const jitter = 0.01;
    points.push(
      clampToRadius([
        a[0] + (b[0] - a[0]) * t + gaussian(random) * jitter,
        a[1] + (b[1] - a[1]) * t + gaussian(random) * jitter,
        a[2] + (b[2] - a[2]) * t + gaussian(random) * jitter,
      ]),
    );
    nodeFlags.push(0);
  }

  const filaments: number[] = [];
  for (const [i, j] of edges) {
    const a = nodes[i] ?? [0, 0, 0];
    const b = nodes[j] ?? [0, 0, 0];
    filaments.push(...a, ...b);
  }
  return { points, nodeFlags, filaments };
}

// ---------------------------------------------------------------- instruments

/** A point on a circle of radius r in the plane spanned by unit vectors u, v. */
function onCircle(u: Vec3, v: Vec3, r: number, angle: number): Vec3 {
  const c = Math.cos(angle) * r;
  const s = Math.sin(angle) * r;
  return [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s];
}

function jitter(p: Vec3, random: () => number, spread: number): Vec3 {
  return [
    p[0] + gaussian(random) * spread,
    p[1] + gaussian(random) * spread,
    p[2] + gaussian(random) * spread,
  ];
}

/**
 * Atomic orbital model: a packed nucleus, three elliptical electron orbits at
 * 60° to one another (tilted for depth), and one bright electron on each.
 */
function atomModel(count: number, random: () => number): Vec3[] {
  const nucleons: Vec3[] = Array.from({ length: 14 }, () => randomInBall(random, 0.13));
  const orbits = [0, 1, 2].map((k) => {
    const turn = (k * Math.PI) / 3;
    const tilt = 0.35;
    // Ellipse axes: long axis in the xy plane at `turn`, short axis tipped toward z.
    const major: Vec3 = [Math.cos(turn), Math.sin(turn), 0];
    const minor: Vec3 = [
      -Math.sin(turn) * Math.cos(tilt),
      Math.cos(turn) * Math.cos(tilt),
      Math.sin(tilt),
    ];
    return { major, minor, electron: random() * Math.PI * 2 };
  });
  const at = (orbit: (typeof orbits)[number], angle: number): Vec3 => {
    const a = Math.cos(angle) * 0.98;
    const b = Math.sin(angle) * 0.34;
    return [
      orbit.major[0] * a + orbit.minor[0] * b,
      orbit.major[1] * a + orbit.minor[1] * b,
      orbit.major[2] * a + orbit.minor[2] * b,
    ];
  };
  const points: Vec3[] = [];
  for (let i = 0; i < count; i += 1) {
    const roll = random();
    const orbit = orbits[i % 3] ?? orbits[0];
    if (!orbit) continue;
    if (roll < 0.2) {
      const nucleon = nucleons[Math.floor(random() * nucleons.length)] ?? [0, 0, 0];
      points.push(clampToRadius(jitter(nucleon, random, 0.035)));
    } else if (roll < 0.3) {
      points.push(clampToRadius(jitter(at(orbit, orbit.electron), random, 0.03)));
    } else {
      points.push(clampToRadius(jitter(at(orbit, random() * Math.PI * 2), random, 0.008)));
    }
  }
  return points;
}

/**
 * Armillary sphere: equator, two meridians, an ecliptic ring tilted 23.4°,
 * two tropics, degree ticks around the equator, a polar axis and a small core.
 */
function armillarySphere(count: number, random: () => number): Vec3[] {
  const r = 0.95;
  const e = (23.4 * Math.PI) / 180;
  const X: Vec3 = [1, 0, 0];
  const Y: Vec3 = [0, 1, 0];
  const Z: Vec3 = [0, 0, 1];
  const rings: { u: Vec3; v: Vec3; r: number; y: number }[] = [
    { u: X, v: Z, r, y: 0 },
    { u: X, v: Y, r, y: 0 },
    { u: Z, v: Y, r, y: 0 },
    { u: X, v: [0, Math.sin(e), Math.cos(e)], r, y: 0 },
    { u: X, v: Z, r: Math.sqrt(r * r - 0.38 * 0.38), y: 0.38 },
    { u: X, v: Z, r: Math.sqrt(r * r - 0.38 * 0.38), y: -0.38 },
  ];
  const points: Vec3[] = [];
  for (let i = 0; i < count; i += 1) {
    const roll = random();
    if (roll < 0.68) {
      const ring = rings[Math.floor(random() * rings.length)] ?? rings[0];
      if (!ring) continue;
      const p = onCircle(ring.u, ring.v, ring.r, random() * Math.PI * 2);
      points.push(clampToRadius(jitter([p[0], p[1] + ring.y, p[2]], random, 0.006)));
    } else if (roll < 0.82) {
      // 36 ticks, every 10°; every third one is longer.
      const tick = Math.floor(random() * 36);
      const angle = (tick / 36) * Math.PI * 2;
      const length = tick % 3 === 0 ? 0.11 : 0.06;
      const along = r + 0.01 + random() * length;
      points.push(clampToRadius(jitter(onCircle(X, Z, along, angle), random, 0.004)));
    } else if (roll < 0.9) {
      points.push(clampToRadius(jitter([0, (random() * 2 - 1) * 1.02, 0], random, 0.006)));
    } else {
      points.push(clampToRadius(randomInBall(random, 0.1)));
    }
  }
  return points;
}

function onSegment(a: Vec3, b: Vec3, random: () => number, thickness: number): Vec3 {
  const t = random();
  return [
    a[0] + (b[0] - a[0]) * t + gaussian(random) * thickness,
    a[1] + (b[1] - a[1]) * t + gaussian(random) * thickness,
    a[2] + (b[2] - a[2]) * t + gaussian(random) * thickness,
  ];
}

/** Four linked blocks rising on a gentle curve: a blockchain, drawn in light. */
function blockChain(count: number, random: () => number): Vec3[] {
  const blocks = 4;
  const half = 0.17;
  const centres: Vec3[] = Array.from({ length: blocks }, (_, i) => {
    const t = i / (blocks - 1) - 0.5;
    return [t * 1.45, t * 0.55, Math.sin(t * Math.PI) * 0.18];
  });
  const corners = (c: Vec3, k: number): Vec3[] => {
    // Each block turned a little more than the last.
    const a = 0.35 + k * 0.4;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const out: Vec3[] = [];
    for (const x of [-half, half])
      for (const y of [-half, half])
        for (const z of [-half, half])
          out.push([c[0] + x * cos - z * sin, c[1] + y, c[2] + x * sin + z * cos]);
    return out;
  };
  // Cube edges: corner pairs that differ in exactly one axis.
  const edges: [number, number][] = [];
  for (let i = 0; i < 8; i += 1)
    for (let j = i + 1; j < 8; j += 1) {
      const diff = i ^ j;
      if (diff === 1 || diff === 2 || diff === 4) edges.push([i, j]);
    }
  const cubes = centres.map((c, k) => corners(c, k));
  const points: Vec3[] = [];
  for (let i = 0; i < count; i += 1) {
    const roll = random();
    if (roll < 0.12) {
      // The links between blocks.
      const k = Math.floor(random() * (blocks - 1));
      const a = centres[k] ?? [0, 0, 0];
      const b = centres[k + 1] ?? [0, 0, 0];
      points.push(clampToRadius(onSegment(a, b, random, 0.008)));
      continue;
    }
    const cube = cubes[Math.floor(random() * blocks)] ?? [];
    if (roll < 0.22) {
      // Brighter corners: small clusters at each vertex.
      const corner = cube[Math.floor(random() * 8)] ?? [0, 0, 0];
      points.push(
        clampToRadius([
          corner[0] + gaussian(random) * 0.012,
          corner[1] + gaussian(random) * 0.012,
          corner[2] + gaussian(random) * 0.012,
        ]),
      );
      continue;
    }
    const [ia, ib] = edges[Math.floor(random() * edges.length)] ?? [0, 1];
    points.push(
      clampToRadius(onSegment(cube[ia] ?? [0, 0, 0], cube[ib] ?? [0, 0, 0], random, 0.006)),
    );
  }
  return points;
}

// ---------------------------------------------------------------- code

/** The </> mark, as strokes of light with a little depth. */
function codeMark(count: number, random: () => number): Vec3[] {
  const strokes: [Vec3, Vec3][] = [
    // <
    [
      [-0.38, 0.36, 0],
      [-0.86, 0, 0],
    ],
    [
      [-0.86, 0, 0],
      [-0.38, -0.36, 0],
    ],
    // /
    [
      [0.2, 0.52, 0],
      [-0.2, -0.52, 0],
    ],
    // >
    [
      [0.38, 0.36, 0],
      [0.86, 0, 0],
    ],
    [
      [0.86, 0, 0],
      [0.38, -0.36, 0],
    ],
  ];
  const lengths = strokes.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  const points: Vec3[] = [];
  for (let i = 0; i < count; i += 1) {
    let pick = random() * total;
    let k = 0;
    for (; k < lengths.length - 1; k += 1) {
      pick -= lengths[k] ?? 0;
      if (pick <= 0) break;
    }
    const [a, b] = strokes[k] ??
      strokes[0] ?? [
        [0, 0, 0],
        [0, 0, 0],
      ];
    const p = onSegment(a, b, random, 0.014);
    // Front and back faces brighter than the middle: reads as a solid glyph.
    p[2] = (random() < 0.5 ? -1 : 1) * 0.07 * Math.sqrt(random());
    points.push(clampToRadius(p));
  }
  return points;
}

// ---------------------------------------------------------------- knot

/** A (2, 3) torus knot: one continuous line that never crosses itself. */
function torusKnot(count: number, random: () => number): Vec3[] {
  const major = 0.58;
  const minor = 0.26;
  const tube = 0.045;
  const points: Vec3[] = [];
  for (let i = 0; i < count; i += 1) {
    const t = random() * Math.PI * 2;
    const r = major + minor * Math.cos(3 * t);
    const centre: Vec3 = [r * Math.cos(2 * t), minor * Math.sin(3 * t), r * Math.sin(2 * t)];
    // A thin tube with a brighter edge.
    const spread = random() < 0.5 ? tube : tube * 0.4;
    points.push(
      clampToRadius([
        centre[0] + gaussian(random) * spread * 0.5,
        centre[1] + gaussian(random) * spread * 0.5,
        centre[2] + gaussian(random) * spread * 0.5,
      ]),
    );
  }
  return points;
}

// ---------------------------------------------------------------- lotus

/** Height of the lotus's leaf, the disc of light the flower rests on. */
export const LOTUS_LEAF_Y = -0.22;
const LOTUS_BASE_Y = LOTUS_LEAF_Y + 0.1;
const LOTUS_LEAF_RADIUS = 0.82;

interface PetalRing {
  readonly petals: number;
  /** Azimuth of the first petal (radians). */
  readonly offset: number;
  /** Lean from upright at the base (radians); `bend` adds to it toward the tip. */
  readonly tilt: number;
  readonly bend: number;
  readonly length: number;
  readonly width: number;
  /** Distance of the petal's base from the axis. */
  readonly base: number;
  /** How far the edges curl in toward the axis. */
  readonly cup: number;
}

/** Inner petals nearly closed round the seed pod; outer ones opening wide. */
const LOTUS_RINGS: readonly PetalRing[] = [
  {
    petals: 4,
    offset: 0.4,
    tilt: 0.18,
    bend: -0.12,
    length: 0.62,
    width: 0.17,
    base: 0.05,
    cup: 0.07,
  },
  {
    petals: 6,
    offset: 0,
    tilt: 0.58,
    bend: 0.04,
    length: 0.66,
    width: 0.21,
    base: 0.09,
    cup: 0.08,
  },
  {
    petals: 8,
    offset: Math.PI / 8,
    tilt: 1.08,
    bend: 0.16,
    length: 0.58,
    width: 0.2,
    base: 0.13,
    cup: 0.07,
  },
];

/** A point on a petal: u runs base (0) to tip (1), v edge (-1) to edge (1). */
function petalPoint(ring: PetalRing, phi: number, u: number, v: number): Vec3 {
  const lean = ring.tilt + ring.bend * u * 0.5; // mean lean from the base to u
  const angle = ring.tilt + ring.bend * u; // lean at u
  const reach = ring.length * u;
  // Widest past the middle, pointed at the tip, narrow at the base.
  const shape = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 0.75);
  const across = ring.width * shape * v;
  // Edges curl toward the axis, so each petal reads as a cupped bowl.
  const curl = ring.cup * v * v * shape;
  const r = ring.base + reach * Math.sin(lean) - Math.cos(angle) * curl;
  const y = LOTUS_BASE_Y + reach * Math.cos(lean) + Math.sin(angle) * curl;
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  return [c * r - s * across, y, s * r + c * across];
}

/**
 * A lotus open on its leaf, drawn in strokes of light like the other figures:
 * three rings of petals (outlines brightest, a midrib and a faint fill), a
 * seed pod ringed with stamens, a round leaf with veins, and a faint stem.
 * It uses its own random stream, so adding it leaves the other figures as
 * they were.
 */
function lotusFlower(count: number, random: () => number): Vec3[] {
  const weights = LOTUS_RINGS.map((ring) => ring.petals * ring.length);
  const weightSum = weights.reduce((sum, w) => sum + w, 0);
  const thin = (p: Vec3, spread: number): Vec3 =>
    clampToRadius([
      p[0] + gaussian(random) * spread,
      p[1] + gaussian(random) * spread,
      p[2] + gaussian(random) * spread,
    ]);
  const points: Vec3[] = [];

  for (let i = 0; i < count; i += 1) {
    const pick = random();
    if (pick < 0.72) {
      // Petals: mostly outlines, so each petal reads as a stroke of light.
      let w = random() * weightSum;
      let index = 0;
      for (; index < LOTUS_RINGS.length - 1; index += 1) {
        w -= weights[index] ?? 0;
        if (w <= 0) break;
      }
      const ring = LOTUS_RINGS[index] ?? LOTUS_RINGS[0];
      if (!ring) continue;
      const k = Math.floor(random() * ring.petals);
      const phi = ring.offset + (k / ring.petals) * Math.PI * 2 + (random() - 0.5) * 0.04;
      const part = random();
      if (part < 0.72) {
        // Outlines start just above the base, where all the petals meet, so
        // the heart of the flower does not burn into one bright knot.
        const u = 0.12 + random() * 0.88;
        points.push(thin(petalPoint(ring, phi, u, random() < 0.5 ? -1 : 1), 0.006));
      } else if (part < 0.8) {
        points.push(thin(petalPoint(ring, phi, 0.05 + random() * 0.85, 0), 0.005));
      } else {
        points.push(thin(petalPoint(ring, phi, Math.sqrt(random()), random() * 2 - 1), 0.004));
      }
    } else if (pick < 0.79) {
      // Seed pod (a flat top with seed dots) and the stamens round it.
      const theta = random() * Math.PI * 2;
      const part = random();
      if (part < 0.35) {
        points.push(
          thin([0.08 * Math.cos(theta), LOTUS_BASE_Y + 0.16, 0.08 * Math.sin(theta)], 0.004),
        );
      } else if (part < 0.55) {
        const seed = Math.floor(random() * 7);
        const a = (seed / 7) * Math.PI * 2;
        const r = seed === 0 ? 0 : 0.045;
        points.push(thin([r * Math.cos(a), LOTUS_BASE_Y + 0.165, r * Math.sin(a)], 0.006));
      } else {
        const t = random();
        const r = 0.085 + t * 0.05;
        points.push(
          thin([r * Math.cos(theta), LOTUS_BASE_Y + 0.03 + t * 0.11, r * Math.sin(theta)], 0.004),
        );
      }
    } else if (pick < 0.965) {
      // The leaf: a wavy rim, veins from the centre, edges lifted a little.
      const theta = random() * Math.PI * 2;
      const onRim = random() < 0.65;
      const vein = Math.floor(random() * 9);
      const a = onRim ? theta : (vein / 9) * Math.PI * 2 + 0.2;
      const r = onRim
        ? LOTUS_LEAF_RADIUS * (1 + 0.025 * Math.sin(5 * theta + 0.7))
        : (0.1 + random() * 0.85) * LOTUS_LEAF_RADIUS;
      const lift = 0.05 * (r / LOTUS_LEAF_RADIUS) ** 2;
      points.push(thin([r * Math.cos(a), LOTUS_LEAF_Y + lift, r * Math.sin(a)], 0.005));
    } else {
      // The leaf's stem, faint and curving away into the water, so it reads
      // as a stem and not as a trunk under the flower.
      const t = random();
      points.push(thin([0.14 * t * t, LOTUS_LEAF_Y - t * (LOTUS_LEAF_Y + 0.92), 0], 0.008));
    }
  }
  return points;
}

// ---------------------------------------------------------------- globe

/** Radius of the globe's dotted shell; its arcs rise above it. */
export const GLOBE_RADIUS = 0.84;

/** Spherical interpolation between two unit vectors. */
function slerp(a: Vec3, b: Vec3, t: number): Vec3 {
  const dot = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const omega = Math.acos(dot);
  const sin = Math.sin(omega);
  const wa = Math.sin((1 - t) * omega) / sin;
  const wb = Math.sin(t * omega) / sin;
  return [a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb, a[2] * wa + b[2] * wb];
}

/**
 * A dotted globe: light gathered on evenly spread sites over a shell (a
 * Fibonacci lattice), an equator, and seven arcs that lift off the surface
 * between distant places, brightest where they land.
 */
function dottedGlobe(count: number, random: () => number): Vec3[] {
  const sites = 360;
  const golden = Math.PI * (3 - Math.sqrt(5));
  const unit: Vec3[] = Array.from({ length: sites }, (_, i) => {
    const y = 1 - ((i + 0.5) / sites) * 2;
    const r = Math.sqrt(1 - y * y);
    return [Math.cos(i * golden) * r, y, Math.sin(i * golden) * r];
  });
  const arcs: [Vec3, Vec3][] = [];
  while (arcs.length < 7) {
    const a = unit[Math.floor(random() * sites)] ?? [0, 1, 0];
    const b = unit[Math.floor(random() * sites)] ?? [0, -1, 0];
    const angle = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
    if (angle > 0.9 && angle < 1.9) arcs.push([a, b]);
  }
  const scale = (p: Vec3, r: number): Vec3 => [p[0] * r, p[1] * r, p[2] * r];
  const points: Vec3[] = [];
  for (let i = 0; i < count; i += 1) {
    const roll = random();
    if (roll < 0.58) {
      const site = unit[Math.floor(random() * sites)] ?? [0, 1, 0];
      points.push(clampToRadius(jitter(scale(site, GLOBE_RADIUS), random, 0.007)));
    } else if (roll < 0.66) {
      const angle = random() * Math.PI * 2;
      const p: Vec3 = [Math.cos(angle) * GLOBE_RADIUS, 0, Math.sin(angle) * GLOBE_RADIUS];
      points.push(clampToRadius(jitter(p, random, 0.004)));
    } else {
      const [a, b] = arcs[Math.floor(random() * arcs.length)] ?? [
        unit[0] ?? [0, 1, 0],
        unit[1] ?? [0, 1, 0],
      ];
      if (roll < 0.92) {
        const t = random();
        const lift = GLOBE_RADIUS * (1 + 0.28 * Math.sin(Math.PI * t));
        points.push(clampToRadius(jitter(scale(slerp(a, b, t), lift), random, 0.005)));
      } else {
        const end = random() < 0.5 ? a : b;
        points.push(clampToRadius(jitter(scale(end, GLOBE_RADIUS), random, 0.014)));
      }
    }
  }
  return points;
}

// ---------------------------------------------------------------- helix

/** Distance of the helix's two strands from its upright axis. */
export const HELIX_RADIUS = 0.3;
const HELIX_HALF_HEIGHT = 0.92;
const HELIX_TURNS = 2.25;
/** The second strand trails the first, leaving a major and a minor groove. */
const HELIX_GROOVE = Math.PI * 0.78;

function strandPoint(strand: 0 | 1, y: number): Vec3 {
  const angle =
    ((y + HELIX_HALF_HEIGHT) / (2 * HELIX_HALF_HEIGHT)) * HELIX_TURNS * Math.PI * 2 +
    strand * HELIX_GROOVE;
  return [Math.cos(angle) * HELIX_RADIUS, y, Math.sin(angle) * HELIX_RADIUS];
}

/**
 * A DNA double helix: two strands winding round an upright axis, twenty base
 * pairs as rungs (each split in the middle, as the two bases meet), and a
 * brighter bead where every rung joins a strand.
 */
function doubleHelix(count: number, random: () => number): Vec3[] {
  const rungs = 20;
  const rungY = (k: number) => -HELIX_HALF_HEIGHT + ((k + 0.5) / rungs) * 2 * HELIX_HALF_HEIGHT;
  const points: Vec3[] = [];
  for (let i = 0; i < count; i += 1) {
    const roll = random();
    if (roll < 0.56) {
      const y = (random() * 2 - 1) * HELIX_HALF_HEIGHT;
      points.push(clampToRadius(jitter(strandPoint(random() < 0.5 ? 0 : 1, y), random, 0.01)));
      continue;
    }
    const y = rungY(Math.floor(random() * rungs));
    const a = strandPoint(0, y);
    const b = strandPoint(1, y);
    if (roll < 0.9) {
      // Each half of the base pair, with a small gap where they meet.
      const half = random() < 0.5;
      const t = half ? 0.06 + random() * 0.38 : 0.56 + random() * 0.38;
      const p: Vec3 = [a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t];
      points.push(clampToRadius(jitter(p, random, 0.005)));
    } else {
      points.push(clampToRadius(jitter(random() < 0.5 ? a : b, random, 0.016)));
    }
  }
  return points;
}

// ---------------------------------------------------------------- stack

/** Heights of the stack's three layers, bottom to top. */
export const STACK_LEVELS = [-0.4, 0, 0.4] as const;
const STACK_HALF = 0.52;

/**
 * Full-stack work as three layers of light, bottom to top: data (a ring, like
 * a disk), services (a three-by-three grid of nodes and links) and interface
 * (a screen's inner frame). Square plates with bright corners, joined at the
 * corners by dashed uprights that read as data moving between layers.
 */
function layerStack(count: number, random: () => number): Vec3[] {
  const h = STACK_HALF;
  const corners: [number, number][] = [
    [-h, -h],
    [h, -h],
    [h, h],
    [-h, h],
  ];
  const level = () => Math.floor(random() * STACK_LEVELS.length);
  const yOf = (k: number) => STACK_LEVELS[k] ?? 0;
  const points: Vec3[] = [];
  for (let i = 0; i < count; i += 1) {
    const roll = random();
    if (roll < 0.42) {
      // Plate outlines.
      const k = level();
      const side = Math.floor(random() * 4);
      const [x1, z1] = corners[side] ?? [0, 0];
      const [x2, z2] = corners[(side + 1) % 4] ?? [0, 0];
      const t = random();
      points.push(
        clampToRadius(jitter([x1 + (x2 - x1) * t, yOf(k), z1 + (z2 - z1) * t], random, 0.006)),
      );
    } else if (roll < 0.74) {
      // Each layer's own mark.
      const k = level();
      const y = yOf(k);
      if (k === 0) {
        const angle = random() * Math.PI * 2;
        const r = random() < 0.75 ? 0.3 : 0.06;
        points.push(
          clampToRadius(jitter([Math.cos(angle) * r, y, Math.sin(angle) * r], random, 0.006)),
        );
      } else if (k === 1) {
        const grid = [-0.26, 0, 0.26];
        const gx = grid[Math.floor(random() * 3)] ?? 0;
        const gz = grid[Math.floor(random() * 3)] ?? 0;
        if (random() < 0.45) {
          points.push(clampToRadius(jitter([gx, y, gz], random, 0.014)));
        } else {
          // Links along the grid's rows and columns.
          const along = (random() * 2 - 1) * 0.26;
          const p: Vec3 = random() < 0.5 ? [along, y, gz] : [gx, y, along];
          points.push(clampToRadius(jitter(p, random, 0.004)));
        }
      } else {
        const inset = h - 0.16;
        const side = Math.floor(random() * 4);
        const t = random() * 2 - 1;
        const p: Vec3 =
          side === 0
            ? [t * inset, y, -inset]
            : side === 1
              ? [inset, y, t * inset]
              : side === 2
                ? [t * inset, y, inset]
                : [-inset, y, t * inset];
        points.push(clampToRadius(jitter(p, random, 0.005)));
      }
    } else if (roll < 0.88) {
      // Dashed uprights at the corners, bottom plate to top.
      const [x, z] = corners[Math.floor(random() * 4)] ?? [0, 0];
      const bottom = STACK_LEVELS[0];
      const top = STACK_LEVELS[STACK_LEVELS.length - 1] ?? 0;
      const dashes = 12;
      const dash = Math.floor(random() * dashes);
      const y = bottom + ((dash + random() * 0.5) / dashes) * (top - bottom);
      points.push(clampToRadius(jitter([x, y, z], random, 0.004)));
    } else {
      // Bright corners.
      const [x, z] = corners[Math.floor(random() * 4)] ?? [0, 0];
      points.push(clampToRadius(jitter([x, yOf(level()), z], random, 0.014)));
    }
  }
  return points;
}

// ---------------------------------------------------------------- assembly

function azimuthOrder(points: readonly Vec3[]): number[] {
  return points
    .map((p, index) => ({ index, key: Math.atan2(p[2], p[0]) + p[1] * 0.15 }))
    .sort((a, b) => a.key - b.key)
    .map((entry) => entry.index);
}

export function buildFormations(count: number, seed = 1): Formations {
  const random = mulberry32(seed);
  const web = neuralWeb(count, random);
  const atom = atomModel(count, random);
  const armillary = armillarySphere(count, random);
  const scatter = Array.from({ length: count }, () => randomInBall(random, FORMATION_RADIUS));
  const chain = blockChain(count, random);
  const code = codeMark(count, random);
  const knot = torusKnot(count, random);
  // Their own streams: the shared one runs exactly as before the lotus
  // (D-053) and the three figures after it (D-054).
  const lotus = lotusFlower(count, mulberry32(seed ^ 0x1075));
  const globe = dottedGlobe(count, mulberry32(seed ^ 0x610be));
  const helix = doubleHelix(count, mulberry32(seed ^ 0xd7a));
  const stack = layerStack(count, mulberry32(seed ^ 0x57ac));

  // Pair particles across formations by azimuth for coherent morphs.
  const webOrder = azimuthOrder(web.points);
  const atomOrder = azimuthOrder(atom);
  const armillaryOrder = azimuthOrder(armillary);
  const extra = { lotus, globe, chain, helix, code, stack, knot };
  const extraNames = Object.keys(extra) as (keyof typeof extra)[];
  const extraOrder = Object.fromEntries(
    extraNames.map((name) => [name, azimuthOrder(extra[name])]),
  ) as Record<keyof typeof extra, number[]>;

  // One shared shuffle keeps pairs together while spreading every prefix.
  const permutation = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const swap = permutation[i] ?? 0;
    permutation[i] = permutation[j] ?? 0;
    permutation[j] = swap;
  }

  const targets = Object.fromEntries(
    FORMATION_ORDER.map((name) => [name, new Float32Array(count * 3)]),
  ) as Record<FormationName, Float32Array>;
  const out = {
    ...targets,
    scatter: new Float32Array(count * 3),
    seeds: new Float32Array(count),
    nodes: new Float32Array(count),
  };

  for (let slot = 0; slot < count; slot += 1) {
    const rank = permutation[slot] ?? 0;
    const w = web.points[webOrder[rank] ?? 0] ?? [0, 0, 0];
    const s = atom[atomOrder[rank] ?? 0] ?? [0, 0, 0];
    const b = armillary[armillaryOrder[rank] ?? 0] ?? [0, 0, 0];
    const c = scatter[slot] ?? [0, 0, 0];
    out.web.set(w, slot * 3);
    out.atom.set(s, slot * 3);
    out.armillary.set(b, slot * 3);
    for (const name of extraNames) {
      const point = extra[name][extraOrder[name][rank] ?? 0] ?? [0, 0, 0];
      out[name].set(point, slot * 3);
    }
    out.scatter.set(c, slot * 3);
    out.seeds[slot] = random();
    out.nodes[slot] = web.nodeFlags[webOrder[rank] ?? 0] ?? 0;
  }

  return { ...out, filaments: new Float32Array(web.filaments) };
}

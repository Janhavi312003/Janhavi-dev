/**
 * Procedurally generated target formations for the hologram (ARCHITECTURE §8,
 * approach A): a neural web (BLUEPRINT §4), three that speak to the owner's
 * work (D-042): a chain of blocks (Web3), a </> code mark (development) and a
 * torus knot (engineering), and two scientific instruments (owner,
 * 2026-12-07: "a scientific figure inside the sphere"): an atomic orbital
 * model and an armillary sphere with measurement ticks. Original figures in
 * the spirit of a lab hologram, not copied from any film or product.
 *
 * Every formation is a layout for the same particles (index-stable), so the
 * shader blends particle i between formations. Particles are paired by
 * azimuth so morphs read as a dissolve, then shuffled with one shared
 * permutation so any prefix (lower profiles) still covers every shape.
 */

/** Particles stay inside this radius; the glass sphere is slightly larger. */
export const FORMATION_RADIUS = 1.08;

/** The cycle order; the shader and timeline follow it (FORMATION_COUNT). */
export const FORMATION_ORDER = ['web', 'chain', 'atom', 'code', 'armillary', 'knot'] as const;
export const FORMATION_COUNT = FORMATION_ORDER.length;

export interface Formations {
  readonly web: Float32Array;
  readonly chain: Float32Array;
  readonly atom: Float32Array;
  readonly code: Float32Array;
  readonly armillary: Float32Array;
  readonly knot: Float32Array;
  /** Scattered start positions for the first-load assembly. */
  readonly scatter: Float32Array;
  /** 0..1 per particle: varies size, colour and departure time. */
  readonly seeds: Float32Array;
  /** 1 where a web particle sits on a glowing node. */
  readonly nodes: Float32Array;
  /** Filament segments between web nodes: [x1, y1, z1, x2, y2, z2, ...]. */
  readonly filaments: Float32Array;
}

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

  // Pair particles across formations by azimuth for coherent morphs.
  const webOrder = azimuthOrder(web.points);
  const atomOrder = azimuthOrder(atom);
  const armillaryOrder = azimuthOrder(armillary);
  const extra = { chain, code, knot };
  const extraOrder = {
    chain: azimuthOrder(chain),
    code: azimuthOrder(code),
    knot: azimuthOrder(knot),
  };

  // One shared shuffle keeps pairs together while spreading every prefix.
  const permutation = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const swap = permutation[i] ?? 0;
    permutation[i] = permutation[j] ?? 0;
    permutation[j] = swap;
  }

  const out = {
    web: new Float32Array(count * 3),
    chain: new Float32Array(count * 3),
    atom: new Float32Array(count * 3),
    code: new Float32Array(count * 3),
    armillary: new Float32Array(count * 3),
    knot: new Float32Array(count * 3),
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
    for (const name of ['chain', 'code', 'knot'] as const) {
      const point = extra[name][extraOrder[name][rank] ?? 0] ?? [0, 0, 0];
      out[name].set(point, slot * 3);
    }
    out.scatter.set(c, slot * 3);
    out.seeds[slot] = random();
    out.nodes[slot] = web.nodeFlags[webOrder[rank] ?? 0] ?? 0;
  }

  return { ...out, filaments: new Float32Array(web.filaments) };
}

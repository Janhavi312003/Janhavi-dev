import { DESTINATIONS, type DestinationId } from '../navigation/routes.ts';

/**
 * Home composition in CSS pixels (BLUEPRINT §2, §5; DESIGN_SYSTEM §4): where
 * the sphere sits and where each navigation node and the Home control go,
 * for the current viewport and identity card. The HTML controls and the 3D
 * nodes both use this, so the controls stay on top of their nodes; the
 * camera is framed from it (ARCHITECTURE §7).
 *
 * PROVISIONAL: the node arrangement and spacing are tuning values from
 * visual review.
 */

export interface Rect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface HomeLayout {
  /** 'wide': card on the left; 'narrow': card on top, network below. */
  readonly mode: 'wide' | 'narrow';
  readonly width: number;
  readonly height: number;
  readonly sphere: { readonly cx: number; readonly cy: number; readonly r: number };
  /** Orb centre of each spatial node. */
  readonly nodes: Readonly<Record<DestinationId, Point>>;
  /** Centre of the Home control's marker. */
  readonly home: Point;
}

export interface LayoutInput {
  readonly width: number;
  readonly height: number;
  /** The identity card's box, once measured. */
  readonly card: Rect | null;
}

type Offsets = Readonly<Record<DestinationId | 'home', readonly [number, number]>>;

/**
 * Node offsets from the sphere centre, in sphere radii (x right, y down).
 * Irregular on purpose: distances and angles differ, so the network reads as
 * organic rather than a ring (ARCHITECTURE §3).
 */
const WIDE: Offsets = {
  skills: [-1.3, -1.12],
  experience: [-1.22, 1.08],
  projects: [1.5, -0.9],
  certifications: [1.82, 0.32],
  contact: [1.28, 1.2],
  home: [0.02, 1.36],
};

const NARROW: Offsets = {
  skills: [-1.2, -1.22],
  experience: [1.26, -0.95],
  projects: [-1.36, 0.52],
  certifications: [1.3, 0.8],
  contact: [0.72, 1.72],
  home: [-0.62, 1.58],
};

/** Room each control needs around its orb centre (label width, label below). */
const CONTROL = { halfWidth: 52, above: 26, below: 46 } as const;
const MARGIN = 12;
/** Fixed outward push (px) added to every offset, so labels clear small spheres. */
const PAD = 34;

function extent(offsets: Offsets) {
  const values = Object.values(offsets);
  return {
    left: Math.min(...values.map(([x]) => x)),
    right: Math.max(...values.map(([x]) => x)),
    top: Math.min(...values.map(([, y]) => y), -1),
    bottom: Math.max(...values.map(([, y]) => y), 1),
  };
}

function place(offsets: Offsets, cx: number, cy: number, r: number) {
  const at = (key: DestinationId | 'home'): Point => {
    const [ox, oy] = offsets[key];
    const length = Math.hypot(ox, oy) || 1;
    return { x: cx + ox * r + (ox / length) * PAD, y: cy + oy * r + (oy / length) * PAD };
  };
  const nodes = Object.fromEntries(DESTINATIONS.map((id) => [id, at(id)])) as Record<
    DestinationId,
    Point
  >;
  return { nodes, home: at('home') };
}

export function homeLayout({ width, height, card }: LayoutInput): HomeLayout {
  const narrow = width < 768 || width / Math.max(1, height) < 0.9;
  return narrow ? narrowLayout(width, height, card) : wideLayout(width, height, card);
}

function wideLayout(width: number, height: number, card: Rect | null): HomeLayout {
  const e = extent(WIDE);
  const cardRight = card?.right ?? width * 0.36;
  // Left edge clearance: the sphere and the nodes beside it stay right of the
  // card; the right-most node and its label stay inside the viewport.
  // Everything left of the sphere, including node labels, stays right of the card.
  const leftReach = Math.max(1.45, -e.left);
  const fit =
    (width - cardRight - 2 * MARGIN - 2 * CONTROL.halfWidth - 2 * PAD) / (leftReach + e.right);
  const fitHeight =
    (height - 2 * MARGIN - CONTROL.above - CONTROL.below - 2 * PAD) / (e.bottom - e.top);
  const r = Math.max(40, Math.min(height * 0.21, width * 0.155, fit, fitHeight));
  const lower = cardRight + MARGIN + CONTROL.halfWidth + PAD + leftReach * r;
  const upper = width - MARGIN - CONTROL.halfWidth - PAD - e.right * r;
  const cx = Math.min(upper, Math.max(lower, width * 0.58));
  // Vertically centred, unless a node or label would leave the viewport.
  const minCy = MARGIN + CONTROL.above + PAD - e.top * r;
  const maxCy = height - MARGIN - CONTROL.below - PAD - e.bottom * r;
  const cy = Math.min(maxCy, Math.max(minCy, height / 2));
  return { mode: 'wide', width, height, sphere: { cx, cy, r }, ...place(WIDE, cx, cy, r) };
}

function narrowLayout(width: number, height: number, card: Rect | null): HomeLayout {
  const e = extent(NARROW);
  const stageTop = (card?.bottom ?? height * 0.36) + MARGIN;
  const stageBottom = height - MARGIN;
  const fitWidth = (width / 2 - MARGIN - CONTROL.halfWidth - PAD) / Math.max(-e.left, e.right);
  const fitHeight =
    (stageBottom - stageTop - CONTROL.above - CONTROL.below - 2 * PAD) / (e.bottom - e.top);
  const r = Math.max(28, Math.min(width * 0.3, fitWidth, fitHeight));
  const clusterHeight = (e.bottom - e.top) * r + CONTROL.above + CONTROL.below + 2 * PAD;
  const clusterTop = stageTop + Math.max(0, (stageBottom - stageTop - clusterHeight) / 2);
  const cx = width / 2;
  const cy = clusterTop + CONTROL.above + PAD - e.top * r;
  return { mode: 'narrow', width, height, sphere: { cx, cy, r }, ...place(NARROW, cx, cy, r) };
}

/**
 * Destination panel footprint (Phase 6), mirrored in global.css
 * (.destination-dialog): docked on the left on wide screens; a bottom sheet
 * on narrow ones. PROVISIONAL sizes from visual review.
 */
export const PANEL = {
  /** Wide: panel width and its margin from the viewport edge (CSS px). */
  width: 480,
  margin: 24,
  /** Narrow: the sheet's maximum share of the viewport height. */
  sheetHeight: 0.6,
} as const;

/**
 * Where a destination sits on screen while its panel is open, in normalised
 * device coordinates (-1..1, y up): the centre of the area the panel leaves
 * open, so the camera's arrival and the destination stay visible.
 */
export function destinationFocus(layout: HomeLayout): { x: number; y: number } {
  if (layout.mode === 'wide') {
    const panelRight = PANEL.margin + Math.min(PANEL.width, layout.width - 2 * PANEL.margin);
    const centre = (panelRight + layout.width) / 2;
    return { x: (centre / layout.width) * 2 - 1, y: 0 };
  }
  // Visible band above the sheet: its centre.
  const visible = 1 - PANEL.sheetHeight;
  return { x: 0, y: 1 - visible };
}

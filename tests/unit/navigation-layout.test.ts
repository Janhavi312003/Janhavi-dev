import { describe, expect, it } from 'vitest';
import { DESTINATIONS } from '../../src/app/navigation/routes.ts';
import { homeLayout, type HomeLayout, type Rect } from '../../src/app/layout/homeLayout.ts';
import { revealState } from '../../src/app/layout/reveal.ts';

/** Approximate hit box of a node control: the orb plus its label below. */
function controlBox(x: number, y: number): Rect {
  return { left: x - 48, top: y - 22, right: x + 48, bottom: y + 40 };
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

function intersectsCircle(rect: Rect, cx: number, cy: number, r: number): boolean {
  const nx = Math.max(rect.left, Math.min(cx, rect.right));
  const ny = Math.max(rect.top, Math.min(cy, rect.bottom));
  return (nx - cx) ** 2 + (ny - cy) ** 2 < r * r;
}

function boxes(layout: HomeLayout): Rect[] {
  return [
    ...DESTINATIONS.map((id) => controlBox(layout.nodes[id].x, layout.nodes[id].y)),
    controlBox(layout.home.x, layout.home.y),
  ];
}

// Card rectangles as global.css lays them out (identity card on the left on
// wide screens, compact at the top on narrow ones). The browser tests check
// the real rendered card against the layout as well.
const VIEWPORTS: readonly { name: string; width: number; height: number; card: Rect }[] = [
  {
    name: 'desktop 1440×900',
    width: 1440,
    height: 900,
    card: { left: 86, top: 330, right: 534, bottom: 570 },
  },
  {
    name: 'desktop 1280×720',
    width: 1280,
    height: 720,
    card: { left: 77, top: 245, right: 525, bottom: 475 },
  },
  {
    name: 'desktop 1920×1080',
    width: 1920,
    height: 1080,
    card: { left: 115, top: 420, right: 563, bottom: 660 },
  },
  {
    name: 'tablet landscape 1024×768',
    width: 1024,
    height: 768,
    card: { left: 61, top: 250, right: 413, bottom: 520 },
  },
  {
    name: 'Pixel 7 412×915',
    width: 412,
    height: 915,
    card: { left: 24, top: 24, right: 388, bottom: 280 },
  },
  {
    name: 'iPhone SE 375×667',
    width: 375,
    height: 667,
    card: { left: 22, top: 20, right: 353, bottom: 250 },
  },
  {
    name: 'small 360×640',
    width: 360,
    height: 640,
    card: { left: 22, top: 20, right: 338, bottom: 250 },
  },
  {
    name: 'tablet portrait 768×1024',
    width: 768,
    height: 1024,
    card: { left: 46, top: 40, right: 494, bottom: 300 },
  },
];

describe('home layout (BLUEPRINT §2, §5; DESIGN_SYSTEM §4)', () => {
  for (const viewport of VIEWPORTS) {
    describe(viewport.name, () => {
      const layout = homeLayout({
        width: viewport.width,
        height: viewport.height,
        card: viewport.card,
      });
      const { sphere } = layout;

      it('keeps the sphere clear of the identity card', () => {
        expect(intersectsCircle(viewport.card, sphere.cx, sphere.cy, sphere.r + 8)).toBe(false);
      });

      it('keeps every control clear of the card and the sphere', () => {
        for (const box of boxes(layout)) {
          expect(overlaps(box, viewport.card)).toBe(false);
          expect(intersectsCircle(box, sphere.cx, sphere.cy, sphere.r)).toBe(false);
        }
      });

      it('keeps the controls apart from each other', () => {
        const all = boxes(layout);
        for (let i = 0; i < all.length; i += 1) {
          for (let j = i + 1; j < all.length; j += 1) {
            const a = all[i];
            const b = all[j];
            if (a && b) expect(overlaps(a, b)).toBe(false);
          }
        }
      });

      it('keeps every control inside the viewport', () => {
        for (const box of boxes(layout)) {
          expect(box.left).toBeGreaterThanOrEqual(0);
          expect(box.top).toBeGreaterThanOrEqual(0);
          expect(box.right).toBeLessThanOrEqual(viewport.width);
          expect(box.bottom).toBeLessThanOrEqual(viewport.height);
        }
      });

      it('keeps the sphere the focal object', () => {
        expect(sphere.r).toBeGreaterThanOrEqual(Math.min(viewport.width, viewport.height) * 0.15);
      });
    });
  }

  it('is organic, not a symmetric ring: node distances from the sphere differ', () => {
    const layout = homeLayout({ width: 1440, height: 900, card: VIEWPORTS[0]?.card ?? null });
    const distances = DESTINATIONS.map((id) =>
      Math.hypot(layout.nodes[id].x - layout.sphere.cx, layout.nodes[id].y - layout.sphere.cy),
    );
    const spread = Math.max(...distances) - Math.min(...distances);
    expect(spread).toBeGreaterThan(layout.sphere.r * 0.2);
  });

  it('works before the card has been measured', () => {
    const layout = homeLayout({ width: 1440, height: 900, card: null });
    expect(layout.sphere.r).toBeGreaterThan(0);
  });
});

describe('progressive reveal (INTERACTIONS §2)', () => {
  const none = { progress: 0, early: [], latched: false, skip: false } as const;

  it('reveals nothing before the visitor scrolls', () => {
    const state = revealState(none);
    expect(DESTINATIONS.some((id) => state.nodes[id])).toBe(false);
    expect(state.home).toBe(false);
  });

  it('reveals the network progressively as the page scrolls', () => {
    const half = revealState({ ...none, progress: 0.5 });
    const count = DESTINATIONS.filter((id) => half.nodes[id]).length;
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThan(DESTINATIONS.length);
  });

  it('reveals all six destinations at the end of the scroll', () => {
    const full = revealState({ ...none, progress: 1 });
    expect(DESTINATIONS.every((id) => full.nodes[id])).toBe(true);
    expect(full.home).toBe(true);
    expect(full.complete).toBe(true);
  });

  it('reveals a focused control immediately, without scrolling', () => {
    const state = revealState({ ...none, early: ['certifications'] });
    expect(state.nodes.certifications).toBe(true);
    expect(state.nodes.skills).toBe(false);
  });

  it('keeps earlier focus reveals when focus moves on', () => {
    const state = revealState({ ...none, early: ['skills', 'experience'] });
    expect(state.nodes.skills).toBe(true);
    expect(state.nodes.experience).toBe(true);
  });

  it('keeps everything visible once the navigation view is reached', () => {
    const state = revealState({ ...none, latched: true });
    expect(DESTINATIONS.every((id) => state.nodes[id])).toBe(true);
    expect(state.home).toBe(true);
  });

  it('a deep link skips the opening', () => {
    const state = revealState({ ...none, skip: true });
    expect(DESTINATIONS.every((id) => state.nodes[id])).toBe(true);
  });
});

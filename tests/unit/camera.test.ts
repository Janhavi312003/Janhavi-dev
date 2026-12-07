import { describe, expect, it } from 'vitest';
import { destinationFocus, homeLayout } from '../../src/app/layout/homeLayout.ts';
import {
  destinationPose,
  homePose,
  projectFromPose,
  projectToScreen,
  screenToWorld,
  travelPath,
  type Pose,
} from '../../src/world/camera/poses.ts';

const FOV = 32;
const layout = homeLayout({
  width: 1440,
  height: 900,
  card: { left: 86, top: 330, right: 534, bottom: 570 },
});

describe('home framing (ARCHITECTURE §7)', () => {
  const pose = homePose(layout, FOV);

  it('puts the sphere where the layout places it on screen', () => {
    const centre = projectToScreen(layout, pose, FOV, [0, 0, 0]);
    expect(centre.x).toBeCloseTo(layout.sphere.cx, 0);
    expect(centre.y).toBeCloseTo(layout.sphere.cy, 0);
  });

  it('sizes the sphere to the layout radius', () => {
    const edge = projectToScreen(layout, pose, FOV, [0, 1.25, 0]);
    // The projected silhouette is slightly larger than the centre-plane radius.
    expect(Math.abs(edge.y - layout.sphere.cy)).toBeGreaterThan(layout.sphere.r * 0.9);
    expect(Math.abs(edge.y - layout.sphere.cy)).toBeLessThan(layout.sphere.r * 1.05);
  });

  it('places each node so the HTML control sits on top of it', () => {
    const { x, y } = layout.nodes.projects;
    const world = screenToWorld(layout, pose, FOV, { x, y }, 0.3);
    const back = projectToScreen(layout, pose, FOV, world);
    expect(back.x).toBeCloseTo(x, 3);
    expect(back.y).toBeCloseTo(y, 3);
  });

  it('re-frames for a new viewport instead of keeping old coordinates', () => {
    const mobile = homeLayout({
      width: 412,
      height: 915,
      card: { left: 24, top: 24, right: 388, bottom: 280 },
    });
    const other = homePose(mobile, FOV);
    expect(other.position).not.toEqual(pose.position);
    const centre = projectToScreen(mobile, other, FOV, [0, 0, 0]);
    expect(centre.x).toBeCloseTo(mobile.sphere.cx, 0);
    expect(centre.y).toBeCloseTo(mobile.sphere.cy, 0);
  });
});

describe('destination travel (INTERACTIONS §5)', () => {
  const from = homePose(layout, FOV);
  const node = screenToWorld(layout, from, FOV, layout.nodes.skills, 0.3);
  const to = destinationPose(from, node);
  const path = travelPath(from, to);

  it('approaches the destination node and looks at it', () => {
    const distance = Math.hypot(
      to.position[0] - node[0],
      to.position[1] - node[1],
      to.position[2] - node[2],
    );
    const before = Math.hypot(
      from.position[0] - node[0],
      from.position[1] - node[1],
      from.position[2] - node[2],
    );
    expect(distance).toBeLessThan(before * 0.5);
    expect(to.target).toEqual(node);
  });

  it('starts exactly at the current pose and ends at the target pose', () => {
    expect(path(0).position).toEqual(from.position);
    expect(path(1).position.map((v) => Number(v.toFixed(6)))).toEqual(
      to.position.map((v) => Number(v.toFixed(6))),
    );
  });

  it('follows an organic curve, not a straight zoom', () => {
    const mid = path(0.5).position;
    const straight = from.position.map((v, i) => (v + (to.position[i] ?? 0)) / 2);
    const deviation = Math.hypot(
      mid[0] - (straight[0] ?? 0),
      mid[1] - (straight[1] ?? 0),
      mid[2] - (straight[2] ?? 0),
    );
    expect(deviation).toBeGreaterThan(0.15);
  });

  it('accelerates and decelerates gradually', () => {
    const step = (t: number) => {
      const a = path(t).position;
      const b = path(t + 0.02).position;
      return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    };
    expect(step(0)).toBeLessThan(step(0.45));
    expect(step(0.97)).toBeLessThan(step(0.45));
  });

  it('redirects from the actual current position when interrupted', () => {
    const current: Pose = path(0.4);
    const back = travelPath(current, from);
    expect(back(0).position).toEqual(current.position);
    expect(back(0).target).toEqual(current.target);
  });
});

describe('destination framing beside the panel (Phase 6)', () => {
  for (const [name, viewport] of [
    [
      'desktop',
      { width: 1440, height: 900, card: { left: 86, top: 330, right: 534, bottom: 570 } },
    ],
    ['mobile', { width: 412, height: 915, card: { left: 24, top: 24, right: 388, bottom: 280 } }],
  ] as const) {
    it(`${name}: the destination sits in the part of the screen the panel leaves open`, () => {
      const l = homeLayout(viewport);
      const home = homePose(l, FOV);
      const node = screenToWorld(l, home, FOV, l.nodes.contact, 0.3);
      const focus = destinationFocus(l);
      const pose = destinationPose(home, node, { fov: FOV, aspect: l.width / l.height, focus });
      const at = projectFromPose(pose, FOV, l.width / l.height, node);
      expect(at.x).toBeCloseTo(focus.x, 1);
      expect(at.y).toBeCloseTo(focus.y, 1);
    });
  }

  it('desktop: right of the docked panel; mobile: above the bottom sheet', () => {
    const wide = destinationFocus(homeLayout({ width: 1440, height: 900, card: null }));
    const narrow = destinationFocus(homeLayout({ width: 412, height: 915, card: null }));
    expect(wide.x).toBeGreaterThan(0.2);
    expect(wide.y).toBeCloseTo(0, 5);
    expect(narrow.x).toBeCloseTo(0, 5);
    expect(narrow.y).toBeGreaterThan(0.3);
  });
});

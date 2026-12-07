import { useEffect, useRef } from 'react';
import { journey, LAST } from './journey.ts';

/**
 * Contact's signal tree (owner request, D-041): a spine with branches ending
 * in wireframe crystals that turn slowly, and pulses of light running out
 * along the branches. Pure decoration, drawn on one small 2D canvas: no extra
 * WebGL context, and the loop runs only while Contact is in view. Under
 * reduced motion a single still frame is drawn.
 */

const COLOUR = '111, 208, 226';
const HERO = '234, 247, 248';

interface Node {
  /** Position in the canvas, 0–1 of its width and height. */
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly speed: number;
  readonly phase: number;
  readonly hero?: boolean;
}

const SPINE_X = 0.34;
const NODES: readonly Node[] = [
  { x: 0.1, y: 0.1, size: 15, speed: 0.5, phase: 0.2 },
  { x: 0.62, y: 0.22, size: 14, speed: -0.42, phase: 1.1 },
  { x: 0.1, y: 0.42, size: 13, speed: 0.36, phase: 2.4 },
  { x: 0.62, y: 0.5, size: 19, speed: 0.3, phase: 0.7, hero: true },
  { x: 0.1, y: 0.72, size: 14, speed: -0.5, phase: 3.1 },
  { x: 0.62, y: 0.86, size: 13, speed: 0.44, phase: 1.9 },
];

/** An octahedron: six vertices, twelve edges. */
const VERTICES: readonly (readonly [number, number, number])[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1.35, 0],
  [0, -1.35, 0],
  [0, 0, 1],
  [0, 0, -1],
];
const EDGES: readonly (readonly [number, number])[] = [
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
];

function drawCrystal(
  context: CanvasRenderingContext2D,
  node: Node,
  cx: number,
  cy: number,
  time: number,
) {
  const a = node.phase + time * node.speed;
  const tilt = 0.35 + Math.sin(time * 0.3 + node.phase) * 0.15;
  const cosA = Math.cos(a);
  const sinA = Math.sin(a);
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  const points = VERTICES.map(([x, y, z]) => {
    // Turn about the vertical axis, then tip towards the viewer.
    const x1 = x * cosA + z * sinA;
    const z1 = -x * sinA + z * cosA;
    const y2 = y * cosT - z1 * sinT;
    const z2 = y * sinT + z1 * cosT;
    return [cx + x1 * node.size, cy - y2 * node.size, z2] as const;
  });
  const colour = node.hero ? HERO : COLOUR;
  for (const [i, j] of EDGES) {
    const p = points[i];
    const q = points[j];
    if (!p || !q) continue;
    // Edges at the back are fainter, which sells the depth.
    const depth = (p[2] + q[2]) / 2;
    context.strokeStyle = `rgba(${colour}, ${(0.55 + depth * 0.3).toFixed(3)})`;
    context.beginPath();
    context.moveTo(p[0], p[1]);
    context.lineTo(q[0], q[1]);
    context.stroke();
  }
}

function draw(context: CanvasRenderingContext2D, width: number, height: number, time: number) {
  context.clearRect(0, 0, width, height);
  context.lineWidth = 1;
  const spineX = SPINE_X * width;
  const top = NODES[0]?.y ?? 0;
  const bottom = NODES.at(-1)?.y ?? 1;

  // The spine.
  context.strokeStyle = `rgba(${COLOUR}, 0.35)`;
  context.beginPath();
  context.moveTo(spineX, top * height);
  context.lineTo(spineX, bottom * height);
  context.stroke();

  NODES.forEach((node, index) => {
    const x = node.x * width;
    const y = node.y * height;
    // Branch from the spine to the crystal, with a joint dot on the spine.
    context.strokeStyle = `rgba(${COLOUR}, 0.3)`;
    context.beginPath();
    context.moveTo(spineX, y);
    context.lineTo(x, y);
    context.stroke();
    context.fillStyle = `rgba(${COLOUR}, 0.8)`;
    context.beginPath();
    context.arc(spineX, y, 2, 0, Math.PI * 2);
    context.fill();

    // A pulse runs out along each branch, staggered per branch.
    const t = (time * 0.35 + index * 0.37) % 1;
    const px = spineX + (x - spineX) * t;
    const glow = Math.sin(t * Math.PI);
    context.fillStyle = `rgba(${HERO}, ${(glow * 0.9).toFixed(3)})`;
    context.shadowColor = `rgba(${COLOUR}, 0.9)`;
    context.shadowBlur = 8;
    context.beginPath();
    context.arc(px, y, 1.6, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;

    drawCrystal(context, node, x, y, time);
  });

  // One pulse climbing the spine.
  const s = (time * 0.18) % 1;
  context.fillStyle = `rgba(${HERO}, ${(Math.sin(s * Math.PI) * 0.9).toFixed(3)})`;
  context.beginPath();
  context.arc(spineX, (top + (bottom - top) * (1 - s)) * height, 1.8, 0, Math.PI * 2);
  context.fill();
}

export function SignalTree() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      context.setTransform(scale, 0, 0, scale, 0, 0);
      draw(context, width, height, 0);
    };

    const loop = (now: number) => {
      draw(context, width, height, now / 1000);
      frame = requestAnimationFrame(loop);
    };
    const update = (progress: number) => {
      const near = Math.abs(progress - LAST) < 0.8;
      if (near && frame === 0 && !still) frame = requestAnimationFrame(loop);
      if (!near && frame !== 0) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };

    resize();
    update(journey.getState().progress);
    const unsubscribe = journey.subscribe((state) => {
      update(state.progress);
    });
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      unsubscribe();
      observer.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className="abyss-signal-tree" aria-hidden="true" />;
}

import { useEffect, useRef } from 'react';
import { useReducedMotion } from '../state/motion.ts';
import { advance, fade, shed, type Mote } from './trail.ts';

/**
 * Crystal beads that trail the cursor or a finger (owner request, after the
 * reference site). A 2D canvas between the scene and the text: cheap, and
 * its loop only runs while beads are alive. Off under reduced motion.
 */
export function PointerMotes() {
  const reducedMotion = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (reducedMotion || !canvas || !context) return;
    return run(canvas, context);
  }, [reducedMotion]);

  if (reducedMotion) return null;
  return <canvas ref={canvasRef} className="abyss-pointer-motes" aria-hidden="true" />;
}

/** The bead sprite: a white core inside a cyan glow, drawn once. */
function createSprite(): HTMLCanvasElement {
  const size = 32;
  const sprite = document.createElement('canvas');
  sprite.width = size;
  sprite.height = size;
  const paint = sprite.getContext('2d');
  if (paint) {
    const gradient = paint.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    gradient.addColorStop(0, 'rgb(240 252 253 / 1)');
    gradient.addColorStop(0.18, 'rgb(205 248 250 / 0.95)');
    gradient.addColorStop(0.42, 'rgb(101 232 242 / 0.35)');
    gradient.addColorStop(1, 'rgb(101 232 242 / 0)');
    paint.fillStyle = gradient;
    paint.fillRect(0, 0, size, size);
  }
  return sprite;
}

function run(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D): () => void {
  const motes: Mote[] = [];
  const sprite = createSprite();
  let scale = 1;
  let frame = 0;
  let lastTime = 0;
  let last: { x: number; y: number; time: number } | null = null;

  const resize = () => {
    scale = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * scale);
    canvas.height = Math.round(window.innerHeight * scale);
  };

  const draw = (time: number) => {
    const dt = Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;
    advance(motes, dt);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.globalCompositeOperation = 'lighter';
    for (const mote of motes) {
      // The sprite's glow is about four times the bead's core radius.
      const radius = mote.size * 4 * scale;
      context.globalAlpha = fade(mote);
      context.drawImage(
        sprite,
        mote.x * scale - radius,
        mote.y * scale - radius,
        radius * 2,
        radius * 2,
      );
    }
    context.globalAlpha = 1;
    frame = motes.length > 0 ? requestAnimationFrame(draw) : 0;
  };

  const move = (x: number, y: number, time: number) => {
    if (last && time - last.time < 120) {
      shed(motes, last.x, last.y, x, y, (time - last.time) / 1000);
    }
    last = { x, y, time };
    if (frame === 0 && motes.length > 0) {
      lastTime = performance.now();
      frame = requestAnimationFrame(draw);
    }
  };

  const onPointer = (event: PointerEvent) => {
    // Touch is tracked through touchmove: a browser gesture can cancel pointer events.
    if (event.pointerType === 'touch') return;
    move(event.clientX, event.clientY, event.timeStamp);
  };
  const onTouch = (event: TouchEvent) => {
    const touch = event.touches[0];
    if (touch) move(touch.clientX, touch.clientY, event.timeStamp);
  };
  const onTouchEnd = () => {
    last = null;
  };

  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onPointer, { passive: true });
  window.addEventListener('touchmove', onTouch, { passive: true });
  window.addEventListener('touchend', onTouchEnd, { passive: true });
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', onPointer);
    window.removeEventListener('touchmove', onTouch);
    window.removeEventListener('touchend', onTouchEnd);
  };
}

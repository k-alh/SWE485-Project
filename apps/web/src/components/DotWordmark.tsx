import { useEffect, useRef } from 'react';
import { burst, settled, stepDots } from '../lib/dots.js';
import type { Dot, Pointer } from '../lib/dots.js';
import { drawTaleaWord } from '../lib/wordmark.js';

const FONT = '"IBM Plex Sans Arabic", "Noto Sans Arabic", "Segoe UI", sans-serif';
const COLORS = ['#54C08A', '#71EFA4', '#9DE8BE', '#3FA672'];

/**
 * «طليعة» in green dots, with the logo ط. The dots gather on load, scatter from the
 * pointer and spring back; a click sends a ripple. Decorative: the footer names Talea
 * in text too. With reduced motion the word is drawn still.
 */
export function DotWordmark() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let dots: Dot[] = [];
    let pointer: Pointer = { x: -9999, y: -9999, active: false };
    let frame = 0;
    let width = 0;
    let height = 0;
    let visible = true;

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      for (const d of dots) {
        ctx.globalAlpha = d.alpha;
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    // Runs only while something moves and the footer is on screen.
    const tick = () => {
      frame = 0;
      stepDots(dots, pointer);
      draw();
      if (visible && (pointer.active || !settled(dots))) frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!reduce && visible && !frame) frame = requestAnimationFrame(tick);
    };

    const layout = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const off = document.createElement('canvas');
      off.width = width;
      off.height = height;
      const o = off.getContext('2d', { willReadFrequently: true })!;
      const size = Math.min(height * 0.62, width * 0.3);
      o.fillStyle = '#000';
      o.strokeStyle = '#000';
      drawTaleaWord(o, width, height, size, FONT);

      const data = o.getImageData(0, 0, width, height).data;
      const step = Math.max(7, Math.round(size / 21));
      const previous = dots;
      const next: Dot[] = [];
      for (let y = 0; y < height; y += step) {
        for (let x = 0; x < width; x += step) {
          if (data[(y * width + x) * 4 + 3]! <= 140) continue;
          const hx = x + (Math.random() - 0.5) * step * 0.45;
          const hy = y + (Math.random() - 0.5) * step * 0.45;
          const prev = previous[next.length];
          next.push({
            hx,
            hy,
            x: prev ? prev.x : reduce ? hx : Math.random() * width,
            y: prev ? prev.y : reduce ? hy : height + Math.random() * height * 0.6,
            vx: 0,
            vy: 0,
            r: step * (0.38 + Math.random() * 0.17),
            color: COLORS[Math.floor(Math.random() * COLORS.length)]!,
            alpha: 0.75 + Math.random() * 0.25,
          });
        }
      }
      dots = next;
      draw();
      wake();
    };

    const local = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return; // let a finger scroll the page
      pointer = { ...local(event), active: true };
      wake();
    };
    const onLeave = () => {
      pointer = { x: -9999, y: -9999, active: false };
      wake();
    };
    const onDown = (event: PointerEvent) => {
      const { x, y } = local(event);
      burst(dots, x, y);
      wake();
    };

    let ready = false;
    const fontReady = document.fonts?.load(`700 200px ${FONT}`).catch(() => undefined) ?? Promise.resolve();
    void fontReady.then(() => {
      ready = true;
      layout();
    });

    const resize = new ResizeObserver(() => {
      if (ready) layout();
    });
    resize.observe(canvas);

    const seen = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      wake();
    });
    seen.observe(canvas);

    if (!reduce) {
      canvas.addEventListener('pointermove', onMove);
      canvas.addEventListener('pointerleave', onLeave);
      canvas.addEventListener('pointerdown', onDown);
    }

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      seen.disconnect();
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('pointerdown', onDown);
    };
  }, []);

  return <canvas ref={canvasRef} className="dot-wordmark" aria-hidden="true" />;
}

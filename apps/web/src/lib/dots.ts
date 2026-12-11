/** The physics of the footer's dot wordmark: each dot springs to its home and flees the pointer. */

export interface Dot {
  /** Home position, on the letter shapes. */
  hx: number;
  hy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  alpha: number;
}

export interface Pointer {
  x: number;
  y: number;
  active: boolean;
}

export const PUSH_RADIUS = 110;
const PUSH = 2.4;
const SPRING = 0.045;
const DAMPING = 0.84;

/** Advances every dot by one frame, in place. */
export function stepDots(dots: Dot[], pointer: Pointer): void {
  for (const d of dots) {
    if (pointer.active) {
      const dx = d.x - pointer.x;
      const dy = d.y - pointer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < PUSH_RADIUS && dist > 0.01) {
        const force = ((PUSH_RADIUS - dist) / PUSH_RADIUS) * PUSH;
        d.vx += (dx / dist) * force;
        d.vy += (dy / dist) * force;
      }
    }
    d.vx = (d.vx + (d.hx - d.x) * SPRING) * DAMPING;
    d.vy = (d.vy + (d.hy - d.y) * SPRING) * DAMPING;
    d.x += d.vx;
    d.y += d.vy;
  }
}

/** A click sends a ripple: nearby dots get a kick away from it. */
export function burst(dots: Dot[], x: number, y: number, radius = 260): void {
  for (const d of dots) {
    const dx = d.x - x;
    const dy = d.y - y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist < radius) {
      const force = ((radius - dist) / radius) * 18;
      d.vx += (dx / dist) * force;
      d.vy += (dy / dist) * force;
    }
  }
}

/** True once every dot is home and still, so the animation can stop until the next interaction. */
export function settled(dots: Dot[]): boolean {
  return dots.every(
    (d) => Math.abs(d.hx - d.x) < 0.3 && Math.abs(d.hy - d.y) < 0.3 && Math.abs(d.vx) < 0.05 && Math.abs(d.vy) < 0.05,
  );
}

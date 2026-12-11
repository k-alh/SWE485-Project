import { describe, expect, it } from 'vitest';
import { burst, settled, stepDots } from './dots.js';
import type { Dot } from './dots.js';

function dot(overrides: Partial<Dot> = {}): Dot {
  return { hx: 100, hy: 100, x: 100, y: 100, vx: 0, vy: 0, r: 5, color: '#54C08A', alpha: 1, ...overrides };
}

const away = { x: -9999, y: -9999, active: false };

describe('dot wordmark physics', () => {
  it('pushes a dot away from a nearby pointer', () => {
    const d = dot();
    stepDots([d], { x: 80, y: 100, active: true });
    expect(d.x).toBeGreaterThan(100);
    expect(d.y).toBeCloseTo(100);
  });

  it('ignores a pointer outside the push radius', () => {
    const d = dot();
    stepDots([d], { x: 400, y: 100, active: true });
    expect(d.x).toBe(100);
  });

  it('springs a displaced dot back home and comes to rest', () => {
    const dots = [dot({ x: 300, y: -50 })];
    for (let i = 0; i < 400; i++) stepDots(dots, away);
    expect(dots[0]!.x).toBeCloseTo(100, 0);
    expect(dots[0]!.y).toBeCloseTo(100, 0);
    expect(settled(dots)).toBe(true);
  });

  it('a click kicks nearby dots outward and leaves far ones alone', () => {
    const near = dot({ x: 150, hx: 150 });
    const far = dot({ x: 900, hx: 900 });
    burst([near, far], 100, 100);
    expect(near.vx).toBeGreaterThan(0);
    expect(far.vx).toBe(0);
    expect(settled([near])).toBe(false);
  });
});

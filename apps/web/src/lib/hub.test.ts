import { describe, expect, it } from 'vitest';
import { HUB_FEATURES, HUB_SIZE, hubLayout } from './hub.js';

describe('feature hub', () => {
  it('keeps every tile and its label inside the stage', () => {
    const half = 46; // half a 92px tile
    const label = 34; // label height and gap
    for (const node of hubLayout()) {
      expect(node.x - half).toBeGreaterThanOrEqual(0);
      expect(node.x + half).toBeLessThanOrEqual(HUB_SIZE.width);
      expect(node.y - half - (node.labelBelow ? 0 : label)).toBeGreaterThanOrEqual(0);
      expect(node.y + half + (node.labelBelow ? label : 0)).toBeLessThanOrEqual(HUB_SIZE.height);
    }
  });

  it('gives every feature a distinct colour and a link inside Talea', () => {
    expect(new Set(HUB_FEATURES.map((feature) => feature.tone)).size).toBe(HUB_FEATURES.length);
    for (const { cta } of HUB_FEATURES) expect(cta.to).toMatch(/^(\/|#)/);
  });
});

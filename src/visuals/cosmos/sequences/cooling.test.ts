// points.ts importa Skia (ESM); acá solo se usan los lotes de puntos.
jest.mock('@shopify/react-native-skia', () => ({ PointMode: { Points: 0 } }));

import { SEQUENCES, phaseProgress, totalMs } from '../../sequence/timeline';
import { createBatches } from '../points';
import {
  COOLING_FLASHES,
  COOLING_MAX_POINTS,
  COOLING_TRIOS,
  coolingActorKeep,
  coolingPhaseAt,
  coolingPhaseScale,
  drawCooling,
  hash01,
  type CoolingPhase,
  type CoolingTarget,
} from './cooling';

function target(): CoolingTarget {
  return {
    pointPaint: {} as never,
    batches: createBatches(),
    cell: 4,
    cx: 45,
    cy: 60,
    k: 0,
    wCells: 90,
    hCells: 200,
    zw: 90,
    zh: 120,
  };
}

const used = (r: CoolingTarget) => r.batches.reduce((n, b) => n + b.used, 0);
const snapshot = (r: CoolingTarget) =>
  r.batches.map((b) => b.pool.slice(0, b.used).map((p) => [p.x, p.y]));

/** Todos los frames (a 60 fps) de una secuencia completa, con su fase. */
function frames(): { phase: CoolingPhase; u: number; ms: number }[] {
  const list: { phase: CoolingPhase; u: number; ms: number }[] = [];
  for (let ms = 0; ms < totalMs('cooling', false); ms += 1000 / 60) {
    const phase = coolingPhaseAt(ms);
    list.push({ phase, u: phaseProgress('cooling', phase, ms), ms });
  }
  return list;
}

describe('cooling drawing', () => {
  it('has the planned amounts', () => {
    expect(COOLING_TRIOS).toBe(14);
    expect(COOLING_FLASHES).toBe(3);
  });

  it('no frame asks for more points than the cap', () => {
    for (const { phase, u, ms } of frames()) {
      const r = target();
      drawCooling(r, u, phase, ms / 1000);
      expect(used(r)).toBeLessThanOrEqual(COOLING_MAX_POINTS);
    }
  });

  it('draws the same frame twice (no randomness)', () => {
    for (const { phase, u, ms } of frames()) {
      const a = target();
      const b = target();
      drawCooling(a, u, phase, ms / 1000);
      drawCooling(b, u, phase, ms / 1000);
      expect(snapshot(a)).toEqual(snapshot(b));
    }
  });

  it('slow draws nothing and the trios arrive: late trios are whole big points', () => {
    const slow = target();
    drawCooling(slow, 0.5, 'slow', 0);
    expect(used(slow)).toBe(0);
    const early = target();
    drawCooling(early, 0.01, 'trios', 0);
    const late = target();
    drawCooling(late, 1, 'trios', 0);
    expect(used(early)).toBe(0);
    // Al final, los 14 son un punto 2x2 (lotes 9..17).
    const big = late.batches.slice(9).reduce((n, b) => n + b.used, 0);
    expect(big).toBe(COOLING_TRIOS);
  });

  it('fuse ends with 7 nuclei of four big points', () => {
    const r = target();
    drawCooling(r, 1, 'fuse', 0);
    const big = r.batches.slice(9).reduce((n, b) => n + b.used, 0);
    expect(big).toBe((COOLING_TRIOS / 2) * 4);
  });

  it('warm fades the nuclei out by the end', () => {
    const start = target();
    drawCooling(start, 0, 'warm', 0);
    const end = target();
    drawCooling(end, 1, 'warm', 0);
    expect(used(start)).toBeGreaterThan(0);
    expect(used(end)).toBe(0);
  });

  it('hash is stable and within 0..1', () => {
    for (let i = 0; i < 50; i++) {
      const h = hash01(i, 3);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(1);
      expect(hash01(i, 3)).toBe(h);
    }
  });

  it('finds the phase from the time', () => {
    expect(coolingPhaseAt(0)).toBe('slow');
    expect(coolingPhaseAt(SEQUENCES.cooling[0].ms)).toBe('trios');
    expect(coolingPhaseAt(2200)).toBe('fuse');
    expect(coolingPhaseAt(3500)).toBe('warm');
  });

  it('slows the background and brings it back, and fades the actors the same way', () => {
    expect(coolingPhaseScale(0)).toBe(1);
    expect(coolingPhaseScale(1500)).toBeCloseTo(0.2);
    expect(coolingPhaseScale(4400)).toBeCloseTo(1);
    expect(coolingActorKeep(0)).toBe(1);
    expect(coolingActorKeep(2000)).toBe(0);
    expect(coolingActorKeep(4400)).toBe(1);
  });
});

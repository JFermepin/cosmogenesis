// points.ts importa Skia (ESM); acá solo se usan los lotes de puntos.
jest.mock('@shopify/react-native-skia', () => ({ PointMode: { Points: 0 } }));

import { SEQUENCES, phaseProgress, phaseStart, totalMs } from '../../sequence/timeline';
import { createBatches } from '../points';
import {
  COOLING_CHAOS_POINTS,
  COOLING_MAX_POINTS,
  COOLING_THREAD_POINTS,
  coolingActorKeep,
  coolingPhaseAt,
  coolingPhaseScale,
  coolingShakeAmount,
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
const big = (r: CoolingTarget) => r.batches.slice(9).reduce((n, b) => n + b.used, 0);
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
  it('no frame asks for more points than the cap', () => {
    for (const { phase, u, ms } of frames()) {
      const r = target();
      drawCooling(r, u, phase, ms / 1000);
      // El destello a pantalla completa de `hit3` (150 ms) es una cruz de barras de hasta 5 filas.
      const flash = phase === 'hit3' && u < 150 / 900;
      const cap = flash ? COOLING_MAX_POINTS + 5 * (r.wCells + r.hCells) * 2 : COOLING_MAX_POINTS;
      expect(used(r)).toBeLessThanOrEqual(cap);
    }
    expect(COOLING_CHAOS_POINTS).toBeLessThanOrEqual(COOLING_MAX_POINTS);
  });

  it('draws the same frame twice (no randomness), shake included', () => {
    for (const { phase, u, ms } of frames()) {
      const a = target();
      const b = target();
      drawCooling(a, u, phase, ms / 1000);
      drawCooling(b, u, phase, ms / 1000);
      expect(snapshot(a)).toEqual(snapshot(b));
    }
  });

  it('chaos gets denser as it goes', () => {
    const early = target();
    drawCooling(early, 0, 'chaos', 0);
    const late = target();
    drawCooling(late, 1, 'chaos', 0);
    expect(used(late)).toBe(COOLING_CHAOS_POINTS);
    expect(used(early)).toBeLessThan(used(late));
  });

  it('the cut is a still thread of dim points with no shake', () => {
    const a = target();
    drawCooling(a, 0.2, 'cut', 1);
    const b = target();
    drawCooling(b, 0.9, 'cut', 7.3);
    expect(used(a)).toBe(COOLING_THREAD_POINTS);
    expect(snapshot(a)).toEqual(snapshot(b));
    expect(coolingShakeAmount('cut', 0.5)).toBe(0);
  });

  it('the hits shake more each time, only after the impact, and decay', () => {
    expect(coolingShakeAmount('hit1', 0.3)).toBe(0);
    expect(coolingShakeAmount('hit1', 0.55)).toBe(2);
    expect(coolingShakeAmount('hit2', 0.55)).toBe(4);
    expect(coolingShakeAmount('hit3', 0)).toBe(6);
    expect(coolingShakeAmount('hit3', 0.5)).toBeLessThan(6);
    expect(coolingShakeAmount('hit3', 1)).toBe(0);
  });

  it('the hits grow: two 2x2 points, then 4x4 blocks, then an 8x8 helium', () => {
    const one = target();
    drawCooling(one, 0.1, 'hit1', 0);
    expect(big(one)).toBe(2);
    const two = target();
    drawCooling(two, 0.1, 'hit2', 0);
    expect(big(two)).toBe(8);
    const helium = target();
    drawCooling(helium, 0.3, 'hit3', 0);
    expect(big(helium)).toBe(16);
  });

  it('hit3 starts with a screen-wide flash', () => {
    const r = target();
    drawCooling(r, 0.05, 'hit3', 0);
    // La cruz tramada cubre el ancho de la pantalla.
    expect(r.batches[8].used).toBeGreaterThan(r.wCells / 2);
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
    expect(coolingPhaseAt(0)).toBe('chaos');
    expect(coolingPhaseAt(phaseStart('cooling', 'cut'))).toBe('cut');
    expect(coolingPhaseAt(phaseStart('cooling', 'hit1'))).toBe('hit1');
    expect(coolingPhaseAt(phaseStart('cooling', 'hit2'))).toBe('hit2');
    expect(coolingPhaseAt(3500)).toBe('hit3');
  });

  it('the background speeds up in chaos, stops in the cut and comes back in hit3', () => {
    expect(coolingPhaseScale(0)).toBe(1);
    expect(coolingPhaseScale(SEQUENCES.cooling[0].ms - 1)).toBeGreaterThan(3);
    expect(coolingPhaseScale(1500)).toBe(0);
    expect(coolingPhaseScale(2500)).toBeCloseTo(0.2);
    expect(coolingPhaseScale(4400)).toBeCloseTo(1);
  });

  it('the actors are swallowed by the chaos and return with the helium', () => {
    expect(coolingActorKeep(0)).toBe(1);
    expect(coolingActorKeep(1500)).toBe(0);
    expect(coolingActorKeep(3400)).toBe(0);
    expect(coolingActorKeep(4400)).toBe(1);
  });
});

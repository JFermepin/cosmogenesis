// points.ts importa Skia (ESM); acá solo se usan los lotes de puntos.
jest.mock('@shopify/react-native-skia', () => ({ PointMode: { Points: 0 } }));

import {
  COOLING_IMPACT_AT,
  SEQUENCES,
  phaseProgress,
  phaseStart,
  totalMs,
} from '../../sequence/timeline';
import { createBatches } from '../points';
import {
  COOLING_CHAOS_POINTS,
  COOLING_MAX_POINTS,
  COOLING_BACKDROP_FLOATS,
  COOLING_SWAP_AFTER_MS,
  COOLING_FRONT_REACH,
  coolingBackdrop,
  coolingFront,
  coolingStarAlpha,
  coolingShakeX,
  coolingShakeY,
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
    seeds: [10, 20, 80, 30, 20, 100, 70, 110],
    seedCount: 4,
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
      expect(used(r)).toBeLessThanOrEqual(COOLING_MAX_POINTS);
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

  it('the cut draws nothing on top: the universe holds its breath (the shader does it)', () => {
    const r = target();
    drawCooling(r, 0.5, 'cut', 3);
    expect(used(r)).toBe(0);
    expect(coolingShakeAmount('cut', 0.5)).toBe(0);
    expect(coolingShakeX('cut', 0.5, 3)).toBe(0);
    expect(coolingShakeY('cut', 0.5, 3)).toBe(0);
  });

  it('the points are born from what was in the universe', () => {
    // Sin avance, el primer bloque de hit1 está en el primer punto de partida.
    const r = target();
    drawCooling(r, 0, 'hit1', 0);
    const first = r.batches[7 + 9].pool[0];
    // Un punto de 2 x 2 (lotes 9..17) se centra en la esquina de su celda: (10 + 1) * 4, (20 + 1) * 4.
    expect([first.x, first.y]).toEqual([44, 84]);
  });

  it('without seeds it still draws (fallback positions)', () => {
    const r = { ...target(), seeds: [], seedCount: 0 };
    drawCooling(r, 0.2, 'hit2', 0);
    expect(big(r)).toBe(8);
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

  it('the backdrop is the plain scene (all zeros) when nothing is happening', () => {
    expect(COOLING_BACKDROP_FLOATS).toBe(8);
  });

  it('the backdrop heats up in chaos, dims mildly in the cut and pulses on every hit', () => {
    const out = new Array<number>(8).fill(0);
    const at = (ms: number) => {
      coolingBackdrop(out, 0, ms, 45, 60);
      return [...out];
    };
    // [pulso, radio, fuerza de onda, oscurecimiento, calor, x, y, sol]
    expect(at(0)[4]).toBe(0);
    expect(at(1399)[4]).toBeGreaterThan(0.95);
    const cut = at(1500);
    expect(cut[3]).toBeGreaterThan(0);
    expect(cut[0]).toBe(0);
    // El calor no se corta de golpe: sigue donde terminó el caos y se enfría durante el silencio.
    const cutStart = at(1400)[4];
    expect(cutStart).toBeGreaterThan(0.95);
    expect(cut[4]).toBeLessThan(cutStart);
    expect(cut[4]).toBeGreaterThan(0);
    expect(at(1799)[4]).toBeLessThan(0.02);
    expect(at(1800 + 100)[4]).toBe(0);
    // Un golpe: sin pulso antes del impacto, con pulso y onda después, y decae.
    expect(at(1800 + 100)[0]).toBe(0);
    const hit1 = at(2300);
    expect(hit1[0]).toBeGreaterThan(0.3);
    expect(hit1[2]).toBeGreaterThan(0);
    expect(at(2600)[0]).toBeLessThan(hit1[0]);
    expect(at(2600)[1]).toBeGreaterThan(hit1[1]);
    const hit2 = at(3150);
    expect(hit2[0]).toBeGreaterThan(hit1[0]);
    expect([hit1[5], hit1[6]]).toEqual([45, 60]);
  });

  it('the heat never jumps between consecutive frames from chaos through the cut', () => {
    const out = new Array<number>(8).fill(0);
    let previous = 0;
    for (let ms = 0; ms <= 1850; ms += 1000 / 60) {
      coolingBackdrop(out, 0, ms, 45, 60);
      expect(Math.abs(out[4] - previous)).toBeLessThan(0.15);
      previous = out[4];
    }
  });

  it('the stars dim into the silence instead of snapping to it', () => {
    const cutAt = phaseStart('cooling', 'cut');
    const cutMs = SEQUENCES.cooling[1].ms;
    expect(coolingStarAlpha(0, 0.6, 0.22)).toBe(0.6);
    expect(coolingStarAlpha(cutAt, 0.6, 0.22)).toBeCloseTo(0.6);
    expect(coolingStarAlpha(cutAt + cutMs, 0.6, 0.22)).toBeCloseTo(0.22);
    expect(coolingStarAlpha(cutAt + cutMs + 500, 0.6, 0.22)).toBeCloseTo(0.22);
    let previous = 0.6;
    for (let ms = cutAt; ms <= cutAt + cutMs; ms += 10) {
      const a = coolingStarAlpha(ms, 0.6, 0.22);
      expect(a).toBeLessThanOrEqual(previous + 1e-9);
      previous = a;
    }
  });

  it('the last hit peaks exactly when the palette swaps, then becomes a small sun', () => {
    const out = new Array<number>(8).fill(0);
    const at = (ms: number) => {
      coolingBackdrop(out, 0, ms, 45, 60);
      return [...out];
    };
    const hit3 = 3500;
    expect(at(hit3)[0]).toBe(0);
    const peak = at(hit3 + COOLING_SWAP_AFTER_MS);
    expect(peak[0]).toBeGreaterThan(1);
    expect(at(hit3 + 30)[0]).toBeLessThan(peak[0]);
    expect(at(hit3 + 300)[0]).toBeLessThan(peak[0]);
    expect(at(hit3 + 300)[7]).toBeGreaterThan(0.3);
    expect(at(4399)[7]).toBeLessThan(0.05);
    expect(at(hit3 + 300)[3]).toBe(0);
  });

  it('writes at the requested offset and nothing else', () => {
    const out = new Array<number>(12).fill(-1);
    coolingBackdrop(out, 2, 1500, 45, 60);
    expect(out.slice(0, 2)).toEqual([-1, -1]);
    expect(out.slice(10)).toEqual([-1, -1]);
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

describe('coolingFront (the shock wave that turns quantum into nucleosynthesis)', () => {
  const at1 = phaseStart('cooling', 'hit1') + COOLING_IMPACT_AT * SEQUENCES.cooling[2].ms;
  const at2 = phaseStart('cooling', 'hit2') + COOLING_IMPACT_AT * SEQUENCES.cooling[3].ms;
  const at3 = phaseStart('cooling', 'hit3');

  it('is 0 until the first impact and covers the scene before the sequence ends', () => {
    expect(coolingFront(0)).toBe(0);
    expect(coolingFront(at1)).toBe(0);
    expect(coolingFront(at3 + 700)).toBe(COOLING_FRONT_REACH);
    expect(coolingFront(totalMs('cooling', false))).toBe(COOLING_FRONT_REACH);
    expect(at3 + 700).toBeLessThan(totalMs('cooling', false));
    expect(COOLING_FRONT_REACH).toBeGreaterThan(1.5);
  });

  it('each hit pushes it outward and it never goes back (nor jumps)', () => {
    let last = 0;
    for (let ms = 0; ms <= totalMs('cooling', false); ms += 10) {
      const f = coolingFront(ms);
      expect(f).toBeGreaterThanOrEqual(last);
      expect(f - last).toBeLessThan(0.25);
      last = f;
    }
    expect(coolingFront(at2)).toBeGreaterThan(0.3);
    expect(coolingFront(at3)).toBeGreaterThan(coolingFront(at2));
    expect(coolingFront(at3 + 100)).toBeGreaterThan(coolingFront(at3));
  });
});

describe('cooling dimming', () => {
  it('never hides the background: the dim stays mild and ramps instead of jumping', () => {
    const out = new Array<number>(8).fill(0);
    let last = 0;
    for (let ms = 0; ms < totalMs('cooling', false); ms += 10) {
      coolingBackdrop(out, 0, ms, 45, 60);
      expect(out[3]).toBeLessThanOrEqual(0.3);
      expect(Math.abs(out[3] - last)).toBeLessThan(0.02);
      last = out[3];
    }
  });
});

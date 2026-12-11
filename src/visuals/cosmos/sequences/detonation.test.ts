// points.ts importa Skia (ESM); acá solo se usan los lotes de puntos.
jest.mock('@shopify/react-native-skia', () => ({ PointMode: { Points: 0 } }));

import { DETONATION_PEAK_AFTER_MS, SEQUENCES, phaseStart, totalMs } from '../../sequence/timeline';
import { createBatches } from '../points';
import {
  DETONATION_BACKDROP_FLOATS,
  DETONATION_BANG_FLOATS,
  DETONATION_BLAST_AT,
  DETONATION_MAX_POINTS,
  DETONATION_PEAK_AT,
  detonationBackdrop,
  detonationBuild,
  detonationFall,
  detonationPhaseAt,
  detonationShakeAmount,
  detonationShakeX,
  detonationShakeY,
  detonationTremble,
  detonationWhite,
  drawFlungStars,
} from './detonation';
import type { StarTarget } from './prologue';

const TOTAL = totalMs('detonation', false);
const SILENCE_AT = phaseStart('detonation', 'silence');
const COLLAPSE_AT = phaseStart('detonation', 'collapse');
const COOL_AT = phaseStart('detonation', 'cool');

function target(): StarTarget {
  const stars = [];
  for (let i = 0; i < 46; i++) {
    stars.push({
      x: ((i * 37) % 100) / 100,
      y: ((i * 53) % 100) / 100,
      p: (i * 0.137) % 1,
      big: i % 5 === 0,
    });
  }
  return {
    pointPaint: {} as never,
    batches: createBatches(),
    cell: 4,
    cx: 45,
    cy: 100,
    k: 0,
    wCells: 90,
    hCells: 200,
    stars,
  };
}

const used = (r: StarTarget) => r.batches.reduce((n, b) => n + b.used, 0);
const snapshot = (r: StarTarget) =>
  r.batches.map((b) => b.pool.slice(0, b.used).map((p) => [p.x, p.y]));
const frames = () => {
  const list: number[] = [];
  for (let ms = 0; ms < TOTAL; ms += 1000 / 60) list.push(ms);
  return list;
};
const backdrop = (ms: number, progress = 1) => {
  const out = new Array<number>(20).fill(-1);
  detonationBackdrop(out, 2, 10, ms, 45, 100, progress);
  return { fx: out.slice(2, 10), bang: out.slice(10, 16), all: out };
};

describe('detonation timeline', () => {
  it('lasts about 4.5 s, with a silence of 500 ms right before the blast', () => {
    expect(TOTAL).toBeLessThanOrEqual(5000);
    expect(DETONATION_BLAST_AT - SILENCE_AT).toBe(500);
    expect(DETONATION_PEAK_AT).toBe(DETONATION_BLAST_AT + DETONATION_PEAK_AFTER_MS);
  });

  it('names the phase of every instant', () => {
    expect(detonationPhaseAt(0)).toBe('hold');
    expect(detonationPhaseAt(COLLAPSE_AT)).toBe('collapse');
    expect(detonationPhaseAt(SILENCE_AT)).toBe('silence');
    expect(detonationPhaseAt(DETONATION_BLAST_AT)).toBe('blast');
    expect(detonationPhaseAt(COOL_AT)).toBe('cool');
    expect(detonationPhaseAt(TOTAL + 100)).toBe('cool');
  });

  it('builds the preview up during the hold and keeps it there', () => {
    expect(detonationBuild(0)).toBe(0);
    expect(detonationBuild(COLLAPSE_AT)).toBe(1);
    expect(detonationBuild(TOTAL)).toBe(1);
  });
});

describe('detonation fall, tremble and shake', () => {
  it('falls only during the collapse and the silence, and is gone with the blast', () => {
    expect(detonationFall(COLLAPSE_AT - 1)).toBe(0);
    expect(detonationFall(COLLAPSE_AT + 10)).toBeGreaterThan(0);
    expect(detonationFall(SILENCE_AT - 1)).toBeGreaterThan(0.9);
    expect(detonationFall(SILENCE_AT + 100)).toBe(1);
    expect(detonationFall(DETONATION_BLAST_AT)).toBe(0);
    let last = 0;
    for (let ms = COLLAPSE_AT; ms < SILENCE_AT; ms += 10) {
      const k = detonationFall(ms);
      expect(k).toBeGreaterThanOrEqual(last);
      last = k;
    }
  });

  it('trembles more in the hold and stops with the collapse', () => {
    expect(detonationTremble(0)).toBe(0);
    expect(detonationTremble(COLLAPSE_AT - 1)).toBeGreaterThan(0.9);
    expect(detonationTremble(SILENCE_AT)).toBe(0);
    expect(detonationTremble(DETONATION_BLAST_AT + 100)).toBe(0);
  });

  it('shakes up to 8 cells at the blast, decays, and does not shake in the silence', () => {
    expect(detonationShakeAmount(DETONATION_BLAST_AT)).toBe(8);
    expect(detonationShakeAmount(DETONATION_BLAST_AT + 300)).toBeLessThan(8);
    expect(detonationShakeAmount(DETONATION_BLAST_AT + 300)).toBeGreaterThan(
      detonationShakeAmount(DETONATION_BLAST_AT + 600),
    );
    expect(detonationShakeAmount(DETONATION_BLAST_AT + 1000)).toBe(0);
    expect(detonationShakeAmount(SILENCE_AT + 100)).toBe(0);
    expect(detonationShakeAmount(COLLAPSE_AT + 100)).toBe(0);
    for (const ms of frames()) {
      const x = detonationShakeX(ms);
      const y = detonationShakeY(ms);
      expect(Number.isInteger(x)).toBe(true);
      expect(Number.isInteger(y)).toBe(true);
      expect(Math.abs(x)).toBeLessThanOrEqual(8);
      expect(Math.abs(y)).toBeLessThanOrEqual(8);
      if (detonationShakeAmount(ms) === 0) expect([x, y]).toEqual([0, 0]);
    }
  });
});

describe('detonation white', () => {
  it('rises to a full white at the peak, holds a moment and cools to nothing', () => {
    expect(detonationWhite(-5)).toBe(0);
    expect(detonationWhite(0)).toBe(0);
    expect(detonationWhite(DETONATION_PEAK_AFTER_MS)).toBeGreaterThanOrEqual(1);
    expect(detonationWhite(DETONATION_PEAK_AFTER_MS + 60)).toBeGreaterThanOrEqual(1);
    expect(detonationWhite(DETONATION_PEAK_AFTER_MS / 2)).toBeLessThan(1);
    // Se apaga del todo antes de que termine la secuencia.
    expect(detonationWhite(TOTAL - DETONATION_BLAST_AT)).toBe(0);
    let last = Infinity;
    for (let since = DETONATION_PEAK_AFTER_MS + 120; since < 2500; since += 20) {
      const w = detonationWhite(since);
      expect(w).toBeLessThanOrEqual(last);
      last = w;
    }
  });
});

describe('detonation backdrop (shader uniforms)', () => {
  it('writes only its own floats', () => {
    const { all } = backdrop(DETONATION_BLAST_AT + 200);
    expect(DETONATION_BACKDROP_FLOATS).toBe(8);
    expect(DETONATION_BANG_FLOATS).toBe(6);
    expect(all.slice(0, 2)).toEqual([-1, -1]);
    expect(all.slice(16)).toEqual([-1, -1, -1, -1]);
  });

  it('cracks at full progress in the hold, with a beat that runs through them', () => {
    const { fx, bang } = backdrop(300);
    expect(bang[0]).toBe(1);
    expect(bang[2]).toBe(0);
    expect(bang[3]).toBe(0);
    expect(fx[2]).toBeGreaterThan(0);
    // Sin toques (vista previa) las grietas siguen el avance que se les pase.
    expect(backdrop(300, 0.4).bang[0]).toBe(0.4);
  });

  it('turns the void off in the collapse and keeps it black in the silence', () => {
    const early = backdrop(COLLAPSE_AT + 10).bang[3];
    const late = backdrop(SILENCE_AT - 10).bang[3];
    expect(early).toBeLessThan(late);
    expect(late).toBeGreaterThan(0.9);
    const silent = backdrop(SILENCE_AT + 250);
    expect(silent.bang[3]).toBe(1);
    // Sin pulso, sin onda, sin blanco, sin temblor: nada de nada.
    expect(silent.fx[0]).toBe(0);
    expect(silent.fx[2]).toBe(0);
    expect(silent.bang[2]).toBe(0);
    expect([silent.bang[4], silent.bang[5]]).toEqual([0, 0]);
  });

  it('floods the screen white at the blast with a wave that grows and decays', () => {
    const peak = backdrop(DETONATION_PEAK_AT);
    expect(peak.bang[2]).toBeGreaterThanOrEqual(1);
    const a = backdrop(DETONATION_BLAST_AT + 100);
    const b = backdrop(DETONATION_BLAST_AT + 500);
    expect(b.fx[1]).toBeGreaterThan(a.fx[1]);
    expect(b.fx[2]).toBeLessThan(a.fx[2]);
    expect(peak.fx[5]).toBe(45);
    expect(peak.fx[6]).toBe(100);
  });

  it('cools down: the heat and the pulse fade to nothing and the white is gone by the end', () => {
    const hotter = backdrop(DETONATION_PEAK_AT + 100);
    const cooler = backdrop(COOL_AT + 800);
    expect(hotter.fx[4]).toBeGreaterThan(cooler.fx[4]);
    expect(hotter.fx[0]).toBeGreaterThan(cooler.fx[0]);
    expect(backdrop(TOTAL - 1).bang[2]).toBe(0);
    // El vacío viejo sigue apagado hasta el final (la escena real queda debajo).
    expect(backdrop(TOTAL - 1).bang[3]).toBe(1);
  });

  it('is deterministic', () => {
    for (const ms of frames()) expect(backdrop(ms)).toEqual(backdrop(ms));
  });

  it('keeps the phases of the plan', () => {
    expect(SEQUENCES.detonation.map((p) => p.name)).toEqual([
      'hold',
      'collapse',
      'silence',
      'blast',
      'cool',
    ]);
  });
});

describe('flung stars', () => {
  it('draws nothing before the blast', () => {
    const r = target();
    drawFlungStars(r, DETONATION_BLAST_AT - 1, 0, 0);
    expect(used(r)).toBe(0);
  });

  it('no frame asks for more points than the cap', () => {
    for (const ms of frames()) {
      const r = target();
      drawFlungStars(r, ms, 3, -2);
      expect(used(r)).toBeLessThanOrEqual(DETONATION_MAX_POINTS);
    }
  });

  it('starts at the dot and ends far from it, moving away', () => {
    const start = target();
    drawFlungStars(start, DETONATION_BLAST_AT + 1, 0, 0);
    const near = (r: StarTarget) =>
      r.batches
        .flatMap((b) => b.pool.slice(0, b.used))
        .filter((p) => Math.hypot(p.x / 4 - 45, p.y / 4 - 100) < 6).length;
    expect(near(start)).toBeGreaterThan(0);
    const late = target();
    drawFlungStars(late, DETONATION_BLAST_AT + 700, 0, 0);
    expect(near(late)).toBeLessThan(near(start));
  });

  it('draws the same frame twice (no randomness)', () => {
    for (const ms of frames()) {
      const a = target();
      const b = target();
      drawFlungStars(a, ms, 1, 1);
      drawFlungStars(b, ms, 1, 1);
      expect(snapshot(a)).toEqual(snapshot(b));
    }
  });
});

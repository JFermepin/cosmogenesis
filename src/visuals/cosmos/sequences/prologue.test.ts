// points.ts importa Skia (ESM); acá solo se usan los lotes de puntos.
jest.mock('@shopify/react-native-skia', () => ({ PointMode: { Points: 0 } }));

import { createBatches } from '../points';
import {
  PROLOGUE_MAX_POINTS,
  STAR_COUNT,
  drawPrologueDot,
  drawVoidStars,
  prologueBackdrop,
  type StarTarget,
} from './prologue';

function target(): StarTarget {
  const stars = [];
  for (let i = 0; i < STAR_COUNT; i++) {
    stars.push({
      x: ((i * 37) % 100) / 100,
      y: ((i * 53) % 100) / 100,
      p: (i * 0.137) % 1,
      big: i % 3 === 0,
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

describe('prologue backdrop (shader uniforms)', () => {
  const run = (progress: number, age: number) => {
    const out = new Array<number>(20).fill(-1);
    prologueBackdrop(out, 2, 10, progress, age, 30, 40);
    return { fx: out.slice(2, 10), bang: out.slice(10, 16), all: out };
  };

  it('is the plain void with no taps: everything in zero', () => {
    const { fx, bang } = run(0, Infinity);
    expect(fx).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(bang).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('writes only its own floats', () => {
    const { all } = run(0.5, 0.1);
    expect(all.slice(0, 2)).toEqual([-1, -1]);
    expect(all.slice(16)).toEqual([-1, -1, -1, -1]);
  });

  it('grows the cracks with the taps and lights them up more', () => {
    const a = run(0.2, Infinity).bang;
    const b = run(0.8, Infinity).bang;
    expect(a[0]).toBe(0.2);
    expect(b[0]).toBe(0.8);
    expect(b[1]).toBeGreaterThan(a[1]);
  });

  it('sends a wave from the tap that grows and fades, then goes away', () => {
    const young = run(0.5, 0.1).fx;
    const old = run(0.5, 0.6).fx;
    expect(old[1]).toBeGreaterThan(young[1]);
    expect(old[2]).toBeLessThan(young[2]);
    expect([young[5], young[6]]).toEqual([30, 40]);
    expect(run(0.5, 3).fx).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  });
});

describe('void stars', () => {
  it('stay still and in place without taps', () => {
    const a = target();
    const b = target();
    drawVoidStars(a, 1.234, 0.4, 0, 0);
    drawVoidStars(b, 1.234, 0.4, 0, 0);
    expect(snapshot(a)).toEqual(snapshot(b));
  });

  it('are pulled toward the dot as the taps go up', () => {
    const dist = (progress: number) => {
      const r = target();
      drawVoidStars(r, 0, 1, progress, 0);
      const points = r.batches.flatMap((batch) => batch.pool.slice(0, batch.used));
      return (
        points.reduce((sum, p) => sum + Math.hypot(p.x / 4 - 45, p.y / 4 - 100), 0) / points.length
      );
    };
    expect(dist(1)).toBeLessThan(dist(0));
  });

  it('draw the same frame twice (the tremble is a hash, not a random)', () => {
    for (let t = 0; t < 3; t += 0.1) {
      const a = target();
      const b = target();
      drawVoidStars(a, t, 0.7, 0.8, 1);
      drawVoidStars(b, t, 0.7, 0.8, 1);
      expect(snapshot(a)).toEqual(snapshot(b));
    }
  });

  it('draw nothing with no alpha', () => {
    const r = target();
    drawVoidStars(r, 1, 0, 1, 1);
    expect(used(r)).toBe(0);
  });

  it('with the dot never ask for more points than the cap', () => {
    for (let t = 0; t < 3; t += 1 / 60) {
      const r = target();
      drawVoidStars(r, t, 1, 1, 1);
      drawPrologueDot(r, t, false, 1, 1, true, 0);
      expect(used(r)).toBeLessThanOrEqual(PROLOGUE_MAX_POINTS);
    }
  });

  it('leave a single point once the dot has collapsed', () => {
    const r = target();
    drawPrologueDot(r, 1, false, 1, 0, false, 1);
    expect(used(r)).toBe(2);
  });
});

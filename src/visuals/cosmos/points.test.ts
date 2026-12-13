// points.ts importa Skia (ESM); acá solo se usan los lotes de puntos.
jest.mock('@shopify/react-native-skia', () => ({ PointMode: { Points: 0 } }));

import { addPlainPoint, addPoint, createBatches, type DrawTarget } from './points';

function target(patch: Partial<DrawTarget> = {}): DrawTarget {
  return {
    pointPaint: {} as never,
    batches: createBatches(),
    cell: 1,
    cx: 50,
    cy: 50,
    k: 0,
    ...patch,
  };
}

/** El único punto dibujado, en celdas (cell = 1, centrado en la celda). */
const only = (r: DrawTarget) => {
  const points = r.batches.flatMap((b) => b.pool.slice(0, b.used));
  expect(points).toHaveLength(1);
  return { x: points[0].x - 0.5, y: points[0].y - 0.5 };
};

describe('addPoint', () => {
  it('pulls straight to the center when there is no twist', () => {
    const a = target({ k: 0.5 });
    addPoint(a, 7, 70, 50, false);
    expect(only(a)).toEqual({ x: 60, y: 50 });
    const b = target({ k: 0.5, twist: 0 });
    addPoint(b, 7, 70, 50, false);
    expect(only(b)).toEqual({ x: 60, y: 50 });
  });

  it('with a twist the point also turns around the center, at the same distance', () => {
    const r = target({ k: 0.5, twist: Math.PI / 2 });
    addPoint(r, 7, 70, 50, false);
    const p = only(r);
    // (20, 0) * 0.5 = (10, 0) girado 90 grados = (0, 10).
    expect(p).toEqual({ x: 50, y: 60 });
  });

  it('a twist never moves the point farther from the center than the straight fall', () => {
    for (let k = 0; k <= 1; k += 0.25) {
      const r = target({ k, twist: 2 * k });
      addPoint(r, 7, 90, 20, false);
      const p = only(r);
      expect(Math.hypot(p.x - 50, p.y - 50)).toBeLessThanOrEqual(Math.hypot(40, 30) * (1 - k) + 1);
    }
  });

  it('addPlainPoint ignores the fall', () => {
    const r = target({ k: 1, twist: 3 });
    addPlainPoint(r, 7, 12, 34, false);
    expect(only(r)).toEqual({ x: 12, y: 34 });
  });
});

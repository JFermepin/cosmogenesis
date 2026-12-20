import { ERA_IDS } from '../src/engine/content';
import type { SimReport } from '../src/engine/sim/simulate';
import { eraRows, ratioAxisMax, tapShareCurves } from './balance-report';

describe('eraRows', () => {
  it('calcula la razón al objetivo y la banda de ±15 %', () => {
    const rows = eraRows({ quantum: 4.5, nucleosynthesis: 9.2, stellar: 20 });
    const byEra = Object.fromEntries(rows.map((r) => [r.era, r]));
    expect(byEra.quantum).toMatchObject({ ratio: 1, within: true });
    // 9,2 / 8 = 1,15: justo en el borde de la banda.
    expect(byEra.nucleosynthesis.within).toBe(true);
    expect(byEra.stellar.within).toBe(false);
    expect(byEra.galactic).toMatchObject({ minutes: null, ratio: null, within: false });
    expect(rows).toHaveLength(ERA_IDS.length);
  });
});

describe('ratioAxisMax', () => {
  it('cubre la banda y las barras en múltiplos de 0,5, mínimo 1,5', () => {
    expect(ratioAxisMax([null, 0.4])).toBe(1.5);
    expect(ratioAxisMax([1, 1.6])).toBe(2);
    expect(ratioAxisMax([2.01])).toBe(2.5);
  });
});

describe('tapShareCurves', () => {
  it('promedia por tramo dentro de la ventana de la era y deja null donde no hay muestras', () => {
    const report = {
      universes: [
        {
          startedAt: 0,
          endedAt: null,
          eraReachedAt: { quantum: 0, nucleosynthesis: 100 },
        },
      ],
      finalAt: null,
      tapShare: [
        { t: 10, universe: 0, era: 'quantum', share: 0.8 },
        { t: 20, universe: 0, era: 'quantum', share: 0.6 },
        { t: 90, universe: 0, era: 'quantum', share: 0.2 },
        { t: 150, universe: 0, era: 'nucleosynthesis', share: 0.5 },
      ],
    } as unknown as SimReport;
    const curves = tapShareCurves(report, 2);
    // Primer tramo (0–50 s): 0,8 y 0,6; segundo tramo: 0,2.
    expect(curves.quantum?.[0]).toBeCloseTo(0.7);
    expect(curves.quantum?.[1]).toBeCloseTo(0.2);
    // Nucleosíntesis no tiene ventana (no se abrió la siguiente).
    expect(curves.nucleosynthesis).toBeUndefined();
  });
});

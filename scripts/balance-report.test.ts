import { ERA_IDS } from '../src/engine/content';
import type { SimReport } from '../src/engine/sim/simulate';
import {
  formatNoveltyGaps,
  renderReportHtml,
  eraRows,
  ratioAxisMax,
  tapShareCurves,
} from './balance-report';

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
        // Visita posterior de la cuántica en otro universo: se ignora.
        { t: 1000, universe: 1, era: 'quantum', share: 0.99 },
        { t: 1100, universe: 1, era: 'quantum', share: 0.99 },
      ],
    } as unknown as SimReport;
    const curves = tapShareCurves(report, 2);
    // La visita va de 10 a 90 s: primer tramo 0,8 y 0,6; segundo tramo 0,2.
    expect(curves.quantum?.[0]).toBeCloseTo(0.7);
    expect(curves.quantum?.[1]).toBeCloseTo(0.2);
    // Nucleosíntesis no tiene ventana (no se abrió la siguiente).
    expect(curves.nucleosynthesis).toBeUndefined();
  });
});

describe('renderReportHtml con datos vacíos', () => {
  const emptyReport = {
    universes: [{ startedAt: 0, endedAt: null, eraReachedAt: { quantum: 0 } }],
    totalSeconds: 600,
    finalAt: null,
    finalActiveSeconds: null,
    firstCrunchAvailableAt: null,
    crunches: 0,
    milestoneAt: {},
    noveltyAt: [],
    upgradeFirstAt: {},
    stalled: false,
    stalledAt: null,
  } as unknown as SimReport;

  it('no emite NaN ni Infinity sin tapShare, con una era sin ventana y sin pacing', () => {
    const html = renderReportHtml([{ name: 'base', report: emptyReport }], []);
    expect(html).not.toMatch(/NaN|Infinity/);
    expect(html).toContain('Sin muestras del peso del toque.');
    expect(html.match(/Sin datos\./g)).toHaveLength(2);
  });

  it('nombra los tres mayores huecos de novedad y los marca en la línea de tiempo', () => {
    const report = {
      ...emptyReport,
      noveltyAt: [100, 400, 700],
      finalAt: 1000,
      totalSeconds: 1000,
    } as unknown as SimReport;
    const html = renderReportHtml([{ name: 'base', report }], []);
    for (const from of ['0.03', '0.11', '0.19']) {
      expect(html).toContain(`desde las ${from} h`);
    }
    expect(html.match(/class="gap"/g)).toHaveLength(3);
    expect(html.match(/sin novedad"/g)).toHaveLength(3);
  });

  it('da el formato de consola de los huecos', () => {
    expect(
      formatNoveltyGaps([
        { from: 15552, seconds: 2184 },
        { from: 20088, seconds: 2184 },
        { from: 11556, seconds: 1440 },
      ]),
    ).toBe('36 @4.32h · 36 @5.58h · 24 @3.21h');
  });

  it('muestra el aviso si todos los tramos de las curvas son null', () => {
    const report = {
      ...emptyReport,
      universes: [
        { startedAt: 0, endedAt: null, eraReachedAt: { quantum: 0, nucleosynthesis: 100 } },
      ],
      tapShare: [],
    } as unknown as SimReport;
    const html = renderReportHtml([{ name: 'base', report }], []);
    expect(html).not.toMatch(/NaN|Infinity/);
    expect(html).toContain('Sin muestras del peso del toque.');
  });
});

import { simulate, type SimReport } from './simulate';
import { inRange, planetMissReason, summarize, type SimSummary } from './targets';

/**
 * Cotas amplias alrededor de los objetivos: un cambio de contenido que rompa el ritmo del
 * juego falla en CI. Los objetivos finos los verifica `npm run balance`.
 */
const GUARD = {
  era2Minutes: [5, 25],
  firstCrunchHours: [0.5, 3],
  crunches: [3, 8],
  planetHours: [4, 14],
  /** Acota el último universo: la inflación de un costo tardío no se esconde en el total. */
  lastUniverseHours: [0, 2],
} as const;

/** Mismo paso que `npm run balance` (ver SimOptions.dt). */
const DT = 5;

describe('balance guard (base profile)', () => {
  let report: SimReport;
  let summary: SimSummary;

  beforeAll(() => {
    report = simulate({ dt: DT, maxHours: 16, sampleEverySeconds: 3600 });
    summary = summarize(report);
  }, 120_000);

  it('does not stall and reaches the planet', () => {
    const reason = report.planetAt === null ? planetMissReason(report) : 'ok';
    expect({ reason, stalledHours: summary.stalledHours }).toEqual({
      reason: 'ok',
      stalledHours: null,
    });
  });

  it.each(Object.keys(GUARD) as (keyof typeof GUARD)[])('%s within the guard range', (key) => {
    const value = summary[key];
    const [lo, hi] = GUARD[key];
    const detail =
      value === null && key === 'planetHours'
        ? `${key}: ${planetMissReason(report)} (guard ${lo}–${hi})`
        : `${key} = ${value === null ? 'never' : value.toFixed(2)} (guard ${lo}–${hi})`;
    // El diff de Jest muestra el valor y el rango cuando falla.
    expect(inRange(value, GUARD[key]) ? 'within guard' : detail).toBe('within guard');
  });
});

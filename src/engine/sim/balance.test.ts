import { TIERED_UPGRADES } from '../content';
import { DEFAULT_DT, simulate, type SimReport } from './simulate';
import { finalMissReason, inRange, summarize, type SimSummary } from './targets';

/**
 * Cotas amplias alrededor de los objetivos: un cambio de contenido que rompa el ritmo del
 * juego falla en CI. Los objetivos finos los verifica `npm run balance`.
 */
const GUARD = {
  /** Línea base 11,3 min ± 20 %. */
  era2Minutes: [9, 13.6],
  /** Línea base 1,11 h ± 20 %. */
  firstCrunchHours: [0.89, 1.34],
  crunches: [5, 8],
  /** Línea base 4,41 h ± 20 %. */
  earthHours: [3.53, 5.29],
  /** Línea base 6,12 h ± 20 %. */
  finalHours: [4.9, 7.34],
  /** Es el objetivo, no una cota amplia: siempre hay algo nuevo para hacer (línea base 26 min). */
  noveltyGapMinutes: [0, 30],
  /** Acota el último universo: la inflación de un costo tardío no se esconde en el total. */
  lastUniverseHours: [0, 2],
} as const;

describe('balance guard (base profile)', () => {
  let report: SimReport;
  let summary: SimSummary;

  beforeAll(() => {
    report = simulate({ dt: DEFAULT_DT, maxHours: 16, sampleEverySeconds: 3600 });
    summary = summarize(report);
  }, 360_000);

  it('does not stall and reaches the end', () => {
    const reason = report.finalAt === null ? finalMissReason(report) : 'ok';
    expect({ reason, stalledHours: summary.stalledHours }).toEqual({
      reason: 'ok',
      stalledHours: null,
    });
  });

  it.each(Object.keys(GUARD) as (keyof typeof GUARD)[])('%s within the guard range', (key) => {
    const value = summary[key];
    const [lo, hi] = GUARD[key];
    const detail =
      value === null && key === 'finalHours'
        ? `${key}: ${finalMissReason(report)} (guard ${lo}–${hi})`
        : `${key} = ${value === null ? 'never' : value.toFixed(2)} (guard ${lo}–${hi})`;
    // El diff de Jest muestra el valor y el rango cuando falla.
    expect(inRange(value, GUARD[key]) ? 'within guard' : detail).toBe('within guard');
  });

  describe('stellar forge costs (not modelled by the simulator)', () => {
    const { tiers } = TIERED_UPGRADES.stellarForge;
    const gains = () => report.universes.map((u) => u.gain ?? 0);
    const earned = (crunches: number) =>
      gains()
        .slice(0, crunches)
        .reduce((a, b) => a + b, 0);

    it('can buy the first level with the singularities of the first crunch', () => {
      expect(tiers[0].cost).toBeLessThanOrEqual(earned(1));
    });

    it('cannot buy the last level before the third crunch, but can by then', () => {
      const last = tiers[tiers.length - 1].cost;
      expect(last).toBeGreaterThan(earned(2));
      expect(last).toBeLessThanOrEqual(earned(3));
    });
  });

  describe('phenomenon frequency costs (not modelled by the simulator)', () => {
    const { tiers } = TIERED_UPGRADES.phenomenonFrequency;
    const earned = (crunches: number) =>
      report.universes
        .slice(0, crunches)
        .map((u) => u.gain ?? 0)
        .reduce((a, b) => a + b, 0);

    it('can buy the first level with the singularities of the first crunch', () => {
      expect(tiers[0].cost).toBeLessThanOrEqual(earned(1));
    });

    it('cannot buy the last level before the third crunch, but can by then', () => {
      const last = tiers[tiers.length - 1].cost;
      expect(last).toBeGreaterThan(earned(2));
      expect(last).toBeLessThanOrEqual(earned(3));
    });
  });
});

import { PHENOMENON, TIERED_UPGRADES } from '../content';
import {
  LADDER_ERAS,
  decisionsPerWindow,
  ladderOf,
  minTapShare,
  simulateArc,
  type ArcReport,
} from './arc';
import { DEFAULT_DT, simulate, type SimReport } from './simulate';
import { inRange, planetMissReason, summarize, type SimSummary } from './targets';

/**
 * Cotas amplias alrededor de los objetivos: un cambio de contenido que rompa el ritmo del
 * juego falla en CI. Los objetivos finos los verifica `npm run balance`.
 */
const GUARD = {
  /** Línea base 10,8 min ± 20 %. */
  era2Minutes: [8.64, 12.96],
  /** Línea base 1,38 h ± 20 %. */
  firstCrunchHours: [1.1, 1.66],
  crunches: [3, 8],
  /** Línea base 5,83 h ± 20 % (el objetivo fino de 6–10 h es del frente 3). */
  planetHours: [4.66, 7],
  /** Acota el último universo: la inflación de un costo tardío no se esconde en el total. */
  lastUniverseHours: [0, 2],
} as const;

// En pausa mientras el simulador no conoce las eras nuevas: se reactiva con los objetivos nuevos.
describe.skip('balance guard (base profile)', () => {
  let report: SimReport;
  let summary: SimSummary;

  beforeAll(() => {
    report = simulate({ dt: DEFAULT_DT, maxHours: 16, sampleEverySeconds: 3600 });
    summary = summarize(report);
  }, 240_000);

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

describe('first universe arc (frente 1)', () => {
  let arc: ArcReport;

  beforeAll(() => {
    arc = simulateArc(3 * 3600);
  }, 240_000);

  it('rejects a dt above visibleSeconds: the phenomena would switch off', () => {
    expect(() => simulateArc(60, PHENOMENON.visibleSeconds + 1)).toThrow();
  });

  it('buys the first upgrade within 60 s', () => {
    expect(Math.min(...(Object.values(arc.upgradeAt) as number[]))).toBeLessThanOrEqual(60);
  });

  it('buys at least one upgrade or era in each 3-min window of the first 15 min', () => {
    const windows = decisionsPerWindow(arc, 180, 900);
    expect(windows.map((n) => n > 0)).toEqual([true, true, true, true, true]);
  });

  it.each(LADDER_ERAS)('the tap share drops below 15 %% in the %s era', (era) => {
    const min = minTapShare(arc, era);
    expect(min).not.toBeNull();
    expect(min!).toBeLessThan(0.15);
  });

  it.each(LADDER_ERAS)('completes the %s ladder in the first universe', (era) => {
    const missing = ladderOf(era).filter((id) => arc.upgradeAt[id] === undefined);
    expect(missing).toEqual([]);
  });
});

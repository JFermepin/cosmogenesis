import { ERA_IDS, TIERED_UPGRADES, type EraId } from '../content';
import { catchesEveryPhenomenon } from './policy';
import { DEFAULT_DT, simulate, type SimReport } from './simulate';
import {
  BALANCE_TARGETS,
  autobuyFraction,
  checkAttentive,
  eraMinutes,
  finalMissReason,
  inRange,
  prestigeAccelerates,
  summarize,
  tapShareProfile,
  type SimSummary,
} from './targets';

/**
 * Cotas amplias alrededor de la línea base medida (frente 3, 20/12/2026): un cambio de contenido
 * que rompa el ritmo del juego falla en CI. Los objetivos finos los verifica `npm run balance`.
 */
const GUARD = {
  /** Línea base 1,02 h ± 20 % (el primer crunch real; la disponibilidad es 0,58 h). */
  firstRealCrunchHours: [0.82, 1.22],
  crunches: [5, 8],
  /** Línea base 3,95 h ± 20 %. */
  earthHours: [3.16, 4.74],
  /** Línea base 6,19 h ± 20 %. */
  finalHours: [4.95, 7.43],
  /** Línea base 1,88 h ± 20 %: acota el último universo, la inflación de un costo tardío no se esconde en el total. */
  lastUniverseHours: [1.5, 2.25],
} as const;

/** Duración de cada era en la línea base (min, 20/12/2026) ± 20 %. */
const ERA_BASELINE_MINUTES: Readonly<Record<EraId, number>> = {
  quantum: 4.6,
  nucleosynthesis: 8.1,
  stellar: 16.8,
  galactic: 65.5,
  solar: 54.8,
  planet: 100.7,
  livingEarth: 121.1,
};
const ERA_GUARD_TOLERANCE = 0.2;

describe('balance guard (base profile)', () => {
  let report: SimReport;
  let summary: SimSummary;
  let attentive: SimReport;

  beforeAll(() => {
    report = simulate({
      dt: DEFAULT_DT,
      maxHours: 16,
      sampleEverySeconds: 3600,
      trackTapShare: true,
    });
    summary = summarize(report);
    // El jugador muy atento: caza todos los fenómenos y tiene la frecuencia al máximo.
    attentive = simulate({
      dt: DEFAULT_DT,
      maxHours: 16,
      sampleEverySeconds: 3600,
      catches: catchesEveryPhenomenon,
      tieredLevels: { phenomenonFrequency: TIERED_UPGRADES.phenomenonFrequency.tiers.length },
    });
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

  /**
   * Es el objetivo (≤ 30 min), no una cota amplia: siempre hay algo nuevo para hacer. Hoy el mayor
   * hueco mide 36 min (desde las 4,32 h), así que el objetivo está pendiente: el frente de
   * contenido nuevo lo baja a <= 30. Al cerrarlo, pasar `it.failing` a `it` normal (con
   * `it.failing`, Jest se pone rojo en cuanto la aserción deja de fallar, para no olvidarse).
   */
  it.failing('noveltyGapMinutes within the target (pending: 36 min measured)', () => {
    const gap = summary.noveltyGapMinutes;
    const range = BALANCE_TARGETS.noveltyGapMinutes;
    expect(
      inRange(gap, range)
        ? 'within target'
        : `noveltyGapMinutes = ${gap.toFixed(1)} (target ${range.join('–')})`,
    ).toBe('within target');
  });

  describe.each(ERA_IDS)('era %s', (era) => {
    it('lasts its baseline duration ± 20 %', () => {
      const min = eraMinutes(report)[era];
      const base = ERA_BASELINE_MINUTES[era];
      const range = [base * (1 - ERA_GUARD_TOLERANCE), base * (1 + ERA_GUARD_TOLERANCE)] as const;
      const detail = `era ${era} = ${min?.toFixed(1) ?? 'never'} min (guard ${range[0].toFixed(1)}–${range[1].toFixed(1)})`;
      expect(min !== undefined && inRange(min, range) ? 'within guard' : detail).toBe(
        'within guard',
      );
    });

    it('keeps the tap weight at most 25 % mid-era and 10 % leaving it', () => {
      const share = tapShareProfile(report)[era];
      expect(share).toBeDefined();
      const { tapShareMid, tapShareEnd } = BALANCE_TARGETS;
      if (share?.mid != null) expect(share.mid).toBeLessThanOrEqual(tapShareMid[1]);
      if (share?.end != null) expect(share.end).toBeLessThanOrEqual(tapShareEnd[1]);
    });

    it('buys its autobuy before 70 % of the era', () => {
      const fraction = autobuyFraction(report, era);
      // Las eras sin autocompra dan null y no tienen nada que cumplir.
      if (fraction !== null) {
        expect(inRange(fraction, BALANCE_TARGETS.autobuyEraFraction)).toBe(true);
      }
    });
  });

  it('prestige accelerates every universe', () => {
    expect(prestigeAccelerates(report)).toEqual([]);
  });

  it('the very attentive player ends at 0.75–1.0x the base final', () => {
    expect(checkAttentive(report, attentive)).toEqual([]);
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

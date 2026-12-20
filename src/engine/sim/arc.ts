import {
  ERA_IDS,
  GENERATOR_IDS,
  PHENOMENON,
  TAP_RESOURCE_BY_ERA,
  UPGRADES,
  UPGRADE_IDS,
  type EraId,
  type UpgradeId,
} from '../content';
import { igniteBigBang } from '../actions';
import { resourceRatePerSecond, tapGains } from '../formulas';
import { frontierEra } from '../phenomena';
import { createInitialState, type GameState } from '../state';
import { SIM_TAP_HEAT, TAPS_PER_SECOND, playStep, tapIsWorthIt } from './policy';

/**
 * Arco del primer universo (frente 1): cuándo se compra cada paso de la escalera, cuánto pesa el
 * toque en el recurso de toque de la era de frente y el ritmo de compras. Puro y determinista.
 */

/** Ventana (segundos) de la fracción de toque. */
export const TAP_SHARE_WINDOW_SECONDS = 60;
/** Eras con escalera en el frente 1. */
export const LADDER_ERAS = ['quantum', 'nucleosynthesis', 'stellar'] as const;

export type PurchaseKind = 'generator' | 'upgrade' | 'era';

export interface ArcPurchase {
  t: number;
  kind: PurchaseKind;
  /** Unidades (generadores) o 1 (mejora, era). */
  count: number;
}

export interface TapShareSample {
  /** Fin de la ventana. */
  t: number;
  era: EraId;
  /** Toque / (toque + producción) del recurso de toque de la era, en la ventana. */
  share: number;
}

export interface ArcReport {
  /** Cuándo se abrió cada era (la cuántica, en 0). */
  eraEnteredAt: Partial<Record<EraId, number>>;
  /** Cuándo se compró cada mejora. */
  upgradeAt: Partial<Record<UpgradeId, number>>;
  tapShare: TapShareSample[];
  purchases: ArcPurchase[];
  seconds: number;
}

/** Juega el primer universo con `playStep` durante `maxSeconds` (o hasta el primer crunch). */
export function simulateArc(maxSeconds: number, dt = 1): ArcReport {
  // Con un dt mayor el ciclo de fenómenos se apaga y el arco mediría sin ellos.
  if (!(dt > 0) || dt > PHENOMENON.visibleSeconds) {
    throw new Error(`simulateArc: dt=${dt} must be in (0, ${PHENOMENON.visibleSeconds}]`);
  }
  let s: GameState = igniteBigBang(createInitialState());
  let t = 0;
  const eraEnteredAt: Partial<Record<EraId, number>> = { [ERA_IDS[0]]: 0 };
  const upgradeAt: Partial<Record<UpgradeId, number>> = {};
  const tapShare: TapShareSample[] = [];
  const purchases: ArcPurchase[] = [];
  let windowTap = 0;
  let windowProduced = 0;
  let windowEra = frontierEra(s);
  let windowEnd = TAP_SHARE_WINDOW_SECONDS;

  while (t < maxSeconds && s.prestige.crunches === 0) {
    const prev = s;
    const era = frontierEra(prev);
    const resource = era === null ? undefined : TAP_RESOURCE_BY_ERA[era];
    const tapped =
      resource !== undefined && tapIsWorthIt(prev)
        ? (tapGains(prev, SIM_TAP_HEAT)
            .find((g) => g.era === era)
            ?.amount.toNumber() ?? 0) *
          TAPS_PER_SECOND *
          dt
        : 0;
    s = playStep(prev, dt);
    t += dt;

    // Al cambiar de era de frente, la ventana empieza de nuevo.
    if (era !== windowEra) {
      windowTap = 0;
      windowProduced = 0;
      windowEra = era;
      windowEnd = t - dt + TAP_SHARE_WINDOW_SECONDS;
    }
    windowTap += tapped;
    if (resource !== undefined) {
      windowProduced += resourceRatePerSecond(s, resource).toNumber() * dt;
    }
    if (t >= windowEnd && windowEra !== null) {
      const total = windowTap + windowProduced;
      tapShare.push({ t, era: windowEra, share: total > 0 ? windowTap / total : 0 });
      windowTap = 0;
      windowProduced = 0;
      windowEnd = t + TAP_SHARE_WINDOW_SECONDS;
    }

    for (const id of s.unlocked.eras) {
      if (!prev.unlocked.eras.includes(id)) {
        eraEnteredAt[id] ??= t;
        purchases.push({ t, kind: 'era', count: 1 });
      }
    }
    for (const id of s.upgrades) {
      if (!prev.upgrades.includes(id)) {
        upgradeAt[id] ??= t;
        purchases.push({ t, kind: 'upgrade', count: 1 });
      }
    }
    for (const id of GENERATOR_IDS) {
      const count = s.generators[id].sub(prev.generators[id]).toNumber();
      if (count > 0) purchases.push({ t, kind: 'generator', count });
    }
  }
  return { eraEnteredAt, upgradeAt, tapShare, purchases, seconds: t };
}

/** Pasos de la escalera de una era, en orden: toque, calor, fenómenos, autocompra. */
export function ladderOf(era: EraId): UpgradeId[] {
  const order = ['eraTapMultiplier', 'eraHeatCap', 'phenomena', 'autobuy'] as const;
  return order.flatMap((type) =>
    UPGRADE_IDS.filter((id) => {
      const effect = UPGRADES[id].effect;
      return effect.type === type && 'era' in effect && effect.era === era;
    }),
  );
}

/** Mejoras o eras compradas en cada ventana de `windowSeconds` desde 0 hasta `untilSeconds`. */
export function decisionsPerWindow(
  report: ArcReport,
  windowSeconds: number,
  untilSeconds: number,
): number[] {
  const windows = Math.ceil(untilSeconds / windowSeconds);
  return Array.from(
    { length: windows },
    (_, w) =>
      report.purchases.filter(
        (p) => p.kind !== 'generator' && p.t > w * windowSeconds && p.t <= (w + 1) * windowSeconds,
      ).length,
  );
}

/** Fracción de toque de la primera ventana de la era (informativo); null si no hubo muestra. */
export function firstTapShare(report: ArcReport, era: EraId): number | null {
  return report.tapShare.find((s) => s.era === era)?.share ?? null;
}

/** Fracción de toque mínima por era (las muestras de esa era). */
export function minTapShare(report: ArcReport, era: EraId): number | null {
  const shares = report.tapShare.filter((s) => s.era === era).map((s) => s.share);
  return shares.length === 0 ? null : Math.min(...shares);
}

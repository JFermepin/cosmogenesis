import { GENERATOR_THRESHOLDS, type GeneratorId } from '../content';

/**
 * Métrica de pulso: qué tan parejo es el ritmo de compras alrededor de cada umbral de
 * `GENERATOR_THRESHOLDS`. Un umbral duplica la producción del generador: está bien que el
 * jugador sienta un salto, pero el ritmo de compras tiene que volver a lo normal enseguida.
 * Pura: trabaja sobre el registro de compras que da `simulate` con `trackPurchases`.
 */

/** Ventana (segundos) a cada lado del cruce para medir compras por minuto. */
export const PULSE_WINDOW_SECONDS = 120;
/**
 * El ritmo "volvió" cuando el intervalo medido ya no es más corto que la línea base por más de
 * 10 %: se terminó la ráfaga que provoca el umbral. Es una condición de un solo lado a propósito:
 * con costos exponenciales el intervalo entre compras crece solo (tendencia, no pulso), y una
 * banda de ±10 % se "pasaría de largo" sin que haya habido ninguna ráfaga que medir.
 */
export const PULSE_TOLERANCE = 0.1;
/**
 * Tamaño de la ventana móvil de intervalos: la línea base y cada medición posterior promedian
 * el tiempo de las últimas 3 compras (con dt = 1 las compras caen de a varias en el mismo
 * segundo, y un intervalo suelto no dice nada).
 */
export const PULSE_INTERVAL_PURCHASES = 3;
/** Criterio de balance: tras un umbral el ritmo vuelve a la línea base en a lo sumo 5 compras. */
export const PULSE_MAX_PURCHASES = 5;

/** Una o más compras de un generador en un instante de la simulación. */
export interface PurchaseRecord {
  t: number;
  universe: number;
  generator: GeneratorId;
  count: number;
}

export interface PulseMetric {
  generator: GeneratorId;
  threshold: number;
  /** Instante (s) de la compra que cruza el umbral. */
  crossedAt: number;
  /** Compras/min en los 120 s previos (la ventana se recorta en t = 0; el pulso se mide en el primer universo). */
  perMinuteBefore: number;
  /** Compras/min en los 120 s posteriores (desde el cruce, inclusive). */
  perMinuteAfter: number;
  /**
   * Línea base: segundos entre compras, promediados sobre las últimas 3 hasta el cruce
   * inclusive. `null` si no hay 3 compras previas o fueron simultáneas (intervalo 0).
   */
  baselineInterval: number | null;
  /** Compras posteriores al cruce que registró el universo. */
  purchasesAfter: number;
  /**
   * Cuántas compras después del cruce hacen falta para que el intervalo de la ventana móvil de
   * 3 compras deje de estar más de 10 % por debajo de la línea base (1 = no hubo ráfaga).
   * `null` si nunca pasa en ese universo.
   */
  recoveryPurchases: number | null;
}

/** Instante de cada compra, una entrada por unidad, de un universo (índice = n.º de compra − 1). */
export function purchaseTimes(
  records: readonly PurchaseRecord[],
  universe: number,
): Partial<Record<GeneratorId, number[]>> {
  const out: Partial<Record<GeneratorId, number[]>> = {};
  for (const r of records) {
    if (r.universe !== universe) continue;
    const list = (out[r.generator] ??= []);
    for (let i = 0; i < r.count; i++) list.push(r.t);
  }
  return out;
}

function metricFor(
  generator: GeneratorId,
  threshold: number,
  times: readonly number[],
): PulseMetric {
  const c = threshold - 1;
  const crossedAt = times[c];
  const lo = Math.max(0, crossedAt - PULSE_WINDOW_SECONDS);
  const before = times.filter((t) => t >= lo && t < crossedAt).length;
  const beforeSpan = crossedAt - lo;
  const after = times.filter((t) => t >= crossedAt && t < crossedAt + PULSE_WINDOW_SECONDS).length;
  const n = PULSE_INTERVAL_PURCHASES;
  const baseline = c >= n ? (times[c] - times[c - n]) / n : null;
  const baselineInterval = baseline !== null && baseline > 0 ? baseline : null;
  let recoveryPurchases: number | null = null;
  if (baselineInterval !== null) {
    for (let k = 1; c + k < times.length; k++) {
      const interval = (times[c + k] - times[c + k - n]) / n;
      if (interval >= baselineInterval * (1 - PULSE_TOLERANCE)) {
        recoveryPurchases = k;
        break;
      }
    }
  }
  return {
    generator,
    threshold,
    crossedAt,
    perMinuteBefore: beforeSpan > 0 ? (before / beforeSpan) * 60 : 0,
    perMinuteAfter: (after / PULSE_WINDOW_SECONDS) * 60,
    baselineInterval,
    purchasesAfter: times.length - 1 - c,
    recoveryPurchases,
  };
}

/** Una métrica por cada umbral que el universo llegó a cruzar, en orden de generador. */
export function pulseMetrics(
  times: Partial<Record<GeneratorId, number[]>>,
  thresholds: readonly number[] = GENERATOR_THRESHOLDS,
): PulseMetric[] {
  const out: PulseMetric[] = [];
  for (const [generator, list] of Object.entries(times) as [GeneratorId, number[]][]) {
    for (const threshold of thresholds) {
      if (list.length >= threshold) out.push(metricFor(generator, threshold, list));
    }
  }
  return out;
}

/**
 * Umbrales que incumplen el criterio. Un umbral cruzado al final del universo (con
 * `PULSE_MAX_PURCHASES` compras o menos después) no se juzga: no hubo tiempo de verlo volver.
 */
export function checkPulse(metrics: readonly PulseMetric[]): string[] {
  const failures: string[] = [];
  for (const m of metrics) {
    const label = `${m.generator} ×${m.threshold}`;
    if (m.recoveryPurchases !== null) {
      if (m.recoveryPurchases > PULSE_MAX_PURCHASES) {
        failures.push(
          `pulse ${label}: ${m.recoveryPurchases} purchases to recover (max ${PULSE_MAX_PURCHASES})`,
        );
      }
    } else if (m.baselineInterval !== null && m.purchasesAfter > PULSE_MAX_PURCHASES) {
      failures.push(`pulse ${label}: pace never recovers (${m.purchasesAfter} purchases after)`);
    }
  }
  return failures;
}

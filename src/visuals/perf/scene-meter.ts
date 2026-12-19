/**
 * Medidor de escenas (solo en el build `perf`): muestra la era estelar completa o una era nueva con
 * todo activo (todas sus capas, rasgos al máximo, sus mecánicas, un fenómeno en cada cuadrante, un
 * brote y brasas) y mide los intervalos entre cuadros dibujados, en el nivel de calidad elegido. Es
 * la medición del celular que pide la spec del frente 5 antes de seguir con las otras eras.
 * Las funciones de medición son worklets: solo llaman a lo importado con `'worklet'` o definido más arriba.
 */
import type { PreviewScene } from '../identity-preview-store';
import { previewSceneFor } from '../preview-scene';
import { addFrame, createStats, percentile, slowPercent, type FrameStats } from './frame-stats';

/** La era estelar completa (la referencia) y las cuatro nuevas. */
export const METER_ERAS = ['stellar', 'galactic', 'solar', 'planet', 'livingEarth'] as const;
export type MeterEra = (typeof METER_ERAS)[number];

/** Tras cambiar de escena o de calidad no se mide la disolución ni la compilación. */
export const METER_WARMUP_MS = 1500;
/** Cada cuánto se publica el resultado acumulado. */
export const METER_REPORT_MS = 1000;

/** La escena de `era` con todo activo; no toca la partida y nada se puede cazar. */
export function meterScene(era: MeterEra): PreviewScene {
  return previewSceneFor(era);
}

export interface MeterReport {
  p95: number;
  slowPercent: number;
  frames: number;
  /** El último cuadro lo dibujó el programa de las eras nuevas. */
  deep: boolean;
}

export const EMPTY_METER_REPORT: MeterReport = { p95: 0, slowPercent: 0, frames: 0, deep: false };

export interface Meter {
  stats: FrameStats;
  /** Qué escena y calidad se mide (lo cambia el medidor en cada elección); 0: apagado. */
  key: number;
  since: number;
  lastReport: number;
}

export function createMeter(): Meter {
  'worklet';
  return { stats: createStats(), key: 0, since: 0, lastReport: 0 };
}

/**
 * Un cuadro dibujado (`intervalMs` desde el anterior) en el instante `now`. Devuelve el acumulado una
 * vez por segundo, pasado el calentamiento, o null.
 */
export function stepMeter(
  m: Meter,
  key: number,
  now: number,
  intervalMs: number,
  deep: boolean,
): MeterReport | null {
  'worklet';
  if (key !== m.key) {
    m.key = key;
    m.stats = createStats();
    m.since = now;
    m.lastReport = now + METER_WARMUP_MS;
    return null;
  }
  if (now - m.since < METER_WARMUP_MS) return null;
  addFrame(m.stats, intervalMs);
  if (now - m.lastReport < METER_REPORT_MS) return null;
  m.lastReport = now;
  return {
    p95: percentile(m.stats, 95),
    slowPercent: slowPercent(m.stats),
    frames: m.stats.frames,
    deep,
  };
}

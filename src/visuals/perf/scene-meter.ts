/**
 * Medidor de escenas (solo en el build `perf`): muestra la era estelar completa o una era nueva con
 * todo activo (todas sus capas, rasgos al máximo, sus mecánicas, un fenómeno en cada cuadrante, un
 * brote y brasas) y mide los intervalos entre cuadros dibujados, en el nivel de calidad elegido. Es
 * la medición del celular que pide la spec del frente 5 antes de seguir con las otras eras.
 * Las funciones de medición son worklets: solo llaman a lo importado con `'worklet'` o definido más arriba.
 */
import { GENERATORS_BY_ERA, PHENOMENON_SLOTS, type EraId, type UpgradeId } from '@/engine';
import type { PreviewScene } from '../identity-preview-store';
import { phenomenonSpot } from '../phenomenon-spot';
import { SCENE_LAYERS } from '../scene-layers';
import { addFrame, createStats, percentile, slowPercent, type FrameStats } from './frame-stats';

/** La era estelar completa (la referencia) y las cuatro nuevas. */
export const METER_ERAS = ['stellar', 'galactic', 'solar', 'planet', 'livingEarth'] as const;
export type MeterEra = (typeof METER_ERAS)[number];

/** Tras cambiar de escena o de calidad no se mide la disolución ni la compilación. */
export const METER_WARMUP_MS = 1500;
/** Cada cuánto se publica el resultado acumulado. */
export const METER_REPORT_MS = 1000;
/** Lo que dura "para siempre" un fenómeno o un brote del medidor (s). */
const FOREVER_SECONDS = 1e6;
/** Lo que se muestra de cada cosa con cantidad: generadores al tope de los rasgos, brasas, mecánicas. */
const FULL_FEATURE = 100;
const METER_TRACES = 12;
const METER_MECHANICS = { merges: 3, orbitOuter: true, pressure: 0.8, copy: 3 };

/** La escena de `era` con todo activo; no toca la partida y nada se puede cazar. */
export function meterScene(era: MeterEra): PreviewScene {
  const layers = (Object.keys(SCENE_LAYERS) as UpgradeId[]).filter(
    (id) => SCENE_LAYERS[id]?.era === era,
  );
  const phenomena = [];
  for (let slot = 0; slot < PHENOMENON_SLOTS; slot++) {
    const id = -2_000_000 - slot;
    const spot = phenomenonSpot(id, slot, era);
    phenomena.push({
      era: era as EraId,
      slot,
      x: spot.x,
      y: spot.y,
      id,
      seconds: FOREVER_SECONDS,
      preview: true,
    });
  }
  return {
    era,
    stage: era === 'stellar' ? 'stellar' : 'planet',
    intensity: 1,
    planetFormed: era === 'planet' || era === 'livingEarth',
    layers,
    phenomena,
    traces: METER_TRACES,
    surge: { endsAt: -1, left: FOREVER_SECONDS, total: FOREVER_SECONDS },
    prologue: false,
    features: GENERATORS_BY_ERA[era].map(() => FULL_FEATURE),
    mechanics: METER_MECHANICS,
  };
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

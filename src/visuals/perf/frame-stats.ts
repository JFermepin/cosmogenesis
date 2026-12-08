/**
 * Estadística de frames para la prueba de rendimiento. Corre en el hilo de UI (worklets), por eso
 * usa un histograma de tamaño fijo en vez de guardar cada intervalo.
 * Ojo: un worklet solo puede llamar a funciones definidas MÁS ARRIBA en el archivo.
 */

/** Frame lento (y límite del p95): 16,7 ms de 60 fps más un margen por el jitter del vsync. */
export const SLOW_FRAME_MS = 16.7 + 1.5;
/** Para aprobar: menos de este porcentaje de frames lentos. */
const MAX_SLOW_PERCENT = 5;
/** Un hueco así no es un frame lento: la app estuvo en segundo plano o con la pantalla apagada. */
const PAUSE_MS = 1000;
const BINS_PER_MS = 10;
const BIN_COUNT = 200 * BINS_PER_MS;

export interface FrameStats {
  bins: number[];
  frames: number;
  slow: number;
  pauses: number;
  totalMs: number;
}

export function createStats(): FrameStats {
  'worklet';
  const bins: number[] = [];
  for (let i = 0; i < BIN_COUNT; i++) bins.push(0);
  return { bins, frames: 0, slow: 0, pauses: 0, totalMs: 0 };
}

export function addFrame(stats: FrameStats, intervalMs: number): void {
  'worklet';
  if (intervalMs > PAUSE_MS) {
    stats.pauses++;
    return;
  }
  stats.bins[Math.min(BIN_COUNT - 1, Math.floor(intervalMs * BINS_PER_MS))]++;
  stats.frames++;
  stats.totalMs += intervalMs;
  if (intervalMs > SLOW_FRAME_MS) stats.slow++;
}

/** Borde superior (ms) del intervalo que contiene el percentil `p`. */
export function percentile(stats: FrameStats, p: number): number {
  'worklet';
  if (stats.frames === 0) return 0;
  const target = Math.ceil((p / 100) * stats.frames);
  let seen = 0;
  for (let i = 0; i < BIN_COUNT; i++) {
    seen += stats.bins[i];
    if (seen >= target) return (i + 1) / BINS_PER_MS;
  }
  return BIN_COUNT / BINS_PER_MS;
}

export function slowPercent(stats: FrameStats): number {
  'worklet';
  return stats.frames === 0 ? 0 : (stats.slow * 100) / stats.frames;
}

/** Criterio de fluidez. Se aplica a los intervalos entre frames dibujados de la escena. */
export function passes(stats: FrameStats): boolean {
  'worklet';
  return (
    stats.frames > 0 &&
    percentile(stats, 95) <= SLOW_FRAME_MS &&
    slowPercent(stats) < MAX_SLOW_PERCENT
  );
}

/**
 * Duración de un vsync de la pantalla, estimada con los últimos intervalos. Usa el percentil 20
 * para que los frames perdidos (el doble o el triple) no la inflen.
 */
export function displayPeriod(samples: number[]): number {
  'worklet';
  if (samples.length === 0) return 1000 / 60;
  const sorted = samples.slice().sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length * 0.2)];
}

/**
 * Limita un dibujo a `capFps` dibujando cada N vsyncs enteros. Se mide desde el último dibujo
 * (no desde un calendario fijo), así una pantalla apenas más rápida que el tope no pierde un frame
 * cada tanto. N se redondea hacia abajo: nunca queda por debajo del tope (a 90 Hz, un tope de 60
 * dibuja los 90 en vez de alternar 11 y 22 ms).
 */
export function isDue(last: number, now: number, capFps: number, displayMs: number): boolean {
  'worklet';
  const ticks = Math.max(1, Math.floor(1000 / capFps / displayMs + 0.15));
  return last === 0 || now - last >= (ticks - 0.5) * displayMs;
}

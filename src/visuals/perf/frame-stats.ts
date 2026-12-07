/**
 * Estadística de frames para la prueba de rendimiento. Corre en el hilo de UI (worklets), por eso
 * usa un histograma de tamaño fijo en vez de guardar cada intervalo.
 * Ojo: un worklet solo puede llamar a funciones definidas MÁS ARRIBA en el archivo.
 */

/** Frame lento: más de 16,7 ms, con margen para el jitter del vsync. */
export const SLOW_FRAME_MS = 16.7 + 1.5;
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

/**
 * Limita un dibujo a un ritmo dado (60 o 30 fps) en pantallas de cualquier frecuencia.
 * Devuelve el próximo vencimiento si toca dibujar en `now`, o `null` si todavía no.
 */
export function nextDue(next: number, now: number, periodMs: number): number | null {
  'worklet';
  if (now < next - 2) return null;
  const following = next + periodMs;
  return following <= now ? now + periodMs : following;
}

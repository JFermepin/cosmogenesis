/**
 * La medición del ajuste de calidad automático, en el hilo de UI (worklets). En cada sesión mide los
 * primeros `AUTO_MEASURE_SECONDS` de escena y, aparte, los primeros con el programa de las eras nuevas
 * (el caro): así un jugador que arranca la sesión en una era vieja también se mide al llegar a una
 * nueva. Cada medición termina una sola vez por sesión y devuelve su p95.
 * Ojo: un worklet solo puede llamar a funciones definidas MÁS ARRIBA en el archivo.
 */
import { addFrame, createStats, percentile, type FrameStats } from './perf/frame-stats';
import { AUTO_MEASURE_SECONDS } from './quality';

export interface AutoWindow {
  stats: FrameStats;
  done: boolean;
}

export interface AutoMeasure {
  /** La escena de la sesión, sea del programa que sea. */
  first: AutoWindow;
  /** La primera escena de la sesión con el programa de las eras nuevas. */
  deep: AutoWindow;
}

export function createAutoMeasure(): AutoMeasure {
  'worklet';
  return {
    first: { stats: createStats(), done: false },
    deep: { stats: createStats(), done: false },
  };
}

/** Suma el intervalo a la ventana; si con él llega a los segundos pedidos, la cierra y da su p95. */
function stepWindow(w: AutoWindow, intervalMs: number): number | null {
  'worklet';
  if (w.done) return null;
  addFrame(w.stats, intervalMs);
  if (w.stats.totalMs < AUTO_MEASURE_SECONDS * 1000) return null;
  w.done = true;
  return percentile(w.stats, 95);
}

/**
 * Un cuadro dibujado de la escena. `counting`: hay escena de verdad (ni prólogo, ni secuencia, ni
 * vista previa); `deep`: la dibuja el programa de las eras nuevas. Devuelve un p95 cuando una
 * medición termina (como mucho dos veces por sesión), o null.
 */
export function stepAutoMeasure(
  m: AutoMeasure,
  intervalMs: number,
  counting: boolean,
  deep: boolean,
): number | null {
  'worklet';
  if (!counting) return null;
  // La ventana de las eras nuevas arranca recién cuando la primera cerró: si no, una sesión que
  // empieza en una era nueva sumaría los mismos cuadros en las dos y bajaría dos niveles de una vez.
  if (!m.first.done) return stepWindow(m.first, intervalMs);
  return deep ? stepWindow(m.deep, intervalMs) : null;
}

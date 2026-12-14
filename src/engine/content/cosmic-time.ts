import type { EraId } from './ids';

const YEAR = 365.25 * 24 * 3600;

/**
 * Segundos desde el Big Bang en que empieza cada era (tiempo cósmico real, no tiempo jugado).
 * Coinciden con el rótulo `era.<id>.time` que ve el jugador (una millonésima de segundo, 3 minutos,
 * 100 millones de años, 9.000 millones de años).
 */
export const ERA_COSMIC_START_SECONDS: Readonly<Record<EraId, number>> = {
  quantum: 1e-6,
  nucleosynthesis: 180,
  stellar: 100e6 * YEAR,
  planet: 9e9 * YEAR,
};

/** Edad del universo hoy: tope del último tramo. */
export const COSMIC_NOW_SECONDS = 13.8e9 * YEAR;

/** Cuántas "compras" hacen falta para recorrer ~63 % del tramo de una era (en escala log). */
export const COSMIC_TIME_K = 12;

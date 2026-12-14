import type { EraId } from './ids';

const YEAR = 365.25 * 24 * 3600;

/** Segundos desde el Big Bang en que empieza cada era (tiempo cósmico real, no tiempo jugado). */
export const ERA_COSMIC_START_SECONDS: Readonly<Record<EraId, number>> = {
  quantum: 1e-32,
  nucleosynthesis: 1,
  stellar: 380_000 * YEAR,
  planet: 9.2e9 * YEAR,
};

/** Edad del universo hoy: tope del último tramo. */
export const COSMIC_NOW_SECONDS = 13.8e9 * YEAR;

/** Cuántas "compras" hacen falta para recorrer ~63 % del tramo de una era (en escala log). */
export const COSMIC_TIME_K = 12;

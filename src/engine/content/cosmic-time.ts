import type { EraId } from './ids';

const YEAR = 365.25 * 24 * 3600;

/**
 * Segundos desde el Big Bang en que empieza cada era (tiempo cósmico real, no tiempo jugado).
 * Coinciden con el rótulo `era.<id>.time` que ve el jugador (una millonésima de segundo, 3 minutos,
 * 100 millones de años, 400 millones, 9.230 millones, 9.260 millones, 9.400 millones).
 */
export const ERA_COSMIC_START_SECONDS: Readonly<Record<EraId, number>> = {
  quantum: 1e-6,
  nucleosynthesis: 180,
  stellar: 100e6 * YEAR,
  galactic: 400e6 * YEAR,
  solar: 9.23e9 * YEAR,
  planet: 9.26e9 * YEAR,
  livingEarth: 9.4e9 * YEAR,
};

/** Época aproximada de la primera vida: tope de la Tierra viva hasta comprar el proyecto final. */
export const FIRST_LIFE_SECONDS = 9.8e9 * YEAR;

/** Edad del universo hoy: lo que marca el reloj con el proyecto final comprado. */
export const COSMIC_NOW_SECONDS = 13.8e9 * YEAR;

/** Cuántas "compras" hacen falta para recorrer ~63 % del tramo de una era (en escala log). */
export const COSMIC_TIME_K = 12;

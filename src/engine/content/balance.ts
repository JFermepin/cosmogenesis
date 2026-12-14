import type { DecimalSource } from '../decimal';

/** Lo que da un toque sin mejoras, por era desbloqueada: el mínimo de cada recurso de toque. */
export const TAP_BASE: DecimalSource = 1;
/**
 * Fracción de la producción por segundo del recurso de cada era que suma un toque (si supera
 * `TAP_BASE`): con 5 toques por segundo, +25 % sobre lo que la era produce sola.
 */
export const TAP_RATE_FRACTION = 0.05;

/**
 * Escala de los generadores: ×N generadores en el camino, cada uno cuesta 1/N y produce 1/N, y el
 * costo crece a la raíz N-ésima. Los conteos (umbrales, mejoras, generadores iniciales) se escalan igual.
 */
export const GENERATOR_SCALE = 3;
/**
 * Ajuste fino del costo tras reescalar, medido con el simulador: con la compra de a una unidad el
 * jugador llegaba ~11 % más tarde a la Nucleosíntesis; con 0,9 queda a ±3 % del ritmo de antes.
 */
export const GENERATOR_COST_TRIM = 0.9;

/** Cantidades de un generador que multiplican su producción por THRESHOLD_FACTOR (Fase 6). */
export const GENERATOR_THRESHOLDS = [30, 75, 150, 300] as const;
export type GeneratorThreshold = (typeof GENERATOR_THRESHOLDS)[number];
export const THRESHOLD_FACTOR: DecimalSource = 2;

/** Toques del prólogo para detonar el Big Bang: el primer universo y los siguientes. */
export const PROLOGUE_TAPS = { first: 15, afterCrunch: 5 } as const;

/** "¡Al rojo vivo!": segundos de producción que paga y espera de tiempo de juego entre premios. */
export const RED_HOT_BURST = { seconds: 30, cooldownSeconds: 60 } as const;

import type { DecimalSource } from '../decimal';
import type { ResourceId } from './ids';

/** Energía que da un toque sin mejoras. */
export const TAP_BASE: DecimalSource = 1;
/** Recurso que produce el toque. */
export const TAP_RESOURCE: ResourceId = 'energy';

/** Cantidades de un generador que multiplican su producción por THRESHOLD_FACTOR (Fase 6). */
export const GENERATOR_THRESHOLDS = [10, 25, 50, 100] as const;
export type GeneratorThreshold = (typeof GENERATOR_THRESHOLDS)[number];
export const THRESHOLD_FACTOR: DecimalSource = 2;

/** Toques del prólogo para detonar el Big Bang: el primer universo y los siguientes. */
export const PROLOGUE_TAPS = { first: 15, afterCrunch: 5 } as const;

/** "¡Al rojo vivo!": segundos de producción que paga y espera de tiempo de juego entre premios. */
export const RED_HOT_BURST = { seconds: 30, cooldownSeconds: 60 } as const;

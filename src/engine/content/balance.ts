import type { DecimalSource } from '../decimal';
import type { EraId } from './ids';

/**
 * Lo que paga un toque sin mejoras, en el recurso de toque de cada era (`TAP_RESOURCE_BY_ERA`).
 * Valor fijo: domina al entrar a la era y pierde peso a medida que crecen sus generadores.
 * Calibrado con `npm run balance:tune` (frente 3): el mayor toque por era con el que, tocando con
 * calor al máximo a 5 toques/s en la primera visita, pesa como mucho 25 % a la mitad de la era y
 * 10 % al salir. Baja con las eras porque la producción de cada una crece más que la anterior.
 */
export const TAP_BASE_BY_ERA: Readonly<Partial<Record<EraId, DecimalSource>>> = {
  quantum: 0.42,
  nucleosynthesis: 1.3,
  stellar: 0.37,
  galactic: 0.14,
  solar: 0.041,
  planet: 0.057,
  livingEarth: 0.058,
};

/**
 * Memoria cósmica: lo que multiplica la producción de las eras anteriores a la más lejana que se
 * abrió en un universo ya cerrado. Rehacer lo conocido lleva minutos, no una hora.
 */
export const COSMIC_MEMORY_FACTOR = 5;

/**
 * Fenómenos al azar: cada uno llega por su cuenta. `intervalSeconds` es la espera media (la
 * mejora de frecuencia la multiplica); la espera real es exponencial, acotada a
 * [`minDelaySeconds`, `maxDelayFactor` × media]. El primero de cada universo llega a los
 * `firstDelaySeconds`. Hay como mucho `maxVisible` a la vez, cada uno visible `visibleSeconds`, y
 * atrapar uno paga `rewardSeconds` de producción de todo el universo.
 */
export const PHENOMENON = {
  intervalSeconds: 120,
  minDelaySeconds: 2,
  maxDelayFactor: 3,
  firstDelaySeconds: 10,
  maxVisible: 3,
  visibleSeconds: 10,
  rewardSeconds: 60,
} as const;

/**
 * El eco de un fenómeno (mejora `phenomenonEcho`): brota `delaySeconds` después de cazar uno,
 * en otro cuadrante, y paga `rewardSeconds` de producción. No genera otro eco.
 */
export const PHENOMENON_ECHO = { delaySeconds: 1.1, rewardSeconds: 30 } as const;

/**
 * Tope de `phenomenaSeen` que se acepta: pasado esto `seen + 1` dejaría de cambiar el número y
 * se repetirían los `n`. Muy por debajo de 2^53 y fuera de toda partida real.
 */
export const PHENOMENA_SEEN_LIMIT = 2 ** 52;

/** Cuadrantes en que se divide la zona del cosmos: cada fenómeno visible ocupa uno distinto. */
export const PHENOMENON_SLOTS = 4;

/** Cantidades de un generador que multiplican su producción por THRESHOLD_FACTOR (Fase 6). */
export const GENERATOR_THRESHOLDS = [10, 25, 50, 100] as const;
export type GeneratorThreshold = (typeof GENERATOR_THRESHOLDS)[number];
export const THRESHOLD_FACTOR: DecimalSource = 2;

/** Toques del prólogo para detonar el Big Bang: el primer universo y los siguientes. */
export const PROLOGUE_TAPS = { first: 15, afterCrunch: 5 } as const;

/** "¡Al rojo vivo!": segundos de producción que paga y espera de tiempo de juego entre premios. */
export const RED_HOT_BURST = { seconds: 30, cooldownSeconds: 60 } as const;

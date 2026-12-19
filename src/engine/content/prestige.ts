import type { DecimalSource } from '../decimal';
import type { GeneratorId, ResourceId } from './ids';

/**
 * Ganancia del Big Crunch: floor(k · producido^p · multiplicadores permanentes). `p` decide
 * cuánto dura un universo con la regla del pico: con p = 0,5 la tasa ✦/s queda casi plana y el
 * primer universo se estira; con 0,3 cae antes y los universos siguientes duran ~1 h.
 */
export const SINGULARITY_GAIN: { readonly k: DecimalSource; readonly p: DecimalSource } = {
  k: 1,
  p: 0.3,
};

/** Recurso cuya producción en el universo actual da Singularidades (stats.starsProduced). */
export const PRESTIGE_RESOURCE: ResourceId = 'star';

/** El Big Crunch se habilita al tener esta cantidad de este generador (la primera galaxia enana). */
export const CRUNCH_UNLOCK: { readonly generator: GeneratorId; readonly count: DecimalSource } = {
  generator: 'dwarfGalaxy',
  count: 1,
};

/** Rango de nivel de cada constante (enteros). */
export const CONSTANT_LEVELS = { min: -3, max: 3 } as const;

/**
 * Eficiencia offline sin constantes: lo que rinde la ausencia respecto de jugar. Con 0,5 y Λ
 * (×1,25 por nivel), Λ+3 ≈ 0,98: el offline nunca rinde más que jugar.
 */
export const OFFLINE_EFFICIENCY_BASE: DecimalSource = 0.5;

/** La eficiencia offline nunca supera esto: ausentarse no rinde más que jugar. */
export const OFFLINE_EFFICIENCY_CAP: DecimalSource = 1;

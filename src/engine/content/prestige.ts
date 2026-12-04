import type { DecimalSource } from '../decimal';
import type { ResourceId } from './ids';

/** Ganancia del Big Crunch: floor(k · producido^p · multiplicadores permanentes). */
export const SINGULARITY_GAIN: { readonly k: DecimalSource; readonly p: DecimalSource } = {
  k: 1,
  p: 0.5,
};

/** Recurso cuya producción en el universo actual da Singularidades (stats.starsProduced). */
export const PRESTIGE_RESOURCE: ResourceId = 'star';

/** Rango de nivel de cada constante (enteros). */
export const CONSTANT_LEVELS = { min: -3, max: 3 } as const;

/** Eficiencia offline sin constantes (la usa la Fase 4). */
export const OFFLINE_EFFICIENCY_BASE: DecimalSource = 1;

import type { DecimalSource } from '../decimal';
import type { ResourceId } from './ids';

/** Energía que da un toque sin mejoras. */
export const TAP_BASE: DecimalSource = 1;
/** Recurso que produce el toque. */
export const TAP_RESOURCE: ResourceId = 'energy';

/** Toques del prólogo para detonar el Big Bang: el primer universo y los siguientes. */
export const PROLOGUE_TAPS = { first: 15, afterCrunch: 5 } as const;

import type { EraId } from '@/engine';

/**
 * Carácter de los pares virtuales (`drawPairs`) de las eras que los muestran. La cuántica es la más
 * ardiente: pares que nacen y se aniquilan en un parpadeo, con mucho recorrido. En la nucleosíntesis
 * (materia que se forma) duran más, se abren poco y nacen más espaciados, como brasas.
 */
export interface PairLook {
  /** Pares por segundo (antes de multiplicar por la niebla o la espuma). */
  readonly rate: number;
  /** Vida mínima y variación, en segundos. */
  readonly life: number;
  readonly lifeSpan: number;
  /** Cuánto se separan las dos partículas del par, en celdas. */
  readonly reach: number;
}

export const PAIR_LOOK: Readonly<Partial<Record<EraId, PairLook>>> = {
  quantum: { rate: 16, life: 0.18, lifeSpan: 0.3, reach: 4.5 },
  nucleosynthesis: { rate: 2.5, life: 1.2, lifeSpan: 0.8, reach: 2 },
};

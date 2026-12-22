import type { EraId } from '@/engine';
import {
  approachSpec,
  coolingSpec,
  crunchSpec,
  darkAgesSpec,
  dawnSpec,
  diskSpec,
  finaleSpec,
  galaxySpec,
  oceanSpec,
  type SequenceSpec,
} from './live-effects';
import type { SequenceKind } from './visual-events';

/** Una animación que Ajustes puede reproducir sin tocar la partida. */
export interface DevPreview {
  kind: SequenceKind;
  /** Era que se anuncia en la vista previa (no depende de la era del jugador). */
  era: EraId;
  /** `null`: la secuencia no es de una compra de era (la detonación tiene sus propios hitos, ver `detonate`). */
  spec: ((era: EraId, reduceMotion: boolean) => SequenceSpec) | null;
}

/** Una línea por secuencia con vista previa: las transiciones de era, el Big Bang, el final y el Big Crunch. */
export const DEV_PREVIEWS: readonly DevPreview[] = [
  { kind: 'detonation', era: 'quantum', spec: null },
  { kind: 'cooling', era: 'nucleosynthesis', spec: coolingSpec },
  { kind: 'darkAges', era: 'stellar', spec: darkAgesSpec },
  { kind: 'galaxy', era: 'galactic', spec: galaxySpec },
  { kind: 'dawn', era: 'solar', spec: dawnSpec },
  { kind: 'disk', era: 'planet', spec: diskSpec },
  { kind: 'approach', era: 'planet', spec: approachSpec },
  { kind: 'ocean', era: 'livingEarth', spec: oceanSpec },
  // También la usa "Ver el final" de Ajustes, fuera de desarrollo.
  { kind: 'finale', era: 'livingEarth', spec: (_era, reduceMotion) => finaleSpec(reduceMotion) },
  // Solo visual: no hay crunch en la partida, el universo vuelve a la vista al terminar.
  { kind: 'crunch', era: 'quantum', spec: (_era, reduceMotion) => crunchSpec(reduceMotion) },
];

/** La spec real de la transición `kind`, o `null` si no tiene (o si no es una transición de era). */
export function previewSpec(kind: SequenceKind, reduceMotion: boolean): SequenceSpec | null {
  const preview = DEV_PREVIEWS.find((p) => p.kind === kind);
  return preview?.spec ? preview.spec(preview.era, reduceMotion) : null;
}

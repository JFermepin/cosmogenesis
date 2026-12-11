import type { EraId } from '@/engine';
import { coolingSpec, darkAgesSpec, diskSpec, type SequenceSpec } from './live-effects';
import type { SequenceKind } from './visual-events';

/** Una animación que Ajustes puede reproducir sin tocar la partida (solo desarrollo). */
export interface DevPreview {
  kind: SequenceKind;
  /** Era que se anuncia en la vista previa (no depende de la era del jugador). */
  era: EraId;
  spec: (era: EraId, reduceMotion: boolean) => SequenceSpec;
}

/** Una línea por transición con secuencia propia. */
export const DEV_PREVIEWS: readonly DevPreview[] = [
  { kind: 'cooling', era: 'nucleosynthesis', spec: coolingSpec },
  { kind: 'darkAges', era: 'stellar', spec: darkAgesSpec },
  { kind: 'disk', era: 'planet', spec: diskSpec },
];

/** La spec real de la transición `kind`, o `null` si no tiene vista previa. */
export function previewSpec(kind: SequenceKind, reduceMotion: boolean): SequenceSpec | null {
  const preview = DEV_PREVIEWS.find((p) => p.kind === kind);
  return preview ? preview.spec(preview.era, reduceMotion) : null;
}

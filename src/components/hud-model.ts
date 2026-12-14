import { ERA_IDS, TAP_RESOURCE_BY_ERA, type EraId, type ResourceId } from '@/engine';

/** La era actual: la más avanzada desbloqueada (siempre hay una: la cuántica). */
export function currentEra(unlockedEras: readonly EraId[]): EraId {
  return ERA_IDS.filter((id) => unlockedEras.includes(id)).at(-1) ?? ERA_IDS[0];
}

/**
 * El recurso héroe: el de toque de la era actual (energía, hidrógeno, gas) apenas es visible. Hasta
 * entonces sigue el de la era anterior; cuando aparece el nuevo, el viejo pasa a la hoja.
 */
export function heroResource(
  unlockedEras: readonly EraId[],
  visible: readonly ResourceId[],
): ResourceId | null {
  for (const era of [...ERA_IDS].reverse()) {
    if (!unlockedEras.includes(era)) continue;
    const tap = TAP_RESOURCE_BY_ERA[era];
    if (tap !== undefined && visible.includes(tap)) return tap;
  }
  return null;
}

/** Los recursos visibles de la era elegida que no son el héroe: van en la tira de la hoja. */
export function stripResources(
  visibleOfEra: readonly ResourceId[],
  hero: ResourceId | null,
): ResourceId[] {
  return visibleOfEra.filter((id) => id !== hero);
}

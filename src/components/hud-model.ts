import { TAP_RESOURCE_BY_ERA, type EraId, type ResourceId } from '@/engine';

/**
 * El recurso héroe de la era: el de toque (energía, hidrógeno, gas) si ya es visible; si no, el
 * primero visible de la era. `visible` son los recursos visibles de la era, en orden de contenido.
 */
export function heroResource(era: EraId, visible: readonly ResourceId[]): ResourceId | null {
  const tap = TAP_RESOURCE_BY_ERA[era];
  if (tap !== undefined && visible.includes(tap)) return tap;
  return visible[0] ?? null;
}

/** Los recursos visibles de la era que no son el héroe: van en la tira de la hoja. */
export function stripResources(era: EraId, visible: readonly ResourceId[]): ResourceId[] {
  const hero = heroResource(era, visible);
  return visible.filter((id) => id !== hero);
}

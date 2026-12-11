import { ARCHETYPES, D, type ArchetypeId, type Decimal } from '@/engine';

/**
 * Valor que va en `archetype.<id>.bonus` (`{{value}}`), derivado del efecto del contenido:
 * - `projectCost`: el porcentaje que se ahorra del costo (factor 0,5 → 50).
 * - `offlineEfficiency`: el porcentaje que suma (factor 1,25 → 25).
 * - el resto: el factor mismo (se muestra como ×factor).
 */
export function archetypeText(
  id: ArchetypeId,
  format: (value: Decimal) => string,
): { value: string } {
  const effect = ARCHETYPES[id].effect;
  const factor = D(effect.factor);
  switch (effect.type) {
    case 'projectCost':
      return { value: format(D(1).sub(factor).mul(100)) };
    case 'offlineEfficiency':
      return { value: format(factor.sub(1).mul(100)) };
    default:
      return { value: format(factor) };
  }
}

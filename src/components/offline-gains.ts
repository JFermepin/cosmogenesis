import {
  ERA_RESOURCES,
  RESOURCE_IDS,
  type Decimal,
  type EraId,
  type OfflineSummary,
  type ResourceId,
} from '@/engine';

/** Las ganancias sin conexión de los recursos de una era, en el orden de `RESOURCE_IDS`. */
export function gainsForEra(
  gains: OfflineSummary['gains'],
  era: EraId,
): Array<[ResourceId, Decimal]> {
  const own = ERA_RESOURCES[era];
  const out: Array<[ResourceId, Decimal]> = [];
  for (const id of RESOURCE_IDS) {
    const value = gains[id];
    if (value !== undefined && own.includes(id)) out.push([id, value]);
  }
  return out;
}

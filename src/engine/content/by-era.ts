import { GENERATORS } from './generators';
import {
  ERA_IDS,
  GENERATOR_IDS,
  PROJECT_IDS,
  RESOURCE_IDS,
  UPGRADE_IDS,
  type EraId,
  type GeneratorId,
  type ProjectId,
  type ResourceId,
  type UpgradeId,
} from './ids';
import { PROJECTS } from './projects';
import { UPGRADES } from './upgrades';

/** Datos derivados del contenido, calculados una sola vez (referencias estables para la UI). */
function byEra<T extends string>(
  ids: readonly T[],
  eraOf: (id: T) => EraId,
): Readonly<Record<EraId, readonly T[]>> {
  return Object.fromEntries(
    ERA_IDS.map((era) => [era, ids.filter((id) => eraOf(id) === era)]),
  ) as unknown as Record<EraId, readonly T[]>;
}

export const GENERATORS_BY_ERA = byEra<GeneratorId>(GENERATOR_IDS, (id) => GENERATORS[id].era);
export const UPGRADES_BY_ERA = byEra<UpgradeId>(UPGRADE_IDS, (id) => UPGRADES[id].era);
export const PROJECTS_BY_ERA = byEra<ProjectId>(PROJECT_IDS, (id) => PROJECTS[id].era);

/** Recursos que gastan o producen los generadores y proyectos de cada era, en orden de contenido. */
export const ERA_RESOURCES: Readonly<Record<EraId, readonly ResourceId[]>> = Object.fromEntries(
  ERA_IDS.map((era) => {
    const used = new Set<ResourceId>([
      ...GENERATORS_BY_ERA[era].flatMap((id) => [
        GENERATORS[id].cost.resource,
        GENERATORS[id].produces.resource,
      ]),
      ...PROJECTS_BY_ERA[era].map((id) => PROJECTS[id].cost.resource),
    ]);
    return [era, RESOURCE_IDS.filter((id) => used.has(id))];
  }),
) as unknown as Record<EraId, readonly ResourceId[]>;

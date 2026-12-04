import { D, type DecimalSource } from './decimal';
import type { GeneratorId, ProjectId, ResourceId, UpgradeId } from './content';
import { updateProgress } from './progress';
import { createInitialState, type GameState } from './state';

export interface StateOverrides {
  resources?: Partial<Record<ResourceId, DecimalSource>>;
  generators?: Partial<Record<GeneratorId, DecimalSource>>;
  upgrades?: UpgradeId[];
  projects?: ProjectId[];
}

/** Estado inicial con overrides, y desbloqueos recalculados. */
export function makeState(overrides: StateOverrides = {}): GameState {
  const base = createInitialState();
  const resources = { ...base.resources };
  for (const [id, value] of Object.entries(overrides.resources ?? {})) {
    if (value !== undefined) resources[id as ResourceId] = D(value);
  }
  const generators = { ...base.generators };
  for (const [id, value] of Object.entries(overrides.generators ?? {})) {
    if (value !== undefined) generators[id as GeneratorId] = D(value);
  }
  return updateProgress({
    ...base,
    resources,
    generators,
    upgrades: [...(overrides.upgrades ?? [])],
    projects: [...(overrides.projects ?? [])],
  });
}

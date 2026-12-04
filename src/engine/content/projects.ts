import type { ProjectId } from './ids';
import type { ProjectDef } from './types';

export const PROJECTS: Readonly<Record<ProjectId, Readonly<ProjectDef>>> = {
  /** Fin del MVP. Con el contenido provisorio se llega en ~2,2 h; el objetivo final se ajusta en Fase 3. */
  rockyPlanet: {
    id: 'rockyPlanet',
    era: 'planet',
    cost: { resource: 'heavyElement', amount: 1e5 },
    unlock: { type: 'always' },
  },
};

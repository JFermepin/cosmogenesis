import type { ProjectId } from './ids';
import type { ProjectDef } from './types';

export const PROJECTS: Readonly<Record<ProjectId, Readonly<ProjectDef>>> = {
  /** La Tierra: cierra la mitad del juego. Se ve al juntar la primera roca. */
  rockyPlanet: {
    id: 'rockyPlanet',
    era: 'planet',
    cost: { resource: 'rock', amount: 30000 },
    unlock: { type: 'resourceAtLeast', resource: 'rock', amount: 1 },
  },
  /** Final del juego: se completa cerca de las 6 h con el perfil base del simulador. */
  firstCell: {
    id: 'firstCell',
    era: 'livingEarth',
    cost: { resource: 'protocell', amount: 600000 },
    unlock: { type: 'resourceAtLeast', resource: 'protocell', amount: 1 },
  },
};

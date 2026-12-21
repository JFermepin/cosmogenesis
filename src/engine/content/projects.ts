import type { ProjectId } from './ids';
import type { ProjectDef } from './types';

export const PROJECTS: Readonly<Record<ProjectId, Readonly<ProjectDef>>> = {
  /** La Tierra: cierra la mitad del juego. Se ve al juntar la primera roca. */
  rockyPlanet: {
    id: 'rockyPlanet',
    era: 'planet',
    cost: { resource: 'rock', amount: 450000 },
    unlock: { type: 'resourceAtLeast', resource: 'rock', amount: 1 },
  },
  /** Final del juego: se completa cerca de las 6,1 h con el perfil base del simulador. */
  firstCell: {
    id: 'firstCell',
    era: 'livingEarth',
    cost: { resource: 'protocell', amount: 1200000 },
    unlock: { type: 'resourceAtLeast', resource: 'protocell', amount: 1 },
  },
};

/** El proyecto que termina el juego (y la simulación). */
export const FINAL_PROJECT: ProjectId = 'firstCell';

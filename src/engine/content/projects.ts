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
  /**
   * Final del juego: se completa cerca de las 6,3 h con el perfil base del simulador (frente 8: el
   * costo reparte la última era en ~120 min).
   */
  firstCell: {
    id: 'firstCell',
    era: 'livingEarth',
    cost: { resource: 'protocell', amount: 2600000 },
    unlock: { type: 'resourceAtLeast', resource: 'protocell', amount: 1 },
  },
};

/** El proyecto que termina el juego (y la simulación). */
export const FINAL_PROJECT: ProjectId = 'firstCell';

import type { ProjectId } from './ids';
import type { ProjectDef } from './types';

export const PROJECTS: Readonly<Record<ProjectId, Readonly<ProjectDef>>> = {
  /**
   * Fin del MVP: se desbloquea con el disco protoplanetario (mejora permanente), así que hace
   * falta al menos un Big Crunch. Costo, según el simulador de balance (regla del pico): un
   * universo con todas las permanentes junta ~1e5 elementos pesados antes de crunchear en el
   * perfil base y ~5,5e4 con G−3 (el peor perfil); 3e4 deja margen para todos con la política
   * y la regla del pico del simulador (un jugador real puede crunchear antes o después).
   */
  rockyPlanet: {
    id: 'rockyPlanet',
    era: 'planet',
    cost: { resource: 'heavyElement', amount: 3e4 },
    unlock: { type: 'permanentOwned', upgrade: 'protoplanetaryDisk' },
  },
};

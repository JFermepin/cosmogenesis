import type { ProjectId } from './ids';
import type { ProjectDef } from './types';

export const PROJECTS: Readonly<Record<ProjectId, Readonly<ProjectDef>>> = {
  /**
   * Fin del MVP. El costo queda entre lo que junta un universo sin Cunas estelares antes de
   * crunchear (~1e5 en el primero) y lo que junta uno con todas las permanentes (~1,8e5 con
   * G−3, ~3,2e5 en el perfil base): así el planeta llega después de comprar las Cunas.
   */
  rockyPlanet: {
    id: 'rockyPlanet',
    era: 'planet',
    cost: { resource: 'heavyElement', amount: 1.4e5 },
    unlock: { type: 'permanentOwned', upgrade: 'protoplanetaryDisk' },
  },
};

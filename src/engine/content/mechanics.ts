import { UPGRADE_IDS } from './ids';
import { UPGRADES } from './upgrades';

/** Segundos con los que se llena el reloj de la mecánica `type` (0 si ninguna mejora la da). */
function fullSeconds(type: 'pressure' | 'selfCopy'): number {
  return UPGRADE_IDS.reduce((max, id) => {
    const { effect } = UPGRADES[id];
    return effect.type === type ? Math.max(max, effect.fullSeconds) : max;
  }, 0);
}

/** Hasta dónde llegan los relojes de las mecánicas (para validar y reparar partidas guardadas). */
export const MECHANIC_CLOCK_LIMITS = {
  pressureSeconds: fullSeconds('pressure'),
  copySeconds: fullSeconds('selfCopy'),
} as const;

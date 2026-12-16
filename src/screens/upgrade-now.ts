import type { TFunction } from 'i18next';
import {
  D,
  UPGRADES,
  UPGRADE_IDS,
  surgeSecondsLeft,
  synergyMultiplier,
  traceCount,
  traceMultiplier,
  type Decimal,
  type GameState,
  type UpgradeId,
} from '@/engine';

type Format = (value: Decimal) => string;

/** El brote en curso: la mejora que lo da, su factor y los segundos enteros que le quedan. */
export interface ActiveSurge {
  id: UpgradeId;
  factor: number;
  seconds: number;
}

/** El brote que corre ahora (el de la primera mejora que lo tenga activo), o null. */
export function activeSurge(state: GameState): ActiveSurge | null {
  for (const id of UPGRADE_IDS) {
    const { effect } = UPGRADES[id];
    if (effect.type !== 'phenomenonSurge' || !state.upgrades.includes(id)) continue;
    const left = surgeSecondsLeft(state, effect.era);
    if (left > 0) return { id, factor: effect.factor, seconds: Math.ceil(left) };
  }
  return null;
}

/**
 * Lo que una mejora comprada da en este momento, para su tarjeta: el multiplicador de una sinergia,
 * las trazas juntadas o el brote que corre. '' si su efecto no cambia con la partida (ya lo dice la
 * descripción) o si no hay brote.
 */
export function upgradeNow(state: GameState, id: UpgradeId, t: TFunction, format: Format): string {
  const { effect } = UPGRADES[id];
  switch (effect.type) {
    case 'generatorSynergy':
      return t('upgrades.now.synergy', { value: format(synergyMultiplier(state, effect)) });
    case 'phenomenonTrace':
      return t('upgrades.now.trace', {
        caught: format(D(traceCount(state, effect))),
        limit: format(D(effect.maxCatches)),
        value: format(traceMultiplier(state, effect).sub(1).mul(100)),
      });
    case 'phenomenonSurge': {
      const left = surgeSecondsLeft(state, effect.era);
      if (left <= 0) return '';
      return t('upgrades.now.surge', {
        value: format(D(effect.factor)),
        seconds: format(D(Math.ceil(left))),
      });
    }
    default:
      return '';
  }
}

import {
  D,
  GENERATORS,
  PHENOMENON_ECHO,
  type Decimal,
  type PermanentEffect,
  type UpgradeEffect,
} from '@/engine';

/**
 * Los números de una descripción, ya formateados: cada texto usa los que nombra. Es `type` y no
 * `interface` porque i18next pide firma de índice.
 */
export type EffectText = {
  value: string;
  /** `generatorCostGrowth`: el crecimiento sin la mejora. `orbit`: el factor del otro lado. */
  base?: string;
  /** `phenomenonTrace`: el porcentaje máximo. */
  limit?: string;
  /** `phenomenonSurge`: cuánto dura. `selfCopy`: cuánto adelanta un fenómeno. */
  seconds?: string;
};

/**
 * Valor de `{{value}}` en la descripción de una mejora o mejora permanente, derivado del contenido
 * (así recalibrar un factor no deja textos viejos):
 * - `startingGenerators`: la cantidad con la que arranca cada universo.
 * - `singularityMultiplier`: el porcentaje que suma (factor 1,5 → 50).
 * - `unlocksProject`, `unlocksEra`, `phenomena`, `autobuy`, `redHotBurst`: nada (su descripción no tiene número).
 * - `generatorSynergy` y `phenomenonTrace`: el porcentaje por unidad o por fenómeno.
 * - `generatorCostGrowth`: el crecimiento nuevo. `phenomenonEcho`: los segundos que paga el eco.
 * - `merge`: el porcentaje que suma cada fusión. `orbit`: lo que gana el lado elegido y, en `base`, a lo
 *   que baja el otro. `pressure`: los segundos que paga llena. `selfCopy`: el techo y, en `seconds`, lo
 *   que adelanta cada fenómeno.
 * - el resto: el factor mismo (se muestra como ×factor).
 */
export function effectText(
  effect: UpgradeEffect | PermanentEffect,
  format: (value: Decimal) => string,
): EffectText {
  switch (effect.type) {
    case 'unlocksProject':
    case 'unlocksEra':
    case 'phenomena':
    case 'autobuy':
    case 'redHotBurst':
      return { value: '' };
    case 'startingGenerators':
      return { value: format(D(effect.count)) };
    case 'singularityMultiplier':
      return { value: format(D(effect.factor).sub(1).mul(100)) };
    case 'generatorSynergy':
      return { value: format(D(effect.perUnit).mul(100)) };
    case 'generatorCostGrowth':
      return {
        value: format(D(effect.growth)),
        base: format(D(GENERATORS[effect.generator].cost.growth)),
      };
    case 'phenomenonEcho':
      return { value: format(D(PHENOMENON_ECHO.rewardSeconds)) };
    case 'phenomenonTrace':
      return {
        value: format(D(effect.perCatch).mul(100)),
        limit: format(D(effect.perCatch).mul(effect.maxCatches).mul(100)),
      };
    case 'phenomenonSurge':
      return { value: format(D(effect.factor)), seconds: format(D(effect.seconds)) };
    case 'merge':
      return { value: format(D(effect.bonus).mul(100)) };
    case 'orbit':
      return { value: format(D(effect.boost)), base: format(D(effect.penalty)) };
    case 'pressure':
      return { value: format(D(effect.rewardSeconds)) };
    case 'selfCopy':
      return { value: format(D(effect.max)), seconds: format(D(effect.catchSeconds)) };
    default:
      return { value: format(D(effect.factor)) };
  }
}

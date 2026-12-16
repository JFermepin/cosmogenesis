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
  /** `generatorCostGrowth`: el crecimiento sin la mejora. */
  base?: string;
  /** `phenomenonTrace`: el porcentaje máximo. */
  limit?: string;
  /** `phenomenonSurge`: cuánto dura. */
  seconds?: string;
};

/**
 * Valor de `{{value}}` en la descripción de una mejora o mejora permanente, derivado del contenido
 * (así recalibrar un factor no deja textos viejos):
 * - `startingGenerators`: la cantidad con la que arranca cada universo.
 * - `singularityMultiplier`: el porcentaje que suma (factor 1,5 → 50).
 * - `unlocksProject`, `phenomena`, `autobuy`, `redHotBurst`: nada (su descripción no tiene número).
 * - `generatorSynergy` y `phenomenonTrace`: el porcentaje por unidad o por fenómeno.
 * - `generatorCostGrowth`: el crecimiento nuevo. `phenomenonEcho`: los segundos que paga el eco.
 * - el resto: el factor mismo (se muestra como ×factor).
 */
export function effectText(
  effect: UpgradeEffect | PermanentEffect,
  format: (value: Decimal) => string,
): EffectText {
  switch (effect.type) {
    case 'unlocksProject':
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
    default:
      return { value: format(D(effect.factor)) };
  }
}

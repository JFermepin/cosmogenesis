import { D, type Decimal, type PermanentEffect, type UpgradeEffect } from '@/engine';

/**
 * Valor de `{{value}}` en la descripción de una mejora o mejora permanente, derivado del contenido
 * (así recalibrar un factor no deja textos viejos):
 * - `startingGenerators`: la cantidad con la que arranca cada universo.
 * - `singularityMultiplier`: el porcentaje que suma (factor 1,5 → 50).
 * - `unlocksProject`, `phenomena`, `autobuy`, `redHotBurst`: nada (su descripción no tiene número).
 * - el resto: el factor mismo (se muestra como ×factor).
 */
export function effectText(
  effect: UpgradeEffect | PermanentEffect,
  format: (value: Decimal) => string,
): { value: string } {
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
    default:
      return { value: format(D(effect.factor)) };
  }
}

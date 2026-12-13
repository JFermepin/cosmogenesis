import type { CosmosLayout, Rect } from './types';

export const DEFAULT_ZONE_HEIGHT = 196;

/** `frame` y `zone` en coordenadas de ventana (measureInWindow). */
export function toCosmosLayout(frame: Rect, zone: Rect | null, density: number): CosmosLayout {
  return {
    width: frame.width,
    height: frame.height,
    density,
    zoneX: zone ? zone.x - frame.x : 0,
    zoneY: zone ? zone.y - frame.y : 0,
    zoneWidth: zone ? zone.width : frame.width,
    zoneHeight: zone ? zone.height : Math.min(DEFAULT_ZONE_HEIGHT, frame.height),
  };
}

/** Qué tan rápido (1/s) la zona del cosmos alcanza su nueva medida cuando cambia (aparece el HUD, rota la pantalla). */
export const ZONE_EASE_RATE = 7;

/**
 * Acerca `current` a `target` sin saltos: el núcleo y los actores se deslizan a su lugar cuando la
 * zona se mide tarde (primer Big Bang: el HUD entra recién tras detonar). Llega exacto y no pasa de largo.
 */
export function easeZoneValue(current: number, target: number, dt: number): number {
  'worklet';
  const diff = target - current;
  if (Math.abs(diff) < 0.01) return target;
  return current + diff * (1 - Math.exp(-ZONE_EASE_RATE * Math.max(0, dt)));
}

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

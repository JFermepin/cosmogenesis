import { PixelRatio } from 'react-native';
import { toCosmosLayout } from './cosmos/layout';
import type { CosmosLayout, Rect } from './cosmos/types';
import { cosmosLayout } from './visual-bus';
import type { Point } from './visual-events';

/** Medidas en coordenadas de ventana; el canvas y la capa de efectos comparten origen (`frame`). */
let frame: Rect | null = null;
let zone: Rect | null = null;
let current: CosmosLayout | null = null;

function publish(): void {
  if (frame === null) return;
  current = toCosmosLayout(frame, zone, PixelRatio.get());
  cosmosLayout.set(current);
}

export function setCanvasFrame(rect: Rect): void {
  frame = rect;
  publish();
}

const zoneListeners = new Set<() => void>();

function sameRect(a: Rect | null, b: Rect): boolean {
  return a !== null && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

export function setCosmosZone(rect: Rect): void {
  // Misma medida: se conserva el objeto (para que quien lo lee no se re-renderice de balde).
  const changed = !sameRect(zone, rect);
  if (changed) zone = rect;
  publish();
  if (changed) zoneListeners.forEach((listener) => listener());
}

export function cosmosZoneWindow(): Rect | null {
  return zone;
}

/** Avisa cuando cambia la zona del cosmos (el botón accesible del fenómeno la sigue). */
export function subscribeCosmosZone(listener: () => void): () => void {
  zoneListeners.add(listener);
  return () => {
    zoneListeners.delete(listener);
  };
}

export function windowToCanvas(x: number, y: number): Point {
  return { x: x - (frame?.x ?? 0), y: y - (frame?.y ?? 0) };
}

/** `p` en 0..1 de la zona del cosmos (como la posición de un actor). */
export function zoneToCanvas(p: Point): Point {
  if (current === null) return { x: 0, y: 0 };
  return {
    x: current.zoneX + p.x * current.zoneWidth,
    y: current.zoneY + p.y * current.zoneHeight,
  };
}

export function cosmosCore(): Point {
  return zoneToCanvas({ x: 0.5, y: 0.5 });
}

export function cosmosZoneTop(): number {
  return current?.zoneY ?? 0;
}

const anchors = new Map<string, { rect: Rect; owner: unknown }>();

/**
 * Rectángulo de ventana de un contador de recurso (`resource:<id>`). Las barras de Universo y de
 * Mejoras comparten la clave: cada una registra con su `owner` (token estable por instancia).
 */
export function setAnchor(key: string, rect: Rect, owner: unknown): void {
  anchors.set(key, { rect, owner });
}

/** Borra el ancla solo si sigue siendo de `owner` (el blur de una barra no pisa a la otra). */
export function clearAnchor(key: string, owner: unknown): void {
  if (anchors.get(key)?.owner === owner) anchors.delete(key);
}

export function anchorCenter(key: string): Point | null {
  const rect = anchors.get(key)?.rect;
  return rect ? windowToCanvas(rect.x + rect.width / 2, rect.y + rect.height / 2) : null;
}

/** Rectángulo de ventana de un ancla, tal cual lo registró `setAnchor` (null si no existe). */
export function anchorRect(key: string): Rect | null {
  return anchors.get(key)?.rect ?? null;
}

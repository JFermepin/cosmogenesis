import { PHENOMENON, type GameState, type ResourceId } from '@/engine';
import { useGameStore } from '@/store/game-store';
import { useUiStore } from '@/store/ui-store';
import { gainedResources } from './burst';
import type { ScenePhenomenon } from './cosmos/types';
import { isOnPhenomenon } from './phenomenon-spot';
import { sceneActivePhenomenon, scenePhenomenon } from './scene-input';
import type { Point, SequenceKind, VisualEvent } from './visual-events';

export interface CatchDeps {
  emit: (event: VisualEvent) => void;
  /** 0..1 de la zona del cosmos → dp del canvas. */
  zoneToCanvas: (p: Point) => Point;
  /** "+N s" flotante en `at` (N = `PHENOMENON.rewardSeconds`). */
  float: (at: Point, seconds: number) => void;
  /** Partículas de `from` al contador de `resource`, que salta al llegar. */
  trail: (from: Point, resource: ResourceId) => void;
  sound: () => void;
}

/**
 * El fenómeno que se puede cazar ahora: el que dibuja la escena (`scenePhenomenon`) y, mientras
 * corre una cinemática a pantalla completa, ninguno. Dibujo, toque y botón accesible comparten
 * esta regla: lo que se ve es lo que se caza y nada más.
 */
export function catchablePhenomenon(
  game: GameState,
  sequence: SequenceKind | null = useUiStore.getState().sequence,
): ScenePhenomenon | null {
  return sequence === null ? scenePhenomenon(game) : null;
}

/** Centro del fenómeno cazable en dp del canvas, o null si no hay. */
export function phenomenonCenter(game: GameState, zoneToCanvas: (p: Point) => Point): Point | null {
  const p = catchablePhenomenon(game);
  return p === null ? null : zoneToCanvas({ x: p.x, y: p.y });
}

/**
 * Caza el fenómeno visible si `at` (dp del canvas) cae cerca; `at` null (lector de pantalla) lo
 * caza sin mirar dónde. Devuelve si lo cazó: entonces el toque no cuenta como toque normal.
 */
export function createPhenomenonCatch(deps: CatchDeps) {
  return (at: Point | null): boolean => {
    const store = useGameStore.getState();
    const before = store.game;
    const p = catchablePhenomenon(before);
    if (p === null) return false;
    const center = deps.zoneToCanvas({ x: p.x, y: p.y });
    if (at !== null && !isOnPhenomenon(at, center)) return false;
    // El mismo que dibuja la escena (`catchablePhenomenon`), por su número de orden.
    const active = sceneActivePhenomenon(before);
    if (active === null) return false;
    store.catchPhenomenon(active.n);
    const after = useGameStore.getState().game;
    if (after === before) return false;
    deps.emit({ type: 'phenomenonCaught', era: p.era, x: center.x, y: center.y, slot: p.slot });
    deps.sound();
    deps.float(center, PHENOMENON.rewardSeconds);
    for (const resource of gainedResources(before, after)) deps.trail(center, resource);
    return true;
  };
}

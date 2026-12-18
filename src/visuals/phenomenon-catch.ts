import { phenomenonReward, type GameState, type ResourceId } from '@/engine';
import { useGameStore } from '@/store/game-store';
import { useUiStore } from '@/store/ui-store';
import { gainedResources } from './burst';
import type { ScenePhenomenon } from './cosmos/types';
import { cosmosStage } from './cosmos-stage';
import { useIdentityPreview } from './identity-preview-store';
import { PHENOMENON_HIT_DP, phenomenonSeed, phenomenonSpot } from './phenomenon-spot';
import { scenePhenomena } from './scene-input';
import type { Point, SequenceKind, VisualEvent } from './visual-events';

export interface CatchDeps {
  emit: (event: VisualEvent) => void;
  /** 0..1 de la zona del cosmos → dp del canvas. */
  zoneToCanvas: (p: Point) => Point;
  /** "+N s" flotante en `at` (N = `phenomenonReward` del cazado). */
  float: (at: Point, seconds: number) => void;
  /** Partículas de `from` al contador de `resource`, que salta al llegar. */
  trail: (from: Point, resource: ResourceId) => void;
  sound: () => void;
}

/**
 * Los fenómenos que se pueden cazar ahora: los que dibuja la escena (`scenePhenomena`) y, mientras
 * corre una cinemática a pantalla completa o la vista previa de una mejora, ninguno. Dibujo, toque y botones accesibles comparten
 * esta lista: lo que se ve es lo que se caza y nada más.
 */
export function catchablePhenomena(
  game: GameState,
  sequence: SequenceKind | null = useUiStore.getState().sequence,
  previewing: boolean = useIdentityPreview.getState().scene !== null,
): readonly ScenePhenomenon[] {
  return sequence === null && !previewing ? scenePhenomena(game) : [];
}

/** Dónde va a brotar el eco que programó esta caza (0..1 de la zona), o null si no dejó ninguno. */
function echoSpot(before: GameState, after: GameState): Point | null {
  if (after.stats.echoes.length <= before.stats.echoes.length) return null;
  const { slot } = after.stats.echoes[after.stats.echoes.length - 1];
  // Al brotar toma el siguiente número de orden: con él se sabe el lugar exacto. El motor suma uno por
  // cada eco pendiente, en orden, y este es el último: antes de él brotan los demás. Si en ese segundo
  // aparece otro fenómeno, cambia el punto pero no el cuadrante.
  const place = after.stats.echoes.length - 1;
  const seed = phenomenonSeed(after.prestige.crunches, after.stats.phenomenaSeen + place + 1);
  return phenomenonSpot(seed, slot, cosmosStage(after).era);
}

/**
 * Cazadores de fenómenos. `atPoint` caza el más cercano al punto `at` (dp del canvas) entre los
 * que lo tienen a menos de `PHENOMENON_HIT_DP`: manda la distancia, no el orden de los botones.
 * `byId` caza uno concreto sin coordenadas (lector de pantalla). Ambos devuelven si cazaron; solo
 * se caza uno por llamada y los demás no se tocan.
 */
export function createPhenomenonCatch(deps: CatchDeps) {
  const catchOne = (p: ScenePhenomenon): boolean => {
    if (p.n === undefined) return false;
    const store = useGameStore.getState();
    const before = store.game;
    store.catchPhenomenon(p.n);
    const after = useGameStore.getState().game;
    if (after === before) return false;
    const center = deps.zoneToCanvas({ x: p.x, y: p.y });
    const echo = echoSpot(before, after);
    deps.emit({
      type: 'phenomenonCaught',
      era: p.era,
      x: center.x,
      y: center.y,
      slot: p.slot,
      ...(echo !== null && { echo: deps.zoneToCanvas(echo) }),
    });
    deps.sound();
    const caught = before.stats.phenomena.find((q) => q.n === p.n);
    deps.float(center, phenomenonReward({ echo: caught?.echo === true }));
    for (const resource of gainedResources(before, after)) deps.trail(center, resource);
    return true;
  };
  const atPoint = (at: Point): boolean => {
    let best: ScenePhenomenon | null = null;
    let bestDistance = Infinity;
    for (const p of catchablePhenomena(useGameStore.getState().game)) {
      const c = deps.zoneToCanvas({ x: p.x, y: p.y });
      const d = (at.x - c.x) ** 2 + (at.y - c.y) ** 2;
      if (d <= PHENOMENON_HIT_DP * PHENOMENON_HIT_DP && d < bestDistance) {
        best = p;
        bestDistance = d;
      }
    }
    return best !== null && catchOne(best);
  };
  const byId = (id: number): boolean => {
    const p = catchablePhenomena(useGameStore.getState().game).find((q) => q.id === id);
    return p !== undefined && catchOne(p);
  };
  return { atPoint, byId };
}

import { RESOURCE_IDS, type GameState, type ResourceId } from '@/engine';

/**
 * La ráfaga solo se paga al llegar al rojo vivo y fuera del enfriamiento. Si no, sale la
 * celebración de siempre y no se pide al engine.
 */
export function shouldPayBurst(input: { redHot: boolean; canBurst: boolean }): boolean {
  return input.redHot && input.canBurst;
}

/** Recursos que subieron entre dos estados, en el orden de RESOURCE_IDS. */
export function gainedResources(before: GameState, after: GameState): ResourceId[] {
  return RESOURCE_IDS.filter((id) => after.resources[id].gt(before.resources[id]));
}

import { GENERATORS_BY_ERA, type EraId, type GameState } from '@/engine';
import { actorsFor, specialsFor, type Actor } from './actors';
import { cosmosStage } from './cosmos-stage';
import type { SceneInput, ScenePhenomenon } from './cosmos/types';
import { sceneLayers } from './scene-layers';

export interface SceneFlags {
  dimmed: boolean;
  reduceMotion: boolean;
  /** El ajuste "Sacudidas". */
  shake: boolean;
}

export function sceneInputFrom(state: GameState, flags: SceneFlags): SceneInput {
  const stage = cosmosStage(state);
  return {
    ...stage,
    layers: sceneLayers(state, stage.era),
    prologue: !state.bigBangDone,
    dimmed: flags.dimmed,
    reduceMotion: flags.reduceMotion,
    shake: flags.shake && !flags.reduceMotion,
  };
}

function sameLayers(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, i) => id === b[i]);
}

export function sameSceneInput(a: SceneInput, b: SceneInput): boolean {
  return (
    a.era === b.era &&
    a.stage === b.stage &&
    a.intensity === b.intensity &&
    a.planetFormed === b.planetFormed &&
    sameLayers(a.layers, b.layers) &&
    a.prologue === b.prologue &&
    a.dimmed === b.dimmed &&
    a.reduceMotion === b.reduceMotion &&
    a.shake === b.shake &&
    (a.phenomenon?.id ?? null) === (b.phenomenon?.id ?? null)
  );
}

/** La vista previa de Ajustes pone su fenómeno sobre la escena sin tocar la partida. */
export function withPreviewPhenomenon(
  input: SceneInput,
  phenomenon: ScenePhenomenon | null,
): SceneInput {
  // Nunca tapa un fenómeno real: uno que se pueda cazar tiene que verse.
  return phenomenon === null || input.phenomenon ? input : { ...input, phenomenon };
}

/** Cambia solo si cambian las unidades de la era: sirve para no recalcular actores en cada tick. */
export function actorsKey(state: GameState, era: EraId): string {
  return `${era}|${GENERATORS_BY_ERA[era].map((id) => state.generators[id].toString()).join('|')}`;
}

export function sceneActorsFor(state: GameState, era: EraId): Actor[] {
  return actorsFor(era, state.generators, specialsFor(era, state.generators));
}

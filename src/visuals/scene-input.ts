import { GENERATORS_BY_ERA, type EraId, type GameState } from '@/engine';
import { actorsFor, specialsFor, type Actor } from './actors';
import { cosmosStage } from './cosmos-stage';
import type { SceneInput } from './cosmos/types';

export interface SceneFlags {
  dimmed: boolean;
  reduceMotion: boolean;
  /** El ajuste "Sacudidas". */
  shake: boolean;
}

export function sceneInputFrom(state: GameState, flags: SceneFlags): SceneInput {
  return {
    ...cosmosStage(state),
    prologue: !state.bigBangDone,
    dimmed: flags.dimmed,
    reduceMotion: flags.reduceMotion,
    shake: flags.shake && !flags.reduceMotion,
  };
}

export function sameSceneInput(a: SceneInput, b: SceneInput): boolean {
  return (
    a.era === b.era &&
    a.stage === b.stage &&
    a.intensity === b.intensity &&
    a.planetFormed === b.planetFormed &&
    a.prologue === b.prologue &&
    a.dimmed === b.dimmed &&
    a.reduceMotion === b.reduceMotion &&
    a.shake === b.shake
  );
}

/** Cambia solo si cambian las unidades de la era: sirve para no recalcular actores en cada tick. */
export function actorsKey(state: GameState, era: EraId): string {
  return `${era}|${GENERATORS_BY_ERA[era].map((id) => state.generators[id].toString()).join('|')}`;
}

export function sceneActorsFor(state: GameState, era: EraId): Actor[] {
  return actorsFor(era, state.generators, specialsFor(era, state.generators));
}

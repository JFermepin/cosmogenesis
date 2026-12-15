import { GENERATORS_BY_ERA, PHENOMENON, type EraId, type GameState } from '@/engine';
import { actorsFor, specialsFor, type Actor } from './actors';
import { cosmosStage } from './cosmos-stage';
import type { SceneInput, ScenePhenomenon } from './cosmos/types';
import {
  isPhenomenonEra,
  phenomenonOnScene,
  phenomenonSeed,
  phenomenonSpot,
} from './phenomenon-spot';
import { sceneLayers } from './scene-layers';

export interface SceneFlags {
  dimmed: boolean;
  reduceMotion: boolean;
  /** El ajuste "Sacudidas". */
  shake: boolean;
}

/**
 * El fenómeno visible como lo dibuja la escena: su era, su lugar en la zona, su id y cuánto lleva
 * visible. Es LA regla de "lo que se ve es lo que se caza": el dibujo, el toque y el botón
 * accesible salen de acá. El renderer solo dibuja el fenómeno que corresponde a la escena (el de
 * la era de frente: la planeta conserva los de la estelar) y nunca en el prólogo; uno de otra era
 * (p. ej. el cuántico con la escena ya en nucleosíntesis) es invisible y tampoco se puede cazar.
 */
export function scenePhenomenon(
  state: GameState,
  sceneEra: EraId = cosmosStage(state).era,
): ScenePhenomenon | null {
  const p = state.stats.phenomenon;
  if (
    p === null ||
    !state.bigBangDone ||
    !isPhenomenonEra(p.era) ||
    !phenomenonOnScene(p.era, sceneEra)
  ) {
    return null;
  }
  const id = phenomenonSeed(state.prestige.crunches, p.appearedAt);
  const spot = phenomenonSpot(id);
  // Siempre finito y dentro de su vida: un reloj raro no rompe la escena.
  const raw = state.stats.playTimeSeconds - p.appearedAt;
  const elapsed = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), PHENOMENON.visibleSeconds) : 0;
  return { era: p.era, x: spot.x, y: spot.y, id, seconds: PHENOMENON.visibleSeconds, elapsed };
}

export function sceneInputFrom(state: GameState, flags: SceneFlags): SceneInput {
  const stage = cosmosStage(state);
  return {
    ...stage,
    layers: sceneLayers(state, stage.era),
    phenomenon: scenePhenomenon(state, stage.era),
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

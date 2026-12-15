import {
  GENERATORS_BY_ERA,
  PHENOMENON,
  type ActivePhenomenon,
  type EraId,
  type GameState,
} from '@/engine';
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
 * El fenómeno que cuenta ahora: el primero de la lista (por orden de aparición) que se dibuja en
 * la escena de `sceneEra`. Dibujo, toque y botón accesible parten de este mismo. Mientras la
 * escena y la caza no soporten varios a la vez, es el único que se ve y se caza.
 */
export function sceneActivePhenomenon(
  state: GameState,
  sceneEra: EraId = cosmosStage(state).era,
): ActivePhenomenon | null {
  if (!state.bigBangDone) return null;
  return (
    state.stats.phenomena.find(
      (p) => isPhenomenonEra(p.era) && phenomenonOnScene(p.era, sceneEra),
    ) ?? null
  );
}

/**
 * El fenómeno visible como lo dibuja la escena: su era, su lugar en la zona, su id y cuánto lleva
 * visible. Es LA regla de "lo que se ve es lo que se caza": el dibujo, el toque y el botón
 * accesible salen de acá. El renderer solo dibuja el fenómeno que corresponde a la escena (el de
 * una era igual o anterior a la de la escena: al abrir una era siguen los de la anterior) y nunca
 * en el prólogo; uno de una era posterior a la escena es invisible y tampoco se puede cazar.
 */
export function scenePhenomenon(
  state: GameState,
  sceneEra: EraId = cosmosStage(state).era,
): ScenePhenomenon | null {
  const p = sceneActivePhenomenon(state, sceneEra);
  if (p === null || !isPhenomenonEra(p.era)) return null;
  const id = phenomenonSeed(state.prestige.crunches, p.n);
  const spot = phenomenonSpot(id, p.slot);
  // Siempre finito y dentro de su vida: un reloj raro no rompe la escena.
  const raw = state.stats.playTimeSeconds - p.appearedAt;
  const elapsed = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), PHENOMENON.visibleSeconds) : 0;
  return {
    era: p.era,
    slot: p.slot,
    x: spot.x,
    y: spot.y,
    id,
    seconds: PHENOMENON.visibleSeconds,
    elapsed,
  };
}

/**
 * Los fenómenos que dibuja la escena. Hasta que el toque y el botón cacen varios (E3) es uno solo,
 * el mismo que se puede cazar: lo que se ve es lo que se caza.
 */
export function scenePhenomena(state: GameState, sceneEra?: EraId): readonly ScenePhenomenon[] {
  const p = scenePhenomenon(state, sceneEra);
  return p === null ? NO_PHENOMENA : [p];
}

const NO_PHENOMENA: readonly ScenePhenomenon[] = [];

export function sceneInputFrom(state: GameState, flags: SceneFlags): SceneInput {
  const stage = cosmosStage(state);
  return {
    ...stage,
    layers: sceneLayers(state, stage.era),
    phenomena: scenePhenomena(state, stage.era),
    prologue: !state.bigBangDone,
    dimmed: flags.dimmed,
    reduceMotion: flags.reduceMotion,
    shake: flags.shake && !flags.reduceMotion,
  };
}

/** Las mismas listas de fenómenos: mismos ids en el mismo orden (el paso del tiempo no cuenta). */
function sameIds(a: readonly ScenePhenomenon[], b: readonly ScenePhenomenon[]): boolean {
  return a.length === b.length && a.every((p, i) => p.id === b[i].id);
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
    sameIds(a.phenomena, b.phenomena)
  );
}

/** La vista previa de Ajustes pone su fenómeno sobre la escena sin tocar la partida. */
export function withPreviewPhenomenon(
  input: SceneInput,
  phenomenon: ScenePhenomenon | null,
): SceneInput {
  // Nunca tapa un fenómeno real: uno que se pueda cazar tiene que verse.
  return phenomenon === null || input.phenomena.length > 0
    ? input
    : { ...input, phenomena: [phenomenon] };
}

/** Cambia solo si cambian las unidades de la era: sirve para no recalcular actores en cada tick. */
export function actorsKey(state: GameState, era: EraId): string {
  return `${era}|${GENERATORS_BY_ERA[era].map((id) => state.generators[id].toString()).join('|')}`;
}

export function sceneActorsFor(state: GameState, era: EraId): Actor[] {
  return actorsFor(era, state.generators, specialsFor(era, state.generators));
}

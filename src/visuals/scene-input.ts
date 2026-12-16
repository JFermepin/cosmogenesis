import {
  GENERATORS_BY_ERA,
  PHENOMENON,
  UPGRADES,
  phenomenonReward,
  surgeSecondsLeft,
  traceCount,
  type ActivePhenomenon,
  type EraId,
  type GameState,
} from '@/engine';
import { actorsFor, specialsFor, type Actor } from './actors';
import { cosmosStage } from './cosmos-stage';
import type { SceneInput, ScenePhenomenon, SceneSurge } from './cosmos/types';
import {
  isPhenomenonEra,
  phenomenonOnScene,
  phenomenonSeed,
  phenomenonSpot,
  type PhenomenonEra,
} from './phenomenon-spot';
import { sceneLayers } from './scene-layers';

export interface SceneFlags {
  dimmed: boolean;
  reduceMotion: boolean;
  /** El ajuste "Sacudidas". */
  shake: boolean;
}

/** Un fenómeno de la partida cuya era tiene visual (los que se dibujan y se cazan). */
type DrawablePhenomenon = ActivePhenomenon & { era: PhenomenonEra };

/** Los fenómenos de la partida que se dibujan en la escena de `sceneEra` (nunca en el prólogo). */
export function sceneActivePhenomena(
  state: GameState,
  sceneEra: EraId = cosmosStage(state).era,
): readonly DrawablePhenomenon[] {
  if (!state.bigBangDone) return [];
  return state.stats.phenomena.filter(
    (p): p is DrawablePhenomenon => isPhenomenonEra(p.era) && phenomenonOnScene(p.era, sceneEra),
  );
}

/** Un fenómeno de la partida como lo dibuja la escena: su era, su lugar, su id y cuánto lleva. */
function sceneOf(state: GameState, p: DrawablePhenomenon): ScenePhenomenon {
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
    n: p.n,
    reward: phenomenonReward(p),
    seconds: PHENOMENON.visibleSeconds,
    elapsed,
  };
}

/**
 * Los fenómenos visibles como los dibuja la escena, por orden de aparición. Es LA regla de "lo que
 * se ve es lo que se caza": el dibujo, el toque y los botones accesibles salen de esta lista. Solo
 * se dibujan los de una era igual o anterior a la de la escena (al abrir una era siguen los de la
 * anterior) y nunca en el prólogo; uno de una era posterior es invisible y tampoco se puede cazar.
 */
export function scenePhenomena(state: GameState, sceneEra?: EraId): readonly ScenePhenomenon[] {
  const list = sceneActivePhenomena(state, sceneEra);
  return list.length === 0 ? NO_PHENOMENA : list.map((p) => sceneOf(state, p));
}

const NO_PHENOMENA: readonly ScenePhenomenon[] = [];

/** Las trazas que cuentan en la era de la escena (0 sin la mejora `phenomenonTrace`). */
function sceneTraces(state: GameState, era: EraId): number {
  for (const id of state.upgrades) {
    const { effect } = UPGRADES[id];
    if (effect.type === 'phenomenonTrace' && effect.era === era) return traceCount(state, effect);
  }
  return 0;
}

/** El brote en curso de la era de la escena, o null. */
function sceneSurge(state: GameState, era: EraId): SceneSurge | null {
  const left = surgeSecondsLeft(state, era);
  if (left <= 0) return null;
  for (const id of state.upgrades) {
    const { effect } = UPGRADES[id];
    if (effect.type === 'phenomenonSurge' && effect.era === era) {
      return { endsAt: state.stats.surgeEndsAt[era], left, total: effect.seconds };
    }
  }
  return null;
}

export function sceneInputFrom(state: GameState, flags: SceneFlags): SceneInput {
  const stage = cosmosStage(state);
  return {
    ...stage,
    layers: sceneLayers(state, stage.era),
    phenomena: scenePhenomena(state, stage.era),
    traces: sceneTraces(state, stage.era),
    surge: sceneSurge(state, stage.era),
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
    a.traces === b.traces &&
    // El mismo brote: lo que le queda no cuenta (el renderer lleva su reloj).
    a.surge?.endsAt === b.surge?.endsAt &&
    sameIds(a.phenomena, b.phenomena)
  );
}

/**
 * La vista previa de Ajustes pone sus fenómenos sobre la escena sin tocar la partida. Nunca tapa un
 * fenómeno real (uno que se pueda cazar tiene que verse) ni ocupa su cuadrante: lo que cae en un
 * cuadrante ocupado se omite.
 */
export function withPreviewPhenomena(
  input: SceneInput,
  preview: readonly ScenePhenomenon[],
): SceneInput {
  const free = preview.filter((p) => input.phenomena.every((real) => real.slot !== p.slot));
  return free.length === 0 ? input : { ...input, phenomena: [...input.phenomena, ...free] };
}

/** Cambia solo si cambian las unidades de la era: sirve para no recalcular actores en cada tick. */
export function actorsKey(state: GameState, era: EraId): string {
  return `${era}|${GENERATORS_BY_ERA[era].map((id) => state.generators[id].toString()).join('|')}`;
}

export function sceneActorsFor(state: GameState, era: EraId): Actor[] {
  return actorsFor(era, state.generators, specialsFor(era, state.generators));
}

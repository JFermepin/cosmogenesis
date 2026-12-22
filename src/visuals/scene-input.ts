import {
  FINAL_PROJECT,
  GENERATORS_BY_ERA,
  MECHANIC_CLOCK_LIMITS,
  mergeStatus,
  orbitStatus,
  pressureStatus,
  selfCopyStatus,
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
import {
  NO_MECHANICS,
  type SceneInput,
  type SceneMechanics,
  type ScenePhenomenon,
  type SceneSurge,
} from './cosmos/types';
import { phenomenonOnScene, phenomenonSeed, phenomenonSpot } from './phenomenon-spot';
import { isDeepEra } from './deep-features';
import { sceneLayers } from './scene-layers';

export interface SceneFlags {
  dimmed: boolean;
  reduceMotion: boolean;
  /** El ajuste "Sacudidas". */
  shake: boolean;
}

/** Los fenómenos de la partida que se dibujan en la escena de `sceneEra` (nunca en el prólogo). */
export function sceneActivePhenomena(
  state: GameState,
  sceneEra: EraId = cosmosStage(state).era,
): readonly ActivePhenomenon[] {
  if (!state.bigBangDone) return [];
  return state.stats.phenomena.filter((p) => phenomenonOnScene(p.era, sceneEra));
}

/** Un fenómeno de la partida como lo dibuja la escena: su era, su lugar, su id y cuánto lleva. */
function sceneOf(state: GameState, p: ActivePhenomenon, sceneEra: EraId): ScenePhenomenon {
  const id = phenomenonSeed(state.prestige.crunches, p.n);
  const spot = phenomenonSpot(id, p.slot, sceneEra);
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
 * se dibujan los de una era igual o anterior a la de la escena (ver `phenomenonOnScene`) y nunca en el prólogo; uno de una era posterior es invisible y tampoco se puede cazar.
 */
export function scenePhenomena(state: GameState, sceneEra?: EraId): readonly ScenePhenomenon[] {
  const era = sceneEra ?? cosmosStage(state).era;
  const list = sceneActivePhenomena(state, era);
  return list.length === 0 ? NO_PHENOMENA : list.map((p) => sceneOf(state, p, era));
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

/** Tope de unidades que lee la escena: con 100 el rasgo de un generador ya está completo. */
export const FEATURE_COUNT_CAP = 100;
const NO_FEATURES: readonly number[] = [];

/** Las unidades de cada generador de una era nueva, hasta el tope (vacío en las eras viejas). */
function sceneFeatures(state: GameState, era: EraId): readonly number[] {
  if (!isDeepEra(era)) return NO_FEATURES;
  return GENERATORS_BY_ERA[era].map((id) =>
    Math.floor(Math.min(FEATURE_COUNT_CAP, state.generators[id].toNumber())),
  );
}

/** Paso de las fracciones de presión y autocopia: más fino no se nota y rehace la escena en cada tick. */
const MECHANIC_STEP = 0.02;
const stepped = (x: number) =>
  Math.round(Math.min(1, Math.max(0, x)) / MECHANIC_STEP) * MECHANIC_STEP;

/** Las mecánicas de la partida como las ve la escena (en 0 las que no se compraron). */
function sceneMechanics(state: GameState): SceneMechanics {
  const merge = mergeStatus(state);
  const orbit = orbitStatus(state);
  const pressure = pressureStatus(state);
  const copy = selfCopyStatus(state);
  if (merge === null && orbit === null && pressure === null && copy === null) return NO_MECHANICS;
  return {
    merges: merge === null ? 0 : state.stats.merges,
    orbitOuter: orbit?.side === 'outer',
    pressure: pressure === null ? 0 : stepped(pressure.fraction),
    copy: copy === null ? 0 : stepped(state.stats.copySeconds / MECHANIC_CLOCK_LIMITS.copySeconds),
  };
}

export function sceneInputFrom(state: GameState, flags: SceneFlags): SceneInput {
  const stage = cosmosStage(state);
  return {
    ...stage,
    life: state.projects.includes(FINAL_PROJECT) ? 1 : 0,
    finaleReady:
      state.unlocked.projects.includes(FINAL_PROJECT) && !state.milestones.includes('firstLife'),
    layers: sceneLayers(state, stage.era),
    features: sceneFeatures(state, stage.era),
    mechanics: sceneMechanics(state),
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

function sameMechanics(a: SceneMechanics, b: SceneMechanics): boolean {
  return (
    a.merges === b.merges &&
    a.orbitOuter === b.orbitOuter &&
    a.pressure === b.pressure &&
    a.copy === b.copy
  );
}

function sameFeatures(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((n, i) => n === b[i]);
}

export function sameSceneInput(a: SceneInput, b: SceneInput): boolean {
  return (
    a.era === b.era &&
    a.stage === b.stage &&
    a.intensity === b.intensity &&
    a.planetFormed === b.planetFormed &&
    a.life === b.life &&
    a.finaleReady === b.finaleReady &&
    sameLayers(a.layers, b.layers) &&
    sameFeatures(a.features, b.features) &&
    sameMechanics(a.mechanics, b.mechanics) &&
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

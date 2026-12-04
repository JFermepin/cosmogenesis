import {
  CONSTANT_IDS,
  D,
  GENERATORS,
  GENERATOR_IDS,
  PERMANENT_UPGRADE_IDS,
  PROJECT_IDS,
  RESOURCE_IDS,
  UPGRADES,
  UPGRADE_IDS,
  bigCrunch,
  buyGenerator,
  buyPermanentUpgrade,
  buyProject,
  buyUpgrade,
  createInitialState,
  isStateValid,
  setPendingConstant,
  tap,
  tick,
  unlockConstant,
  type GameState,
  type GeneratorId,
  type ResourceId,
} from './index';
import type { DecimalSource } from './decimal';
import { makeState } from './testing';

/** PRNG determinístico (mulberry32) para que los fallos sean reproducibles. */
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Step {
  state: GameState;
  discarded: boolean;
}

function randomStep(state: GameState, random: () => number, maxDt: number): Step {
  const roll = random();
  if (roll < 0.3) return { state: tap(state), discarded: false };
  if (roll < 0.6) {
    const id = GENERATOR_IDS[Math.floor(random() * GENERATOR_IDS.length)];
    return { state: buyGenerator(state, id), discarded: false };
  }
  if (roll < 0.65) {
    const id = UPGRADE_IDS[Math.floor(random() * UPGRADE_IDS.length)];
    return { state: buyUpgrade(state, id), discarded: false };
  }
  if (roll < 0.7) {
    const id = PROJECT_IDS[Math.floor(random() * PROJECT_IDS.length)];
    return { state: buyProject(state, id), discarded: false };
  }
  if (roll < 0.72) return { state: bigCrunch(state), discarded: false };
  if (roll < 0.74) {
    const id = CONSTANT_IDS[Math.floor(random() * CONSTANT_IDS.length)];
    return { state: unlockConstant(state, id), discarded: false };
  }
  if (roll < 0.76) {
    const id = CONSTANT_IDS[Math.floor(random() * CONSTANT_IDS.length)];
    // -4..4: incluye niveles fuera de rango para ejercitar el clamp.
    return { state: setPendingConstant(state, id, Math.floor(random() * 9) - 4), discarded: false };
  }
  if (roll < 0.78) {
    const id = PERMANENT_UPGRADE_IDS[Math.floor(random() * PERMANENT_UPGRADE_IDS.length)];
    return { state: buyPermanentUpgrade(state, id), discarded: false };
  }
  return tick(state, random() * maxDt);
}

function isPrefix<T>(prefix: readonly T[], list: readonly T[]): boolean {
  return prefix.length <= list.length && prefix.every((v, i) => list[i] === v);
}

function check(prev: GameState, next: GameState, discarded: boolean, i: number, seed: number) {
  const where = `step ${i} (seed ${seed})`;
  if (discarded) throw new Error(`tick discarded at ${where}`);
  if (!isStateValid(next)) throw new Error(`Invalid state at ${where}`);
  // El Big Crunch es la única excepción documentada a "los desbloqueos solo se agregan".
  const crunched = next.prestige.crunches > prev.prestige.crunches;
  if (!crunched) {
    for (const key of ['eras', 'generators', 'upgrades', 'projects'] as const) {
      if (!isPrefix<string>(prev.unlocked[key], next.unlocked[key])) {
        throw new Error(`unlocked.${key} not a prefix at ${where}`);
      }
    }
  }
  if (next.prestige.totalSingularities.lt(next.prestige.singularities)) {
    throw new Error(`more singularities than ever earned at ${where}`);
  }
  for (const key of ['unlockedConstants', 'permanentUpgrades'] as const) {
    if (!isPrefix<string>(prev.prestige[key], next.prestige[key])) {
      throw new Error(`prestige.${key} not a prefix at ${where}`);
    }
  }
  if (!next.upgrades.every((u) => next.unlocked.upgrades.includes(u))) {
    throw new Error(`owned upgrade not unlocked at ${where}`);
  }
  if (new Set(next.upgrades).size !== next.upgrades.length) {
    throw new Error(`duplicate upgrades at ${where}`);
  }
  if (new Set(next.projects).size !== next.projects.length) {
    throw new Error(`duplicate projects at ${where}`);
  }
  if (!next.projects.every((p) => next.unlocked.projects.includes(p))) {
    throw new Error(`owned project not unlocked at ${where}`);
  }
  if (!isPrefix<string>(prev.milestones, next.milestones)) {
    throw new Error(`milestones not a prefix at ${where}`);
  }
  if (new Set(next.milestones).size !== next.milestones.length) {
    throw new Error(`duplicate milestones at ${where}`);
  }
}

function run(start: GameState, seed: number, steps: number, maxDt: number): GameState {
  const random = rng(seed);
  let state = start;
  for (let i = 0; i < steps; i++) {
    const step = randomStep(state, random, maxDt);
    check(state, step.state, step.discarded, i, seed);
    state = step.state;
  }
  return state;
}

describe('engine invariants', () => {
  it.each([1, 2, 3, 42, 1337])('random play with seed %i keeps the state valid', (seed) => {
    const state = run(createInitialState(), seed, 3000, 5);
    const quantumGenerators = GENERATOR_IDS.filter((id) => GENERATORS[id].era === 'quantum');
    for (const id of quantumGenerators) expect(state.generators[id].gt(0)).toBe(true);
    expect(state.upgrades.some((id) => UPGRADES[id].era === 'quantum')).toBe(true);
  });

  it.each([1, 2, 3])('large numbers with seed %i keep the state valid', (seed) => {
    const start = makeState({
      resources: Object.fromEntries(RESOURCE_IDS.map((id) => [id, '1e300'])) as Partial<
        Record<ResourceId, DecimalSource>
      >,
      generators: Object.fromEntries(GENERATOR_IDS.map((id) => [id, 1000])) as Partial<
        Record<GeneratorId, DecimalSource>
      >,
      prestige: { singularities: D('1e300'), totalSingularities: D('1e300') },
    });
    run(start, seed, 500, 1e9);
  });
});

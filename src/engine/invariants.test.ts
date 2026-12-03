import {
  GENERATOR_IDS,
  UPGRADE_IDS,
  buyGenerator,
  buyUpgrade,
  createInitialState,
  isStateValid,
  tap,
  tick,
  type GameState,
} from './index';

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

function randomStep(state: GameState, random: () => number): GameState {
  const roll = random();
  if (roll < 0.3) return tap(state);
  if (roll < 0.6) {
    return buyGenerator(state, GENERATOR_IDS[Math.floor(random() * GENERATOR_IDS.length)]);
  }
  if (roll < 0.7) {
    return buyUpgrade(state, UPGRADE_IDS[Math.floor(random() * UPGRADE_IDS.length)]);
  }
  return tick(state, random() * 5).state;
}

describe('engine invariants', () => {
  it.each([1, 2, 3, 42, 1337])('random play with seed %i keeps the state valid', (seed) => {
    const random = rng(seed);
    let state = createInitialState();
    for (let i = 0; i < 3000; i++) {
      state = randomStep(state, random);
      if (!isStateValid(state)) {
        throw new Error(`Invalid state at step ${i} (seed ${seed})`);
      }
    }
    expect(state.stats.playTimeSeconds).toBeGreaterThan(0);
  });
});

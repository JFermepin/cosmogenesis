import {
  ERA_IDS,
  GENERATOR_IDS,
  TIERED_UPGRADE_IDS,
  UPGRADE_IDS,
  autobuyStep,
  bigCrunch,
  buyEra,
  buyGeneratorMany,
  buyTier,
  buyUpgrade,
  catchPhenomenon,
  createInitialState,
  igniteBigBang,
  isStateValid,
  nextEra,
  redHotBurst,
  setAutobuy,
  simulateOffline,
  tap,
  tick,
  type GameState,
} from '@/engine';
import { makeState } from '@/engine/testing';
import { migrate } from './migrations';
import { decodeSave, encodeSave } from './serialize';

/** PRNG determinístico (mulberry32): los fallos se reproducen con la misma semilla. */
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

const caught = (s: GameState) => ERA_IDS.reduce((n, era) => n + s.prestige.phenomenaCaught[era], 0);
const encode = (state: GameState) =>
  JSON.stringify(encodeSave({ state, pendingEvents: [] }, { sequence: 1, savedAt: 1 }));

interface Counters {
  catches: number;
  crunches: number;
  autobuyToggles: number;
  offline: number;
  roundTrips: number;
  /** Cuántos fenómenos hubo a la vez como máximo. */
  mostVisible: number;
  /** Guardados con más de un fenómeno a la vista: el viaje de ida y vuelta los trajo intactos. */
  roundTripsWithSeveral: number;
}

/** Juega al azar con las acciones de la Fase 6b; guarda y carga cada tanto y compara byte a byte. */
function run(
  seed: number,
  steps: number,
  start: GameState = igniteBigBang(createInitialState()),
): { state: GameState; counters: Counters } {
  const random = rng(seed);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)];
  const counters: Counters = {
    catches: 0,
    crunches: 0,
    autobuyToggles: 0,
    offline: 0,
    roundTrips: 0,
    mostVisible: 0,
    roundTripsWithSeveral: 0,
  };
  let state = start;
  for (let i = 0; i < steps; i++) {
    const where = `step ${i} (seed ${seed})`;
    const before = state;
    const roll = random();
    if (roll < 0.2) state = tap(state, random());
    else if (roll < 0.4)
      state = buyGeneratorMany(state, pick(GENERATOR_IDS), pick([1, 10, 'max'] as const));
    else if (roll < 0.5) state = buyUpgrade(state, pick(UPGRADE_IDS));
    else if (roll < 0.53) {
      const era = nextEra(state);
      if (era !== null) state = buyEra(state, era);
    } else if (roll < 0.56) {
      state = setAutobuy(state, pick(ERA_IDS), random() < 0.7);
      counters.autobuyToggles++;
    } else if (roll < 0.6) {
      // Caza uno al azar de los visibles (o uno que no está: no cambia nada).
      const seen = state.stats.phenomena;
      state = catchPhenomenon(
        state,
        seen.length > 0 && random() < 0.9 ? pick(seen).n : state.stats.phenomenaSeen + 1,
      );
    } else if (roll < 0.62) state = redHotBurst(state);
    else if (roll < 0.63) state = buyTier(state, pick(TIERED_UPGRADE_IDS));
    else if (roll < 0.635) {
      const crunched = bigCrunch(state);
      if (crunched !== state) {
        counters.crunches++;
        state = igniteBigBang(crunched);
      }
    } else if (roll < 0.65) {
      const result = simulateOffline(state, random() * (random() < 0.5 ? 10 : 20_000));
      if (result.discarded) throw new Error(`offline discarded at ${where}`);
      counters.offline++;
      state = result.state;
    } else {
      const result = tick(autobuyStep(state), random() < 0.9 ? random() * 9 : random() * 60);
      if (result.discarded) throw new Error(`tick discarded at ${where}`);
      state = result.state;
    }
    if (!isStateValid(state)) throw new Error(`invalid state at ${where}`);
    counters.mostVisible = Math.max(counters.mostVisible, state.stats.phenomena.length);
    if (caught(state) < caught(before) && state.prestige.crunches === before.prestige.crunches) {
      throw new Error(`phenomena caught went down at ${where}`);
    }
    if (caught(state) > caught(before)) counters.catches++;
    // Además, con varios fenómenos a la vista se guarda más seguido: ese es el caso a cubrir.
    if (i % 25 === 0 || state.stats.phenomena.length > 1) {
      const json = encode(state);
      const loaded = decodeSave(migrate(JSON.parse(json)));
      if (loaded === null) throw new Error(`save did not load at ${where}`);
      if (encode(loaded.state) !== json) throw new Error(`save round trip differs at ${where}`);
      if (state.stats.phenomena.length > 1) counters.roundTripsWithSeveral++;
      counters.roundTrips++;
    }
  }
  return { state, counters };
}

describe('Phase 6b actions: random play with save round trips', () => {
  const all: Counters[] = [];
  // La tercera arranca con estrellas producidas y la era estelar abierta: así el Big Crunch (que
  // pide una galaxia enana) y las eras de arriba entran en la corrida sin miles de pasos de más.
  const starts: Record<number, GameState> = {
    2024: makeState({ era: 'stellar', starsProduced: 1e6, generators: { dwarfGalaxy: 1 } }),
  };

  it.each([7, 11, 2024])('seed %i keeps the state valid and the save stable', (seed) => {
    const { counters } = run(seed, 3000, starts[seed]);
    all.push(counters);
    expect(counters.roundTrips).toBeGreaterThan(50);
    expect(counters.autobuyToggles).toBeGreaterThan(0);
    expect(counters.offline).toBeGreaterThan(0);
  });

  it('exercised several phenomena at once, catches and Big Crunches across the seeds', () => {
    expect(Math.max(...all.map((c) => c.mostVisible))).toBeGreaterThan(1);
    expect(all.reduce((n, c) => n + c.roundTripsWithSeveral, 0)).toBeGreaterThan(0);
    expect(all.reduce((n, c) => n + c.catches, 0)).toBeGreaterThan(0);
    expect(all.reduce((n, c) => n + c.crunches, 0)).toBeGreaterThan(0);
  });
});

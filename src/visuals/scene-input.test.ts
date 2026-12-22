import {
  D,
  GENERATORS_BY_ERA,
  UPGRADES,
  UPGRADE_IDS,
  createInitialState,
  igniteBigBang,
  type UpgradeId,
} from '@/engine';
import { makeState } from '@/engine/testing';
import { actorsKey, sameSceneInput, sceneActorsFor, sceneInputFrom } from './scene-input';

const flags = { dimmed: false, reduceMotion: false, shake: true };
const first = GENERATORS_BY_ERA.quantum[0];

describe('sceneInputFrom', () => {
  it('derives the stage and copies the flags', () => {
    expect(sceneInputFrom(createInitialState(), flags)).toEqual({
      era: 'quantum',
      stage: 'plasma',
      intensity: 0,
      planetFormed: false,
      life: 0,
      finaleReady: false,
      layers: [],
      features: [],
      mechanics: { merges: 0, orbitOuter: false, pressure: 0, copy: 0 },
      phenomena: [],
      traces: 0,
      surge: null,
      prologue: true,
      dimmed: false,
      reduceMotion: false,
      shake: true,
    });
  });

  it('is in the prologue until the Big Bang goes off', () => {
    const state = createInitialState();
    expect(sceneInputFrom(state, flags).prologue).toBe(true);
    expect(sceneInputFrom(igniteBigBang(state), flags).prologue).toBe(false);
  });

  it('carries the layers of the bought upgrades of the scene era', () => {
    const state = makeState({
      upgrades: ['strongerFluctuations', 'vacuumResonance', 'deuteriumBottleneck'],
    });
    expect(sceneInputFrom(state, flags).layers).toEqual([
      'vacuumResonance',
      'strongerFluctuations',
    ]);
    // En otra era, las capas de la era vieja ya no están.
    const later = makeState({
      era: 'nucleosynthesis',
      upgrades: ['strongerFluctuations', 'deuteriumBottleneck'],
    });
    expect(sceneInputFrom(later, flags).layers).toEqual(['deuteriumBottleneck']);
  });

  it('turns shaking off with reduce motion', () => {
    const input = sceneInputFrom(createInitialState(), { ...flags, reduceMotion: true });
    expect(input.shake).toBe(false);
  });
});

describe('sameSceneInput', () => {
  it('compares field by field', () => {
    const a = sceneInputFrom(createInitialState(), flags);
    expect(sameSceneInput(a, { ...a })).toBe(true);
    expect(sameSceneInput(a, { ...a, dimmed: true })).toBe(false);
    expect(sameSceneInput(a, { ...a, prologue: !a.prologue })).toBe(false);
  });

  it('compares the layers by content, not by reference', () => {
    const a = { ...sceneInputFrom(createInitialState(), flags), layers: [UPGRADE_IDS[0]] };
    expect(sameSceneInput(a, { ...a, layers: [UPGRADE_IDS[0]] })).toBe(true);
    expect(sameSceneInput(a, { ...a, layers: [] })).toBe(false);
    expect(sameSceneInput(a, { ...a, layers: [UPGRADE_IDS[1]] })).toBe(false);
    expect(sameSceneInput(a, { ...a, layers: [UPGRADE_IDS[0], UPGRADE_IDS[1]] })).toBe(false);
  });
});

describe('actorsKey', () => {
  it('changes with a purchase, not with resources', () => {
    const state = createInitialState();
    const richer = { ...state, resources: { ...state.resources, energy: D(1e6) } };
    const bought = { ...state, generators: { ...state.generators, [first]: D(1) } };
    expect(actorsKey(richer, 'quantum')).toBe(actorsKey(state, 'quantum'));
    expect(actorsKey(bought, 'quantum')).not.toBe(actorsKey(state, 'quantum'));
  });
});

describe('sceneActorsFor', () => {
  it('has one actor per unit of the era', () => {
    const state = createInitialState();
    const bought = { ...state, generators: { ...state.generators, [first]: D(3) } };
    expect(sceneActorsFor(bought, 'quantum')).toHaveLength(3);
  });
});

describe('scene of the upgrades with identity', () => {
  const inEra = (era: 'nucleosynthesis' | 'stellar', upgrades: UpgradeId[]) => {
    const s = makeState({ era, upgrades });
    return {
      ...s,
      stats: {
        ...s.stats,
        playTimeSeconds: 100,
        phenomenonTraces: { ...s.stats.phenomenonTraces, nucleosynthesis: 4 },
        surgeEndsAt: { ...s.stats.surgeEndsAt, stellar: 112 },
      },
    };
  };

  it('carries the traces of the era on screen, only with the upgrade', () => {
    const lithium = inEra('nucleosynthesis', ['primordialLithium']);
    expect(sceneInputFrom(lithium, flags).traces).toBe(4);
    expect(sceneInputFrom(inEra('nucleosynthesis', []), flags).traces).toBe(0);
    expect(sceneInputFrom(inEra('stellar', ['primordialLithium']), flags).traces).toBe(0);
  });

  it('carries the running surge of the era on screen until it ends', () => {
    const effect = UPGRADES.starburst.effect;
    if (effect.type !== 'phenomenonSurge') throw new Error('content changed');
    const burst = inEra('stellar', ['starburst']);
    const surge = { endsAt: 112, left: 12, total: effect.seconds };
    expect(sceneInputFrom(burst, flags).surge).toEqual(surge);
    const over = { ...burst, stats: { ...burst.stats, playTimeSeconds: 112 } };
    expect(sceneInputFrom(over, flags).surge).toBeNull();
    expect(sceneInputFrom(inEra('stellar', []), flags).surge).toBeNull();
  });

  it('is a new scene with another trace or another surge, not as the surge runs out', () => {
    const a = sceneInputFrom(inEra('stellar', ['starburst']), flags);
    const surge = a.surge!;
    expect(sameSceneInput(a, { ...a, surge: { ...surge, left: 3 } })).toBe(true);
    expect(sameSceneInput(a, { ...a, surge: { ...surge, endsAt: 120 } })).toBe(false);
    expect(sameSceneInput(a, { ...a, surge: null })).toBe(false);
    expect(sameSceneInput(a, { ...a, traces: a.traces + 1 })).toBe(false);
  });
});

describe('sceneInputFrom features', () => {
  /** Una partida en la galáctica con estas unidades. */
  const galactic = (generators: Record<string, number>) => {
    const s = makeState({ bigBangDone: true, generators });
    const eras = ['quantum', 'nucleosynthesis', 'stellar', 'galactic'] as const;
    return { ...s, unlocked: { ...s.unlocked, eras: [...eras] } };
  };

  it('reads the units of each generator of a new era, up to 100', () => {
    const state = galactic({ darkHalo: 7, dwarfGalaxy: 250.6, neutronMerger: 3 });
    const input = sceneInputFrom(state, flags);
    expect(input.era).toBe('galactic');
    expect(input.features).toEqual([7, 100, 0, 3]);
  });

  it('is empty in the old eras', () => {
    const state = makeState({ bigBangDone: true, generators: { supernova: 4 } });
    expect(sceneInputFrom(state, flags).features).toEqual([]);
  });

  it('a new unit changes the scene input', () => {
    const a = sceneInputFrom(galactic({ darkHalo: 7 }), flags);
    const b = sceneInputFrom(galactic({ darkHalo: 8 }), flags);
    expect(sameSceneInput(a, b)).toBe(false);
    expect(sameSceneInput(a, { ...a, features: [...a.features] })).toBe(true);
  });
});

describe('sceneInputFrom mechanics', () => {
  it('is all zero without the upgrades that give them', () => {
    expect(sceneInputFrom(makeState({ bigBangDone: true }), flags).mechanics).toEqual({
      merges: 0,
      orbitOuter: false,
      pressure: 0,
      copy: 0,
    });
  });

  it('reads the merges made once galacticCannibalism is bought', () => {
    const base = makeState({ bigBangDone: true, upgrades: ['galacticCannibalism'] });
    const state = { ...base, stats: { ...base.stats, merges: 4 } };
    expect(sceneInputFrom(state, flags).mechanics.merges).toBe(4);
  });

  it('reads the pressure in steps, so the scene is not rebuilt on every tick', () => {
    const base = makeState({ bigBangDone: true, upgrades: ['plateTectonics'] });
    const at = (seconds: number) =>
      sceneInputFrom({ ...base, stats: { ...base.stats, pressureSeconds: seconds } }, flags);
    const a = at(100);
    expect(a.mechanics.pressure).toBeGreaterThan(0.3);
    expect(a.mechanics.pressure).toBeLessThan(0.5);
    expect(sameSceneInput(a, at(100.4))).toBe(true);
    expect(sameSceneInput(a, at(130))).toBe(false);
  });

  it('a new merge changes the scene input', () => {
    const base = makeState({ bigBangDone: true, upgrades: ['galacticCannibalism'] });
    const a = sceneInputFrom(base, flags);
    const b = sceneInputFrom({ ...base, stats: { ...base.stats, merges: 1 } }, flags);
    expect(sameSceneInput(a, b)).toBe(false);
  });
});

describe('the first life in the scene', () => {
  const input = (state: Parameters<typeof sceneInputFrom>[0]) => sceneInputFrom(state, flags);
  const unlocked = () => {
    const state = createInitialState();
    return {
      ...state,
      unlocked: { ...state.unlocked, projects: ['firstCell' as const] },
    };
  };

  it('is 1 once the first cell is bought', () => {
    expect(input(createInitialState()).life).toBe(0);
    expect(input(makeState({ era: 'livingEarth', projects: ['firstCell'] })).life).toBe(1);
  });

  it('is ready for the ending only with the project unlocked and no first life yet', () => {
    expect(input(createInitialState()).finaleReady).toBe(false);
    expect(input(unlocked()).finaleReady).toBe(true);
    expect(input({ ...unlocked(), milestones: ['firstLife'] }).finaleReady).toBe(false);
  });

  it('is told apart by sameSceneInput', () => {
    const a = input(createInitialState());
    expect(sameSceneInput(a, { ...a })).toBe(true);
    expect(sameSceneInput(a, { ...a, life: 1 })).toBe(false);
    expect(sameSceneInput(a, { ...a, finaleReady: true })).toBe(false);
  });
});

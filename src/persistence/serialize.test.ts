import {
  D,
  CONSTANT_IDS,
  constantLevels,
  createInitialPrestige,
  createInitialState,
  type Decimal,
  PHENOMENON,
  isStateValid,
  MECHANIC_CLOCK_LIMITS,
  redHotBurst,
  TIERED_UPGRADES,
  UPGRADES,
  UPGRADE_IDS,
  type GameState,
} from '@/engine';
import { makeState } from '@/engine/testing';
import { decodeSave, encodeSave, parseDecimal } from './serialize';

const withStats = (state: GameState, stats: Partial<GameState['stats']>): GameState => ({
  ...state,
  stats: { ...state.stats, ...stats },
});

/** Pasa por JSON como en el storage real. */
const viaJson = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

function richState(): GameState {
  const base = makeState({
    resources: { energy: '1.5e300', quark: 12.25 },
    generators: { fluctuation: 7, quarkField: 2 },
    upgrades: ['strongerFluctuations'],
    starsProduced: 42,
    prestige: {
      singularities: D(3),
      totalSingularities: D(10),
      crunches: 2,
      lifetimeSeconds: 5000,
      unlockedConstants: ['gravity', 'fineStructure'],
      constants: {
        active: constantLevels({ gravity: 2 }),
        pending: constantLevels({ gravity: 3, fineStructure: -1 }),
      },
      permanentUpgrades: ['quantumFoam'],
    },
  });
  return { ...base, stats: { ...base.stats, playTimeSeconds: 321.5 } };
}

/** Sobre serializado y vuelto a parsear, para editarlo como lo haría un save viejo o roto. */
function rawSave(state: GameState = richState()): any {
  return viaJson(encodeSave({ state, pendingEvents: [] }, { sequence: 1, savedAt: 1000 }));
}

describe('parseDecimal', () => {
  it.each(['0', '1.5', '1e300', 'ee20', '1.2345678899999535e1000'])('accepts %p', (s) => {
    expect(parseDecimal(s)?.toString()).toBe(s);
  });

  it.each([
    'abc',
    '',
    ' 12 ',
    '1,5',
    '1e',
    'NaN',
    'Infinity',
    '-5',
    '0x10',
    12,
    null,
    undefined,
    {},
  ])('rejects %p', (value) => {
    expect(parseDecimal(value)).toBeNull();
  });
});

describe('tiny and huge decimals', () => {
  /** Lista determinista: restos de restas de floats, potencias de 10 y capas altas. */
  function sampleValues(): Decimal[] {
    const out: Decimal[] = [
      D(8.200000000000001).sub(8.2),
      D(0.30000000000000004).sub(0.3),
      D(1.8e-15),
      D('1e-300'),
      D('ee20'),
      D('eee20'),
      D('eeeee50'),
      D(10).tetrate(100),
      D(10).tetrate(1000),
      D('1e1e5'),
      D('e5e300'),
    ];
    for (let e = -300; e <= 300; e += 7) out.push(D(`1e${e}`), D(`2.5e${e}`));
    for (let i = 1; i <= 60; i++) out.push(D(i * 1.1).sub(i * 1.1 - 1e-13 * i));
    return out.filter((d) => d.gt(0));
  }

  it('parseDecimal accepts every string Decimal.toString() produces', () => {
    for (const d of sampleValues()) {
      expect(parseDecimal(d.toString())).not.toBeNull();
    }
  });

  it('keeps a save whose resources are tiny float leftovers', () => {
    const base = createInitialState();
    const tiny = D(8.200000000000001).sub(8.2);
    const state = {
      ...base,
      resources: { ...base.resources, energy: tiny, quark: D(1.8e-15), heavyElement: D('1e-300') },
    };
    const loaded = decodeSave(rawSave(state));
    expect(loaded).not.toBeNull();
    expect(loaded!.state.resources.energy.eq_tolerance(tiny, 1e-9)).toBe(true);
    expect(loaded!.state.resources.quark.eq_tolerance(D(1.8e-15), 1e-9)).toBe(true);
    expect(loaded!.state.resources.heavyElement.eq_tolerance(D('1e-300'), 1e-9)).toBe(true);
  });
});

describe('encodeSave / decodeSave', () => {
  it('round-trips a state exactly', () => {
    const state = richState();
    const loaded = decodeSave(rawSave(state));
    expect(loaded).not.toBeNull();
    expect(loaded!.state.resources.energy.eq(state.resources.energy)).toBe(true);
    expect(loaded!.state.resources.quark.eq(12.25)).toBe(true);
    expect(loaded!.state.generators.fluctuation.eq(7)).toBe(true);
    expect(loaded!.state.upgrades).toEqual(['strongerFluctuations']);
    expect(loaded!.state.stats.playTimeSeconds).toBe(321.5);
    expect(loaded!.state.stats.starsProduced.eq(42)).toBe(true);
    expect(loaded!.state.prestige.lifetimeSeconds).toBe(5000);
    expect(loaded!.state.prestige.constants.pending).toEqual(
      constantLevels({ gravity: 3, fineStructure: -1 }),
    );
    expect(loaded!.state.prestige.permanentUpgrades).toEqual(['quantumFoam']);
    expect(loaded!.sequence).toBe(1);
    expect(loaded!.savedAt).toBe(1000);
  });

  it('round-trips huge numbers and negative zero', () => {
    const base = createInitialState();
    const state = {
      ...base,
      resources: { ...base.resources, energy: D('ee20'), quark: D(5).sub(5).neg() },
    };
    const loaded = decodeSave(rawSave(state))!;
    expect(loaded.state.resources.energy.eq(D('ee20'))).toBe(true);
    expect(loaded.state.resources.quark.eq(0)).toBe(true);
  });

  it('encodes every Decimal as a string', () => {
    const raw = rawSave();
    expect(typeof raw.state.resources.energy).toBe('string');
    expect(typeof raw.state.prestige.singularities).toBe('string');
    expect(typeof raw.state.stats.starsProduced).toBe('string');
  });

  it.each([null, 'x', 1, [], {}])('rejects a non-save %p', (raw) => {
    expect(decodeSave(raw)).toBeNull();
  });

  it('rejects a save without state, resources or generators', () => {
    const a = rawSave();
    delete a.state;
    const b = rawSave();
    delete b.state.resources;
    const c = rawSave();
    c.state.generators = [];
    expect(decodeSave(a)).toBeNull();
    expect(decodeSave(b)).toBeNull();
    expect(decodeSave(c)).toBeNull();
  });

  it('rejects an invalid savedAt or sequence', () => {
    const a = rawSave();
    a.savedAt = 'yesterday';
    const b = rawSave();
    b.sequence = 1.5;
    expect(decodeSave(a)).toBeNull();
    expect(decodeSave(b)).toBeNull();
  });

  it.each(['NaN', 'Infinity', '-3', 'abc', 7])('rejects a corrupt number %p', (value) => {
    const raw = rawSave();
    raw.state.resources.energy = value;
    expect(decodeSave(raw)).toBeNull();
  });

  it('rejects corrupt prestige numbers and levels', () => {
    const a = rawSave();
    a.state.prestige.singularities = 'NaN';
    const b = rawSave();
    b.state.prestige.constants.active.gravity = 9;
    const c = rawSave();
    c.state.prestige.crunches = -1;
    const d = rawSave();
    d.state.stats.playTimeSeconds = -5;
    expect(decodeSave(a)).toBeNull();
    expect(decodeSave(b)).toBeNull();
    expect(decodeSave(c)).toBeNull();
    expect(decodeSave(d)).toBeNull();
  });

  it('fills a resource missing from an old save with 0 and drops unknown ones', () => {
    const raw = rawSave();
    delete raw.state.resources.heavyElement;
    raw.state.resources.phlogiston = '5';
    const loaded = decodeSave(raw)!;
    expect(loaded.state.resources.heavyElement.eq(0)).toBe(true);
    expect('phlogiston' in loaded.state.resources).toBe(false);
  });

  it('keeps the progress of a save without prestige', () => {
    const raw = rawSave();
    delete raw.state.prestige;
    delete raw.state.stats;
    const loaded = decodeSave(raw)!;
    expect(loaded.state.prestige).toEqual(createInitialPrestige());
    expect(loaded.state.resources.energy.eq(D('1.5e300'))).toBe(true);
    expect(loaded.state.stats.playTimeSeconds).toBe(0);
  });

  it('fills constants missing from an old save', () => {
    const raw = rawSave();
    delete raw.state.prestige.constants.active.darkEnergy;
    delete raw.state.prestige.constants.pending;
    const loaded = decodeSave(raw)!;
    expect(Object.keys(loaded.state.prestige.constants.active).sort()).toEqual(
      [...CONSTANT_IDS].sort(),
    );
    expect(loaded.state.prestige.constants.pending).toEqual(constantLevels());
  });

  it('filters unknown and duplicated ids from every list', () => {
    const raw = rawSave();
    raw.state.upgrades = ['strongerFluctuations', 'removedUpgrade', 'strongerFluctuations'];
    raw.state.projects = ['deathStar'];
    raw.state.milestones = ['quantumVacuum', 'bogus'];
    raw.state.unlocked.generators = ['fluctuation', 'warpDrive'];
    raw.state.prestige.permanentUpgrades = ['quantumFoam', 'renamedUpgrade'];
    raw.state.prestige.unlockedConstants = ['gravity', 'planck'];
    const loaded = decodeSave(raw)!;
    expect(loaded.state.upgrades).toEqual(['strongerFluctuations']);
    expect(loaded.state.projects).toEqual([]);
    expect(loaded.state.milestones).toContain('quantumVacuum');
    expect(loaded.state.milestones).not.toContain('bogus');
    expect(loaded.state.unlocked.generators).not.toContain('warpDrive');
    expect(loaded.state.prestige.permanentUpgrades).toEqual(['quantumFoam']);
    expect(loaded.state.prestige.unlockedConstants).toEqual(['gravity']);
  });

  it('treats a list that is not an array as empty', () => {
    const raw = rawSave();
    raw.state.upgrades = 'strongerFluctuations';
    expect(decodeSave(raw)!.state.upgrades).toEqual([]);
  });

  it('orders unlocked constants and zeroes the levels of locked ones', () => {
    const raw = rawSave();
    raw.state.prestige.unlockedConstants = ['fineStructure', 'gravity'];
    raw.state.prestige.constants.active.darkEnergy = 2;
    raw.state.prestige.constants.pending.darkEnergy = -1;
    const { prestige } = decodeSave(raw)!.state;
    expect(prestige.unlockedConstants).toEqual(['gravity', 'fineStructure']);
    expect(prestige.constants.active.darkEnergy).toBe(0);
    expect(prestige.constants.pending.darkEnergy).toBe(0);
  });

  it('repairs total singularities below the available ones', () => {
    const raw = rawSave();
    raw.state.prestige.singularities = '20';
    raw.state.prestige.totalSingularities = '10';
    expect(decodeSave(raw)!.state.prestige.totalSingularities.eq(20)).toBe(true);
  });

  it('runs updateProgress on the loaded state', () => {
    const raw = rawSave();
    raw.state.unlocked = { eras: [], generators: [], upgrades: [], projects: [] };
    expect(decodeSave(raw)!.state.unlocked.eras).toContain('quantum');
  });

  it('keeps only reached milestones with an event as pending events', () => {
    const state = { ...richState(), milestones: ['quantumVacuum', 'lastScattering'] as const };
    const raw = viaJson(
      encodeSave(
        {
          state: state as GameState,
          pendingEvents: ['lastScattering', 'quantumVacuum', 'firstWorld'],
        },
        { sequence: 1, savedAt: 1 },
      ),
    );
    expect(decodeSave(raw)!.pendingEvents).toEqual(['lastScattering']);
  });
});

describe('bigBangDone', () => {
  it('round-trips bigBangDone', () => {
    const loaded = decodeSave(rawSave(createInitialState()))!;
    expect(loaded.state.bigBangDone).toBe(false);
  });

  it('repairs a missing bigBangDone as done, and rejects a non-boolean', () => {
    const env = rawSave(makeState());
    delete env.state.bigBangDone;
    expect(decodeSave(env)!.state.bigBangDone).toBe(true);
    env.state.bigBangDone = 'yes';
    expect(decodeSave(env)).toBeNull();
  });
});

describe('discoveredArchetypes', () => {
  it('round-trips discovered archetypes and drops unknown ids', () => {
    const s = makeState({ prestige: { discoveredArchetypes: ['fiery', 'luminous'] } });
    const env = rawSave(s);
    expect(decodeSave(env)!.state.prestige.discoveredArchetypes).toEqual(['fiery', 'luminous']);
    env.state.prestige.discoveredArchetypes = ['fiery', 'nope'];
    expect(decodeSave(env)!.state.prestige.discoveredArchetypes).toEqual(['fiery']);
  });
});

describe('tieredLevels', () => {
  it('round-trips tiered levels and rejects out-of-range ones', () => {
    const s = makeState({ prestige: { tieredLevels: { stellarForge: 3 } } });
    const env = rawSave(s);
    expect(decodeSave(env)!.state.prestige.tieredLevels.stellarForge).toBe(3);
    // Un nivel de más (el contenido se recalibró) se recorta al último; lo inválido descarta.
    env.state.prestige.tieredLevels.stellarForge = 99;
    expect(decodeSave(env)!.state.prestige.tieredLevels.stellarForge).toBe(
      TIERED_UPGRADES.stellarForge.tiers.length,
    );
    env.state.prestige.tieredLevels.stellarForge = -1;
    expect(decodeSave(env)).toBeNull();
    env.state.prestige.tieredLevels.stellarForge = 1.5;
    expect(decodeSave(env)).toBeNull();
    env.state.prestige.tieredLevels.stellarForge = 3;
    delete env.state.prestige.tieredLevels;
    expect(decodeSave(env)!.state.prestige.tieredLevels.stellarForge).toBe(0);
  });
});

describe('lastBurstAt', () => {
  it('round-trips the last burst; repairs one in the future as null', () => {
    const s = redHotBurst(makeState({ generators: { fluctuation: 5 } }));
    const env = rawSave(s);
    expect(decodeSave(env)!.state.stats.lastBurstAt).toBe(s.stats.lastBurstAt);
    env.state.stats.lastBurstAt = 1e12;
    expect(decodeSave(env)!.state.stats.lastBurstAt).toBeNull();
    env.state.stats.lastBurstAt = 'x';
    expect(decodeSave(env)).toBeNull();
  });
});

describe('activeArchetype', () => {
  it('round-trips the fixed archetype, even if the constants no longer form it', () => {
    const s = makeState({ prestige: { activeArchetype: 'extreme' } });
    expect(decodeSave(rawSave(s))!.state.prestige.activeArchetype).toBe('extreme');
  });

  it('repairs a missing or unknown one from the active constants', () => {
    const s = makeState({
      prestige: {
        unlockedConstants: ['gravity', 'fineStructure'],
        constants: {
          active: constantLevels({ gravity: 2, fineStructure: 2 }),
          pending: constantLevels(),
        },
      },
    });
    const env = rawSave(s);
    delete env.state.prestige.activeArchetype;
    expect(decodeSave(env)!.state.prestige.activeArchetype).toBe('fiery');
    env.state.prestige.activeArchetype = 'nope';
    expect(decodeSave(env)!.state.prestige.activeArchetype).toBe('fiery');
  });
});

describe('frente 1 fields', () => {
  const roundTrip = (state: GameState) =>
    decodeSave(
      JSON.parse(
        JSON.stringify(encodeSave({ state, pendingEvents: [] }, { sequence: 1, savedAt: 1 })),
      ),
    );

  it('round-trips the visible phenomena, the counters and the autobuy preference', () => {
    const s = makeState({
      prestige: { phenomenaCaught: { nucleosynthesis: 4 }, autobuyOff: ['quantum'] },
    });
    const busy: GameState = {
      ...s,
      stats: {
        ...s.stats,
        playTimeSeconds: 50,
        phenomena: [
          { era: 'quantum' as const, appearedAt: 41, n: 1, slot: 2, echo: false },
          { era: 'quantum' as const, appearedAt: 45, n: 2, slot: 0, echo: false },
          { era: 'quantum' as const, appearedAt: 49, n: 3, slot: 3, echo: false },
        ],
        nextPhenomenonAt: 70,
        phenomenaSeen: 3,
      },
    };
    const loaded = roundTrip(busy)!;
    expect(loaded.state.stats.phenomena).toEqual(busy.stats.phenomena);
    expect(loaded.state.stats.nextPhenomenonAt).toBe(70);
    expect(loaded.state.stats.phenomenaSeen).toBe(3);
    expect(loaded.state.prestige.phenomenaCaught.nucleosynthesis).toBe(4);
    expect(loaded.state.prestige.autobuyOff).toEqual(['quantum']);
  });

  it('loading a save does not turn autobuy back on for an owned autobuy upgrade', () => {
    const upgrade = UPGRADE_IDS.find(
      (id) => UPGRADES[id].effect.type === 'autobuy' && UPGRADES[id].era === 'quantum',
    )!;
    const s = makeState({ upgrades: [upgrade], prestige: { autobuyOff: ['quantum'] } });
    expect(roundTrip(s)!.state.prestige.autobuyOff).toEqual(['quantum']);
  });

  it('repairs phenomena that make no sense instead of dropping the save', () => {
    const env = JSON.parse(
      JSON.stringify(
        encodeSave({ state: makeState(), pendingEvents: [] }, { sequence: 1, savedAt: 1 }),
      ),
    );
    env.state.stats.phenomena = [{ era: 'nope', appearedAt: 1, n: 1, slot: 0, echo: false }];
    env.state.stats.nextPhenomenonAt = 'soon';
    env.state.stats.phenomenaSeen = -2;
    const loaded = decodeSave(env)!;
    expect(loaded).not.toBeNull();
    expect(loaded.state.stats.phenomena).toEqual([]);
    expect(loaded.state.stats.nextPhenomenonAt).toBeNull();
    expect(loaded.state.stats.phenomenaSeen).toBe(0);
  });

  describe('visible phenomena with corrupt data', () => {
    const good = { era: 'quantum', appearedAt: 40, n: 1, slot: 0, echo: false };
    const load = (phenomena: unknown, extra: Record<string, unknown> = {}) => {
      const env = JSON.parse(
        JSON.stringify(
          encodeSave(
            {
              state: withStats(makeState(), { playTimeSeconds: 50, phenomenaSeen: 5 }),
              pendingEvents: [],
            },
            { sequence: 1, savedAt: 1 },
          ),
        ),
      );
      env.state.stats.phenomena = phenomena;
      Object.assign(env.state.stats, extra);
      const loaded = decodeSave(env);
      expect(loaded).not.toBeNull();
      return loaded!.state.stats.phenomena;
    };

    it('keeps each good element and drops each bad one separately', () => {
      expect(
        load([
          good,
          { ...good, n: 2, slot: 9 },
          { ...good, n: 2.5, slot: 1 },
          { ...good, n: 0, slot: 1 },
          { ...good, n: 6, slot: 1 },
          { ...good, n: 2, slot: 1, appearedAt: 51 },
          { ...good, n: 2, slot: 1, appearedAt: -3 },
          { ...good, n: 2, slot: 1, appearedAt: 'x' },
          { ...good, n: 2, slot: 1, era: 'stellarr' },
          null,
          7,
          'three',
          { ...good, n: 3, slot: 2 },
        ]),
      ).toEqual([good, { ...good, n: 3, slot: 2 }]);
    });

    it('drops a repeated n or a repeated quadrant, and what exceeds maxVisible', () => {
      expect(load([good, { ...good, slot: 1 }])).toEqual([good]);
      expect(load([good, { ...good, n: 2 }])).toEqual([good]);
      const four = [0, 1, 2, 3].map((i) => ({ ...good, n: i + 1, slot: i }));
      expect(load(four)).toEqual(four.slice(0, PHENOMENON.maxVisible));
    });

    it('a phenomenaSeen too big to count on loads as 0', () => {
      const env = JSON.parse(
        JSON.stringify(
          encodeSave({ state: makeState(), pendingEvents: [] }, { sequence: 1, savedAt: 1 }),
        ),
      );
      for (const huge of [2 ** 53, Number.MAX_SAFE_INTEGER, 1e300, 2 ** 52 + 1]) {
        env.state.stats.phenomenaSeen = huge;
        const loaded = decodeSave(env)!;
        expect(loaded.state.stats.phenomenaSeen).toBe(0);
        expect(isStateValid(loaded.state)).toBe(true);
      }
      env.state.stats.phenomenaSeen = 12345;
      expect(decodeSave(env)!.state.stats.phenomenaSeen).toBe(12345);
    });

    it('a missing or non-array list loads as none', () => {
      expect(load(undefined)).toEqual([]);
      expect(load('many')).toEqual([]);
      expect(load({ 0: good })).toEqual([]);
    });

    it('a save with the old single `phenomenon` field loads with the progress intact', () => {
      const env = JSON.parse(
        JSON.stringify(
          encodeSave(
            {
              state: makeState({
                generators: { fluctuation: 12 },
                upgrades: ['quantumFoamBursts'],
              }),
              pendingEvents: [],
            },
            { sequence: 1, savedAt: 1 },
          ),
        ),
      );
      delete env.state.stats.phenomena;
      env.state.stats.phenomenon = { era: 'quantum', appearedAt: 0 };
      const loaded = decodeSave(env)!;
      expect(loaded).not.toBeNull();
      expect(loaded.state.stats.phenomena).toEqual([]);
      expect(loaded.state.generators.fluctuation.toNumber()).toBe(12);
      expect(loaded.state.upgrades).toEqual(['quantumFoamBursts']);
      expect(isStateValid(loaded.state)).toBe(true);
      expect('phenomenon' in loaded.state.stats).toBe(false);
    });
  });

  it('drops the slot when a lifetime counter is corrupt', () => {
    const env = JSON.parse(
      JSON.stringify(
        encodeSave({ state: makeState(), pendingEvents: [] }, { sequence: 1, savedAt: 1 }),
      ),
    );
    env.state.prestige.phenomenaCaught.quantum = 'many';
    expect(decodeSave(env)).toBeNull();
  });

  it('keeps the known, unique eras of autobuyOff without dropping the slot', () => {
    const env = JSON.parse(
      JSON.stringify(
        encodeSave({ state: makeState(), pendingEvents: [] }, { sequence: 1, savedAt: 1 }),
      ),
    );
    env.state.prestige.autobuyOff = ['nope', 'quantum', 'quantum'];
    const loaded = decodeSave(env);
    expect(loaded).not.toBeNull();
    expect(loaded!.state.prestige.autobuyOff).toEqual(['quantum']);
  });
});

describe('furthestEra', () => {
  it('round-trips, and loads as 0 when missing or out of range', () => {
    const state = makeState({ prestige: { furthestEra: 4, crunches: 1 } });
    expect(decodeSave(rawSave(state))!.state.prestige.furthestEra).toBe(4);
    for (const bad of [undefined, null, -1, 2.5, '4', 99]) {
      const envelope = rawSave(state);
      envelope.state.prestige.furthestEra = bad;
      const loaded = decodeSave(envelope);
      expect(loaded).not.toBeNull();
      expect(loaded!.state.prestige.furthestEra).toBe(0);
      expect(loaded!.state.prestige.crunches).toBe(1);
    }
  });
});

describe('mechanics of the new eras', () => {
  const played = withStats(makeState({ era: 'livingEarth' }), {
    playTimeSeconds: 1000,
    merges: 3,
    orbit: 'outer',
    orbitMovedAt: 950,
    pressureSeconds: 120,
    copySeconds: 300.5,
  });

  it('round-trip', () => {
    expect(decodeSave(rawSave(played))!.state.stats).toEqual(played.stats);
  });

  it('missing, invalid or out of range, each one goes back to its default on its own', () => {
    const initial = createInitialState().stats;
    const bad = {
      merges: [undefined, null, -1, 1.5, '3'],
      orbit: [undefined, null, 'middle', 2],
      orbitMovedAt: [undefined, 'x', -5, 1001],
      pressureSeconds: [undefined, null, -1, '9'],
      copySeconds: [undefined, null, -1, '9'],
    };
    for (const key of Object.keys(bad) as (keyof typeof bad)[]) {
      for (const value of bad[key]) {
        const raw = rawSave(played);
        raw.state.stats[key] = value;
        const loaded = decodeSave(raw);
        expect(loaded).not.toBeNull();
        expect(loaded!.state.stats).toEqual({ ...played.stats, [key]: initial[key] });
      }
    }
  });

  it('trims a clock above its limit to the limit', () => {
    for (const key of ['pressureSeconds', 'copySeconds'] as const) {
      const raw = rawSave(played);
      raw.state.stats[key] = MECHANIC_CLOCK_LIMITS[key] + 1;
      expect(decodeSave(raw)!.state.stats[key]).toBe(MECHANIC_CLOCK_LIMITS[key]);
    }
  });
});

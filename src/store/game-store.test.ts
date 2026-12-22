import {
  D,
  ERAS,
  GENERATORS_BY_ERA,
  PROJECTS,
  TAP_BASE_BY_ERA,
  canBuyGenerator,
  constantLevels,
  createInitialState,
  singularityGain,
  type GameState,
} from '@/engine';
import { eraResources, gateUpgrades, makeState } from '@/engine/testing';
import { resetGameStore, useGameStore, type Notice } from './game-store';
import { liveEffects } from '@/visuals/live-effects';
import { setLiveHandler, type LiveChange } from './live-handler';
import { reportError } from './report';
import { resetUiStore, useUiStore } from './ui-store';

jest.mock('./report', () => ({ reportError: jest.fn() }));

beforeEach(() => {
  resetGameStore(makeState());
  resetUiStore();
  jest.mocked(reportError).mockClear();
});

function brokenState() {
  const base = makeState({ generators: { fluctuation: 1 } });
  return { ...base, resources: { ...base.resources, energy: D(NaN) } };
}

describe('game store', () => {
  it('tap adds energy', () => {
    useGameStore.getState().tap();
    expect(useGameStore.getState().game.resources.energy.toNumber()).toBe(
      Number(TAP_BASE_BY_ERA.quantum),
    );
  });

  it('buyGenerator delegates to the engine', () => {
    resetGameStore(makeState({ resources: { energy: 40 } }));
    useGameStore.getState().buyGenerator('fluctuation');
    expect(useGameStore.getState().game.generators.fluctuation.toNumber()).toBe(1);
  });

  it('invalid actions do not notify subscribers', () => {
    const listener = jest.fn();
    const unsubscribe = useGameStore.subscribe(listener);
    useGameStore.getState().buyGenerator('fluctuation');
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('advance runs the tick', () => {
    resetGameStore(makeState({ generators: { fluctuation: 2 } }));
    useGameStore.getState().advance(1);
    expect(useGameStore.getState().game.resources.energy.toNumber()).toBeCloseTo(2);
  });

  it('advance reports and keeps the state when the tick is discarded', () => {
    const broken = brokenState();
    resetGameStore(broken);
    useGameStore.getState().advance(1);
    expect(useGameStore.getState().game).toBe(broken);
    expect(reportError).toHaveBeenCalledTimes(1);
  });

  it('reports a discarded streak only once', () => {
    resetGameStore(brokenState());
    useGameStore.getState().advance(1);
    useGameStore.getState().advance(1);
    expect(reportError).toHaveBeenCalledTimes(1);
  });

  it('reports again after a valid tick breaks the streak', () => {
    resetGameStore(brokenState());
    useGameStore.getState().advance(1);
    useGameStore.setState({ game: makeState({ generators: { fluctuation: 1 } }) });
    useGameStore.getState().advance(1);
    useGameStore.setState({ game: brokenState() });
    useGameStore.getState().advance(1);
    expect(reportError).toHaveBeenCalledTimes(2);
  });

  it('advance(0) does not notify subscribers', () => {
    resetGameStore(makeState({ generators: { fluctuation: 2 } }));
    const listener = jest.fn();
    const unsubscribe = useGameStore.subscribe(listener);
    useGameStore.getState().advance(0);
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('advance(0) on a broken state does not reset the streak', () => {
    resetGameStore(brokenState());
    useGameStore.getState().advance(1);
    useGameStore.getState().advance(0);
    useGameStore.getState().advance(1);
    expect(reportError).toHaveBeenCalledTimes(1);
  });

  it('resetGameStore clears the streak flag', () => {
    resetGameStore(brokenState());
    useGameStore.getState().advance(1);
    resetGameStore(brokenState());
    useGameStore.getState().advance(1);
    expect(reportError).toHaveBeenCalledTimes(2);
  });

  it('resetGameStore defaults to a fresh state', () => {
    useGameStore.getState().tap();
    resetGameStore();
    expect(
      useGameStore.getState().game.resources.energy.eq(createInitialState().resources.energy),
    ).toBe(true);
  });
});

describe('prestige', () => {
  it('bigCrunch resets the universe, queues a crunch notice and follows the newest era', () => {
    resetGameStore(
      makeState({
        era: 'stellar',
        resources: eraResources('stellar'),
        starsProduced: 10_000,
        generators: { dwarfGalaxy: 1 },
      }),
    );
    useUiStore.getState().selectEra('stellar');
    const gain = singularityGain(useGameStore.getState().game);
    useGameStore.getState().bigCrunch();
    const { game, notices } = useGameStore.getState();
    expect(game.prestige.crunches).toBe(1);
    expect(game.bigBangDone).toBe(false);
    expect(game.unlocked.eras).toEqual([]);
    expect(notices).toEqual([
      { kind: 'crunch', gain, crunch: 1 },
      { kind: 'milestone', id: 'cyclicUniverse' },
    ]);
    expect(gain.eq(game.prestige.singularities)).toBe(true);
    expect(useUiStore.getState().selectedEra).toBeNull();
  });

  it('bigCrunch leaves the universe waiting for the Big Bang; igniteBigBang starts it', () => {
    resetGameStore(
      makeState({ era: 'stellar', starsProduced: 10_000, generators: { dwarfGalaxy: 1 } }),
    );
    useGameStore.getState().bigCrunch();
    expect(useGameStore.getState().game.bigBangDone).toBe(false);
    useGameStore.getState().igniteBigBang();
    expect(useGameStore.getState().game.bigBangDone).toBe(true);
    expect(useGameStore.getState().game.unlocked.eras).toEqual(['quantum']);
    const before = useGameStore.getState().game;
    useGameStore.getState().igniteBigBang();
    expect(useGameStore.getState().game).toBe(before);
  });

  it('bigCrunch drops the offline summaries of the collapsed universe', () => {
    const milestone: Notice = { kind: 'milestone', id: 'firstLife' };
    const offline: Notice = {
      kind: 'offline',
      summary: {
        seconds: 3600,
        absentSeconds: 3600,
        efficiency: D(0.5),
        gains: {},
        generatorsBought: {},
        eras: [],
        milestones: [],
      },
    };
    resetGameStore(makeState({ starsProduced: 10_000, generators: { dwarfGalaxy: 1 } }), [
      milestone,
      offline,
    ]);
    useGameStore.getState().bigCrunch();
    // El primer crunch consigue además la entrada `cyclicUniverse` del diario.
    expect(useGameStore.getState().notices).toEqual([
      milestone,
      expect.objectContaining({ kind: 'crunch' }),
      { kind: 'milestone', id: 'cyclicUniverse' },
    ]);
  });

  it('bigCrunch without stars does not notify subscribers', () => {
    const listener = jest.fn();
    const unsubscribe = useGameStore.subscribe(listener);
    useGameStore.getState().bigCrunch();
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('prestige actions delegate to the engine', () => {
    resetGameStore(makeState({ prestige: { singularities: D(1e6) } }));
    const store = useGameStore.getState();
    store.unlockConstant('gravity');
    useGameStore.getState().setPendingConstant('gravity', 2);
    useGameStore.getState().buyPermanentUpgrade('quantumFoam');
    const { prestige } = useGameStore.getState().game;
    expect(prestige.unlockedConstants).toEqual(['gravity']);
    expect(prestige.constants.pending).toEqual(constantLevels({ gravity: 2 }));
    expect(prestige.permanentUpgrades).toEqual(['quantumFoam']);
  });
});

describe('era mechanics', () => {
  it('merges, moves the orbit and releases the pressure through the engine', () => {
    const s = makeState({
      era: 'planet',
      upgrades: ['galacticCannibalism', 'jupiterMigration', 'plateTectonics'],
      generators: { dwarfGalaxy: 20 },
    });
    resetGameStore({ ...s, stats: { ...s.stats, pressureSeconds: 240 } });
    const store = useGameStore.getState();
    store.mergeGenerators();
    store.moveOrbit('outer');
    store.releasePressure();
    const { stats } = useGameStore.getState().game;
    expect(stats.merges).toBe(1);
    expect(stats.orbit).toBe('outer');
    expect(stats.pressureSeconds).toBe(0);
  });

  it('keeps the same state when an action is not available', () => {
    resetGameStore(makeState({ era: 'planet' }));
    const before = useGameStore.getState().game;
    useGameStore.getState().mergeGenerators();
    useGameStore.getState().moveOrbit('outer');
    useGameStore.getState().releasePressure();
    expect(useGameStore.getState().game).toBe(before);
  });
});

describe('notices', () => {
  it('a milestone reached by an action queues one notice', () => {
    resetGameStore(makeState({ resources: { energy: 40 } }));
    useGameStore.getState().buyGenerator('fluctuation');
    expect(useGameStore.getState().notices).toEqual([{ kind: 'milestone', id: 'quantumVacuum' }]);
  });

  /** Con tantos generadores el hito ya está: se saca para que lo alcance el primer tick. */
  const beforeHadron = () => {
    const base = makeState({
      generators: { confinement: 4000 },
      upgrades: gateUpgrades('quantum'),
    });
    return { ...base, milestones: base.milestones.filter((m) => m !== 'firstHadron') };
  };

  /** Un tick que alcanza un hito y después la compra de la era: tres avisos, en orden. */
  function threeNotices() {
    resetGameStore(beforeHadron());
    useGameStore.getState().advance(1);
    useGameStore.getState().buyEra('nucleosynthesis');
  }

  it('a tick queues milestones in order, without repeating', () => {
    resetGameStore(beforeHadron());
    useGameStore.getState().advance(1);
    const expected = [{ kind: 'milestone', id: 'firstHadron' }];
    expect(useGameStore.getState().notices).toEqual(expected);
    useGameStore.getState().advance(1);
    expect(useGameStore.getState().notices).toEqual(expected);
  });

  it('a bought era queues the era first, then its milestones', () => {
    threeNotices();
    expect(useGameStore.getState().notices).toEqual([
      { kind: 'milestone', id: 'firstHadron' },
      { kind: 'era', id: 'nucleosynthesis' },
      { kind: 'milestone', id: 'firstThreeMinutes' },
    ]);
  });

  it('a new era makes the UI follow the newest era again', () => {
    useUiStore.getState().selectEra('quantum');
    resetGameStore(
      makeState({
        resources: eraResources('nucleosynthesis'),
        upgrades: gateUpgrades('quantum'),
      }),
    );
    useGameStore.getState().buyEra('nucleosynthesis');
    expect(useUiStore.getState().selectedEra).toBeNull();
  });

  it('buyEra delegates to the engine and ignores what it cannot afford', () => {
    resetGameStore(makeState());
    const before = useGameStore.getState().game;
    useGameStore.getState().buyEra('nucleosynthesis');
    expect(useGameStore.getState().game).toBe(before);
    resetGameStore(
      makeState({
        resources: eraResources('nucleosynthesis'),
        upgrades: gateUpgrades('quantum'),
      }),
    );
    useGameStore.getState().buyEra('nucleosynthesis');
    expect(useGameStore.getState().game.unlocked.eras).toEqual(['quantum', 'nucleosynthesis']);
  });

  it('a milestone without a new era keeps the selected era', () => {
    useUiStore.getState().selectEra('quantum');
    resetGameStore(makeState({ resources: { energy: 40 } }));
    useGameStore.getState().buyGenerator('fluctuation');
    expect(useGameStore.getState().notices).toEqual([{ kind: 'milestone', id: 'quantumVacuum' }]);
    expect(useUiStore.getState().selectedEra).toBe('quantum');
  });

  it('dismissNotice removes the first notice', () => {
    threeNotices();
    useGameStore.getState().dismissNotice(useGameStore.getState().notices[0]);
    expect(useGameStore.getState().notices[0]).toEqual({ kind: 'era', id: 'nucleosynthesis' });
  });

  it('dismissing the same notice twice does not drop the next one', () => {
    threeNotices();
    const first = useGameStore.getState().notices[0];
    useGameStore.getState().dismissNotice(first);
    useGameStore.getState().dismissNotice(first);
    expect(useGameStore.getState().notices).toHaveLength(2);
  });

  it('dismissNotice with no notices does not notify subscribers', () => {
    const listener = jest.fn();
    const unsubscribe = useGameStore.subscribe(listener);
    useGameStore.getState().dismissNotice({ kind: 'era', id: 'quantum' });
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('resetGameStore clears the notices', () => {
    resetGameStore(makeState({ resources: { energy: 40 } }));
    useGameStore.getState().buyGenerator('fluctuation');
    resetGameStore();
    expect(useGameStore.getState().notices).toEqual([]);
  });

  it('bigCrunch keeps pending milestones, drops stale era notices and appends the crunch', () => {
    resetGameStore(
      makeState({
        era: 'stellar',
        resources: eraResources('stellar'),
        starsProduced: 10_000,
        generators: { dwarfGalaxy: 1 },
      }),
    );
    const milestone: Notice = { kind: 'milestone', id: 'quantumVacuum' };
    useGameStore.setState({ notices: [{ kind: 'era', id: 'stellar' }, milestone] });
    useGameStore.getState().bigCrunch();
    const { notices, game } = useGameStore.getState();
    expect(notices).toHaveLength(3);
    expect(notices[0]).toBe(milestone);
    expect(notices[1]).toMatchObject({ kind: 'crunch', crunch: 1 });
    expect(notices[2]).toEqual({ kind: 'milestone', id: 'cyclicUniverse' });
    expect(game.prestige.crunches).toBe(1);
  });

  it('after a crunch, unlocking the next era queues its notice again', () => {
    resetGameStore(
      makeState({
        era: 'stellar',
        resources: eraResources('stellar'),
        starsProduced: 10_000,
        generators: { dwarfGalaxy: 1 },
      }),
    );
    useGameStore.getState().bigCrunch();
    useGameStore.setState({ notices: [] });
    useGameStore.setState({
      game: makeState({
        resources: eraResources('nucleosynthesis'),
        upgrades: gateUpgrades('quantum'),
      }),
    });
    useGameStore.getState().buyEra('nucleosynthesis');
    expect(useGameStore.getState().notices[0]).toEqual({ kind: 'era', id: 'nucleosynthesis' });
  });

  it('an invalid bigCrunch keeps the selected era', () => {
    resetGameStore(makeState({ era: 'stellar', resources: eraResources('stellar') }));
    useUiStore.getState().selectEra('quantum');
    useGameStore.getState().bigCrunch();
    expect(useUiStore.getState().selectedEra).toBe('quantum');
  });

  it('an invalid prestige action changes nothing and queues nothing', () => {
    resetGameStore(makeState({ era: 'stellar', resources: eraResources('stellar') }));
    const before = useGameStore.getState().game;
    const listener = jest.fn();
    const unsubscribe = useGameStore.subscribe(listener);
    useGameStore.getState().bigCrunch();
    useGameStore.getState().unlockConstant('fineStructure');
    useGameStore.getState().buyPermanentUpgrade('quantumFoam');
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
    expect(useGameStore.getState().game).toBe(before);
    expect(useGameStore.getState().notices).toEqual([]);
  });

  it('buyProject delegates to the engine', () => {
    resetGameStore(
      makeState({
        era: 'planet',
        resources: { ...eraResources('planet'), rock: PROJECTS.rockyPlanet.cost.amount },
      }),
    );
    useGameStore.getState().buyProject('rockyPlanet');
    expect(useGameStore.getState().game.projects).toEqual(['rockyPlanet']);
  });
});

describe('applyOffline', () => {
  it('credits offline production and queues the summary', () => {
    resetGameStore(makeState({ generators: { fluctuation: 10 } }));
    useGameStore.getState().applyOffline(3600);
    const { game, notices } = useGameStore.getState();
    expect(game.resources.energy.gt(0)).toBe(true);
    expect(notices[0]).toMatchObject({ kind: 'offline' });
  });

  it('does nothing for a non-positive absence', () => {
    const s = makeState({ generators: { fluctuation: 10 } });
    resetGameStore(s);
    const listener = jest.fn();
    const unsubscribe = useGameStore.subscribe(listener);
    useGameStore.getState().applyOffline(-10);
    expect(useGameStore.getState().game).toBe(s);
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('reports a discarded offline tick', () => {
    resetGameStore(brokenState());
    useGameStore.getState().applyOffline(100);
    expect(reportError).toHaveBeenCalledWith('Discarded offline progress', { seconds: 100 });
  });

  it('merges consecutive offline notices into one', () => {
    resetGameStore(makeState({ generators: { fluctuation: 10 } }));
    useGameStore.getState().applyOffline(3600);
    const first = useGameStore.getState().notices[0];
    useGameStore.getState().applyOffline(1800);
    const { notices } = useGameStore.getState();
    expect(notices.filter((n) => n.kind === 'offline')).toHaveLength(1);
    const merged = notices[0];
    if (first.kind !== 'offline' || merged.kind !== 'offline') throw new Error('expected offline');
    expect(merged.summary.seconds).toBe(5400);
    expect(merged.summary.absentSeconds).toBe(5400);
    expect(merged.summary.gains.energy?.gt(first.summary.gains.energy ?? 0)).toBe(true);
  });

  it('does not touch a different notice when merging offline summaries', () => {
    resetGameStore(makeState({ generators: { fluctuation: 10 } }), [
      { kind: 'saveCorrupted' },
      { kind: 'era', id: 'quantum' },
    ]);
    useGameStore.getState().applyOffline(3600);
    useGameStore.getState().applyOffline(3600);
    const kinds = useGameStore.getState().notices.map((n) => n.kind);
    expect(kinds.filter((k) => k === 'offline')).toHaveLength(1);
    expect(kinds.slice(0, 2)).toEqual(['saveCorrupted', 'era']);
  });

  it('does not change the selected era: eras are not opened while away', () => {
    useUiStore.getState().selectEra('quantum');
    resetGameStore(makeState({ generators: { confinement: 1e9 } }));
    useGameStore.getState().applyOffline(3600);
    expect(useGameStore.getState().game.unlocked.eras).toEqual(['quantum']);
    expect(useUiStore.getState().selectedEra).toBe('quantum');
  });
});

it('resetGameStore can restore queued notices', () => {
  resetGameStore(createInitialState(), [{ kind: 'saveCorrupted' }]);
  expect(useGameStore.getState().notices).toEqual([{ kind: 'saveCorrupted' }]);
});

/**
 * Comprar la era Nucleosíntesis dispara la era y dos hitos (firstHadron se saca de la lista a
 * mano para que lo alcance esta misma compra).
 */
const onTheEdge = () => {
  const base = makeState({
    resources: { hadron: Number(ERAS.nucleosynthesis.cost!.amount) + 1 },
    generators: { confinement: 25 },
    upgrades: gateUpgrades('quantum'),
  });
  return { ...base, milestones: base.milestones.filter((m) => m !== 'firstHadron') };
};

describe('igniting the Big Bang', () => {
  afterEach(() => setLiveHandler(null));
  const waiting = () => {
    resetGameStore(makeState({ bigBangDone: false }));
    useGameStore.setState({ notices: [] });
  };

  it('does not queue the first era notice without a live handler', () => {
    waiting();
    useGameStore.getState().igniteBigBang();
    expect(useGameStore.getState().game.unlocked.eras).toEqual(['quantum']);
    expect(useGameStore.getState().notices).toEqual([]);
  });

  it('does not queue it when the live handler does not handle it either', () => {
    waiting();
    setLiveHandler(() => ({ eras: [], milestones: [] }));
    useGameStore.getState().igniteBigBang();
    expect(useGameStore.getState().notices).toEqual([]);
  });
});

describe('live handler', () => {
  afterEach(() => setLiveHandler(null));

  it('runs before the new state is stored', () => {
    let seen: GameState | null = null;
    setLiveHandler((change) => {
      seen = useGameStore.getState().game;
      expect(change.prev).toBe(seen);
      expect(change.crunch).toBe(false);
      return { eras: [], milestones: [] };
    });
    useGameStore.getState().tap();
    expect(seen).not.toBeNull();
    expect(useGameStore.getState().game).not.toBe(seen);
  });

  it('does not queue what it handled, and the UI still follows the new era', () => {
    useUiStore.getState().selectEra('quantum');
    resetGameStore(onTheEdge());
    setLiveHandler((change: LiveChange) => ({
      eras: change.events.eras,
      milestones: change.events.milestones.filter((id) => id === 'firstHadron'),
    }));
    useGameStore.getState().buyEra('nucleosynthesis');
    expect(useGameStore.getState().notices).toEqual([
      { kind: 'milestone', id: 'firstThreeMinutes' },
    ]);
    expect(useUiStore.getState().selectedEra).toBeNull();
  });

  it('is not called for offline progress', () => {
    resetGameStore(onTheEdge());
    const handler = jest.fn(() => ({ eras: [], milestones: [] }));
    setLiveHandler(handler);
    useGameStore.getState().applyOffline(3600);
    expect(handler).not.toHaveBeenCalled();
  });

  it('a failing handler is reported and the notices are queued as usual', () => {
    resetGameStore(onTheEdge());
    setLiveHandler(() => {
      throw new Error('boom');
    });
    useGameStore.getState().buyEra('nucleosynthesis');
    expect(useGameStore.getState().notices).toHaveLength(3);
    expect(reportError).toHaveBeenCalledWith('live handler failed', expect.anything());
  });

  it('the crunch calls it with crunch: true', () => {
    resetGameStore(
      makeState({
        era: 'stellar',
        resources: eraResources('stellar'),
        starsProduced: 10_000,
        generators: { dwarfGalaxy: 1 },
      }),
    );
    const handler = jest.fn(() => ({ eras: [], milestones: [] }));
    setLiveHandler(handler);
    useGameStore.getState().bigCrunch();
    expect(handler).toHaveBeenCalledWith(expect.objectContaining({ crunch: true }));
  });

  it('a failing handler does not break the crunch', () => {
    resetGameStore(
      makeState({
        era: 'stellar',
        resources: eraResources('stellar'),
        starsProduced: 10_000,
        generators: { dwarfGalaxy: 1 },
      }),
    );
    setLiveHandler(() => {
      throw new Error('boom');
    });
    useGameStore.getState().bigCrunch();
    expect(useGameStore.getState().game.prestige.crunches).toBe(1);
  });

  it('the crunch handler sees the state from before the set', () => {
    const before = makeState({
      era: 'stellar',
      resources: eraResources('stellar'),
      starsProduced: 10_000,
      generators: { dwarfGalaxy: 1 },
    });
    resetGameStore(before);
    let seen: LiveChange | null = null;
    setLiveHandler((change) => {
      seen = change;
      expect(useGameStore.getState().game).toBe(before);
      return { eras: [], milestones: [] };
    });
    useGameStore.getState().bigCrunch();
    expect(seen!.prev).toBe(before);
    expect(seen!.next).toBe(useGameStore.getState().game);
    expect(useGameStore.getState().game).not.toBe(before);
  });

  it('the modal of the Earth is still queued when the animation titles firstWorld', () => {
    resetGameStore(
      makeState({
        era: 'planet',
        resources: { ...eraResources('planet'), rock: PROJECTS.rockyPlanet.cost.amount },
      }),
    );
    setLiveHandler((change) => liveEffects(change, false).handled);
    useGameStore.getState().buyProject('rockyPlanet');
    expect(useGameStore.getState().notices).toContainEqual({
      kind: 'milestone',
      id: 'firstWorld',
    });
  });
});

describe('frente 1 actions', () => {
  afterEach(() => setLiveHandler(null));

  it('advance runs the autobuy before the tick and tells the live handler', () => {
    const changes: LiveChange[] = [];
    setLiveHandler((change) => {
      changes.push(change);
      return { eras: [], milestones: [] };
    });
    resetGameStore(
      makeState({
        upgrades: ['selfSustainingVacuum'],
        resources: { energy: 1e6 },
        generators: { fluctuation: 10 },
      }),
    );
    useGameStore.getState().advance(0.1);
    const game = useGameStore.getState().game;
    expect(game.generators.fluctuation.gt(10)).toBe(true);
    for (const id of GENERATORS_BY_ERA.quantum) expect(canBuyGenerator(game, id)).toBe(false);
    expect(changes.at(-1)?.autobuy).toBe(true);
  });

  it('advance does not flag autobuy when nothing was bought', () => {
    const changes: LiveChange[] = [];
    setLiveHandler((change) => {
      changes.push(change);
      return { eras: [], milestones: [] };
    });
    resetGameStore(makeState({ generators: { fluctuation: 2 } }));
    useGameStore.getState().advance(1);
    expect(changes.at(-1)?.autobuy).toBe(false);
  });

  it('buyGeneratorMany, setAutobuy and catchPhenomenon go through the engine', () => {
    resetGameStore(makeState({ resources: { energy: 1e6 } }));
    useGameStore.getState().buyGeneratorMany('fluctuation', 10);
    expect(useGameStore.getState().game.generators.fluctuation.toNumber()).toBe(10);
    useGameStore.getState().setAutobuy('quantum', false);
    expect(useGameStore.getState().game.prestige.autobuyOff).toEqual(['quantum']);
    const before = useGameStore.getState().game;
    useGameStore.getState().catchPhenomenon(1);
    // Sin fenómeno visible no cambia nada (misma referencia).
    expect(useGameStore.getState().game).toBe(before);
  });

  it('catchPhenomenon pays the reward and counts the catch', () => {
    resetGameStore({
      ...makeState({ resources: { energy: 10 }, generators: { fluctuation: 10 } }),
      stats: {
        ...makeState().stats,
        phenomena: [
          { era: 'quantum', appearedAt: 0, n: 1, slot: 0, echo: false },
          { era: 'quantum', appearedAt: 0, n: 2, slot: 3, echo: false },
        ],
        phenomenaSeen: 2,
      },
    });
    const before = useGameStore.getState().game;
    useGameStore.getState().catchPhenomenon(2);
    const game = useGameStore.getState().game;
    expect(game.resources.energy.gt(before.resources.energy)).toBe(true);
    expect(game.prestige.phenomenaCaught.quantum).toBe(1);
    // Cazó el 2; el 1 sigue a la vista.
    expect(game.stats.phenomena.map((p) => p.n)).toEqual([1]);
  });

  it('advance respects autobuyOff', () => {
    resetGameStore(
      makeState({
        upgrades: ['selfSustainingVacuum'],
        resources: { energy: 1e6 },
        generators: { fluctuation: 10 },
        prestige: { autobuyOff: ['quantum'] },
      }),
    );
    useGameStore.getState().advance(0.1);
    expect(useGameStore.getState().game.generators.fluctuation.toNumber()).toBe(10);
  });

  it('applyOffline autobuys in chunks (the era autobuy is on)', () => {
    const changes: LiveChange[] = [];
    setLiveHandler((change) => {
      changes.push(change);
      return { eras: [], milestones: [] };
    });
    resetGameStore(
      makeState({
        upgrades: ['selfSustainingVacuum'],
        resources: { energy: 1e6 },
        generators: { fluctuation: 10 },
      }),
    );
    useGameStore.getState().applyOffline(60);
    expect(useGameStore.getState().game.generators.fluctuation.toNumber()).toBeGreaterThan(10);
    expect(changes).toEqual([]);
  });

  it("buyGeneratorMany with 'max' buys everything affordable", () => {
    resetGameStore(makeState({ resources: { energy: 1e6 } }));
    useGameStore.getState().buyGeneratorMany('fluctuation', 'max');
    const game = useGameStore.getState().game;
    expect(game.generators.fluctuation.gt(10)).toBe(true);
    expect(canBuyGenerator(game, 'fluctuation')).toBe(false);
  });
});

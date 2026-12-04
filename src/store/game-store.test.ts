import { D, PROJECTS, createInitialState } from '@/engine';
import { eraResources, makeState } from '@/engine/testing';
import { resetGameStore, useGameStore } from './game-store';
import { reportError } from './report';
import { resetUiStore, useUiStore } from './ui-store';

jest.mock('./report', () => ({ reportError: jest.fn() }));

beforeEach(() => {
  resetGameStore();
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
    expect(useGameStore.getState().game.resources.energy.toNumber()).toBe(1);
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

describe('notices', () => {
  it('a milestone reached by an action queues one notice', () => {
    resetGameStore(makeState({ resources: { energy: 40 } }));
    useGameStore.getState().buyGenerator('fluctuation');
    expect(useGameStore.getState().notices).toEqual([{ kind: 'milestone', id: 'quantumVacuum' }]);
  });

  it('a tick queues new eras first, then milestones in order, without repeating', () => {
    resetGameStore(makeState({ generators: { confinement: 4000 } }));
    useGameStore.getState().advance(1);
    const expected = [
      { kind: 'era', id: 'nucleosynthesis' },
      { kind: 'milestone', id: 'firstHadron' },
      { kind: 'milestone', id: 'firstThreeMinutes' },
    ];
    expect(useGameStore.getState().notices).toEqual(expected);
    useGameStore.getState().advance(1);
    expect(useGameStore.getState().notices).toEqual(expected);
  });

  it('a new era makes the UI follow the newest era again', () => {
    useUiStore.getState().selectEra('quantum');
    resetGameStore(makeState({ generators: { confinement: 4000 } }));
    useGameStore.getState().advance(1);
    expect(useUiStore.getState().selectedEra).toBeNull();
  });

  it('a milestone without a new era keeps the selected era', () => {
    useUiStore.getState().selectEra('quantum');
    resetGameStore(makeState({ resources: { energy: 40 } }));
    useGameStore.getState().buyGenerator('fluctuation');
    expect(useGameStore.getState().notices).toEqual([{ kind: 'milestone', id: 'quantumVacuum' }]);
    expect(useUiStore.getState().selectedEra).toBe('quantum');
  });

  it('dismissNotice removes the first notice', () => {
    resetGameStore(makeState({ generators: { confinement: 4000 } }));
    useGameStore.getState().advance(1);
    useGameStore.getState().dismissNotice(useGameStore.getState().notices[0]);
    expect(useGameStore.getState().notices[0]).toEqual({ kind: 'milestone', id: 'firstHadron' });
  });

  it('dismissing the same notice twice does not drop the next one', () => {
    resetGameStore(makeState({ generators: { confinement: 4000 } }));
    useGameStore.getState().advance(1);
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

  it('buyProject delegates to the engine', () => {
    resetGameStore(
      makeState({
        resources: { ...eraResources('planet'), heavyElement: PROJECTS.rockyPlanet.cost.amount },
        prestige: { permanentUpgrades: ['protoplanetaryDisk'] },
      }),
    );
    useGameStore.getState().buyProject('rockyPlanet');
    expect(useGameStore.getState().game.projects).toEqual(['rockyPlanet']);
  });
});

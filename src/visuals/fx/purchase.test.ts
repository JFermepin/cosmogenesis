import {
  D,
  UPGRADES,
  bulkCost,
  generatorCost,
  maxAffordable,
  projectCost,
  type Decimal,
  type GameState,
} from '@/engine';
import { gateUpgrades, makeState } from '@/engine/testing';
import { resetGameStore, useGameStore } from '@/store/game-store';
import * as purchasePlan from '../purchase-plan';
import { createPurchaseFx, type PurchaseDeps } from './purchase';

function deps(): jest.Mocked<PurchaseDeps> & { landings: (() => void)[] } {
  const landings: (() => void)[] = [];
  return {
    landings,
    emit: jest.fn(),
    feedback: { buy: jest.fn(), buyFailed: jest.fn(), land: jest.fn(), threshold: jest.fn() },
    launch: jest.fn((_from, _to, land) => landings.push(land)),
    reduceMotion: jest.fn(() => false),
    zoneToCanvas: jest.fn((p) => p),
    core: jest.fn(() => ({ x: 0, y: 0 })),
    celebrate: jest.fn(),
    spend: jest.fn(),
    trail: jest.fn(),
  } as never;
}

function withEnergy(
  state: GameState,
  generators: Partial<GameState['generators']> = {},
): GameState {
  return {
    ...state,
    resources: { ...state.resources, energy: D(1e9) },
    generators: { ...state.generators, ...generators },
  };
}

describe('createPurchaseFx', () => {
  it('rejects an unaffordable purchase', () => {
    resetGameStore(makeState());
    const d = deps();
    expect(createPurchaseFx(d).buyGenerator('fluctuation', { x: 0, y: 0 })).toBe(false);
    expect(d.feedback.buyFailed).toHaveBeenCalledTimes(1);
    expect(d.emit).not.toHaveBeenCalled();
  });

  it('hides the actor before buying and reveals it on landing', () => {
    resetGameStore(withEnergy(makeState()));
    const d = deps();
    expect(createPurchaseFx(d).buyGenerator('fluctuation', { x: 5, y: 5 })).toBe(true);
    expect(d.emit).toHaveBeenNthCalledWith(1, { type: 'launch', hide: ['fluctuation:0'] });
    expect(d.feedback.buy).toHaveBeenCalledTimes(1);
    d.landings[0]();
    expect(d.emit).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'land', reveal: ['fluctuation:0'], threshold: null }),
    );
    expect(d.feedback.land).toHaveBeenCalledTimes(1);
  });

  it('without motion it buys with no projectile', () => {
    resetGameStore(withEnergy(makeState()));
    const d = deps();
    d.reduceMotion.mockReturnValue(true);
    createPurchaseFx(d).buyGenerator('fluctuation', { x: 5, y: 5 });
    expect(d.launch).not.toHaveBeenCalled();
    expect(d.emit).not.toHaveBeenCalled();
    expect(d.feedback.buy).toHaveBeenCalledTimes(1);
  });
});

describe('buyUpgrade layers', () => {
  const id = 'strongerFluctuations' as const;
  const unlock = UPGRADES[id].unlock;
  if (unlock.type !== 'generatorAtLeast') throw new Error('the test expects a generator unlock');
  const rich = () =>
    makeState({
      era: UPGRADES[id].era,
      generators: { [unlock.generator]: unlock.count },
      resources: { [UPGRADES[id].cost.resource]: 1e30 },
    });

  it('hides the layer before buying and shows it on landing from the core', () => {
    resetGameStore(rich());
    const d = deps();
    d.core.mockReturnValue({ x: 40, y: 50 });
    expect(createPurchaseFx(d).buyUpgrade(id, { x: 1, y: 2 })).toBe(true);
    expect(d.emit).toHaveBeenCalledTimes(1);
    expect(d.emit).toHaveBeenNthCalledWith(1, { type: 'launch', hide: [`layer:${id}`] });
    d.landings[0]();
    expect(d.emit).toHaveBeenNthCalledWith(2, expect.objectContaining({ type: 'land' }));
    expect(d.emit).toHaveBeenNthCalledWith(3, { type: 'layerBorn', upgrade: id, x: 40, y: 50 });
  });

  it('hides the layer before the purchase reaches the store', () => {
    resetGameStore(rich());
    const d = deps();
    let boughtWhenHidden: boolean | null = null;
    d.emit.mockImplementation((event) => {
      if (event.type === 'launch') {
        boughtWhenHidden = useGameStore.getState().game.upgrades.includes(id);
      }
    });
    createPurchaseFx(d).buyUpgrade(id, { x: 0, y: 0 });
    expect(boughtWhenHidden).toBe(false);
  });

  it('without motion it buys with no event: the layer is complete at once', () => {
    resetGameStore(rich());
    const d = deps();
    d.reduceMotion.mockReturnValue(true);
    expect(createPurchaseFx(d).buyUpgrade(id, { x: 0, y: 0 })).toBe(true);
    expect(d.launch).not.toHaveBeenCalled();
    expect(d.emit).not.toHaveBeenCalled();
  });

  it('an unaffordable upgrade emits nothing', () => {
    resetGameStore(makeState({ era: UPGRADES[id].era }));
    const d = deps();
    expect(createPurchaseFx(d).buyUpgrade(id, { x: 0, y: 0 })).toBe(false);
    expect(d.emit).not.toHaveBeenCalled();
  });
});

describe('celebrations', () => {
  it('a loaded game with 100 units does not celebrate', () => {
    const d = deps();
    createPurchaseFx(d);
    resetGameStore(withEnergy(makeState(), { fluctuation: D(100) }));
    expect(d.feedback.threshold).not.toHaveBeenCalled();
    expect(d.celebrate).not.toHaveBeenCalled();
  });

  it('buying the tenth unit celebrates once, on landing', () => {
    // Con 9 unidades la primera entrada del diario ya se consiguió.
    const state = withEnergy(makeState(), { fluctuation: D(9) });
    resetGameStore({ ...state, milestones: ['quantumVacuum'] });
    const d = deps();
    const fx = createPurchaseFx(d);
    fx.buyGenerator('fluctuation', { x: 0, y: 0 });
    expect(d.feedback.threshold).not.toHaveBeenCalled();
    d.landings[0]();
    expect(d.feedback.threshold).toHaveBeenCalledWith(10);
    expect(d.celebrate).toHaveBeenCalledWith('fluctuation', 10);
    fx.buyGenerator('fluctuation', { x: 0, y: 0 });
    d.landings[1]();
    expect(d.feedback.threshold).toHaveBeenCalledTimes(1);
  });

  describe('a threshold that also reaches a milestone', () => {
    const reaching = (milestones: GameState['milestones']) => ({
      ...withEnergy(makeState(), { fluctuation: D(99) }),
      milestones,
    });

    it.each([false, true])(
      'keeps the sound and the effect but not the title (reduced motion: %s)',
      (reduced) => {
        resetGameStore(reaching(['quantumVacuum']));
        const d = deps();
        d.reduceMotion.mockReturnValue(reduced);
        createPurchaseFx(d).buyGenerator('fluctuation', { x: 0, y: 0 });
        d.landings.forEach((land) => land());
        expect(useGameStore.getState().game.milestones).toContain('vacuumEnergy');
        expect(d.feedback.threshold).toHaveBeenCalledWith(100);
        expect(d.celebrate).not.toHaveBeenCalled();
        if (!reduced) {
          expect(d.emit).toHaveBeenLastCalledWith(
            expect.objectContaining({ type: 'land', threshold: 100 }),
          );
        }
      },
    );

    it('shows the title when the milestone was already earned', () => {
      resetGameStore(reaching(['quantumVacuum', 'vacuumEnergy']));
      const d = deps();
      createPurchaseFx(d).buyGenerator('fluctuation', { x: 0, y: 0 });
      d.landings[0]();
      expect(d.celebrate).toHaveBeenCalledWith('fluctuation', 100);
    });
  });

  it('without motion it celebrates at once', () => {
    resetGameStore(withEnergy(makeState(), { fluctuation: D(9) }));
    const d = deps();
    d.reduceMotion.mockReturnValue(true);
    createPurchaseFx(d).buyGenerator('fluctuation', { x: 0, y: 0 });
    expect(d.feedback.threshold).toHaveBeenCalledWith(10);
  });

  it('without motion the counter still bumps once', () => {
    resetGameStore(withEnergy(makeState()));
    const d = deps();
    d.reduceMotion.mockReturnValue(true);
    createPurchaseFx(d).buyGenerator('fluctuation', { x: 3, y: 4 });
    expect(d.trail).toHaveBeenCalledTimes(1);
  });

  it('shows the spent cost and sends particles to the produced resource', () => {
    resetGameStore(withEnergy(makeState()));
    const d = deps();
    createPurchaseFx(d).buyGenerator(
      'fluctuation',
      { x: 0, y: 0 },
      (cost) => `<${cost.toString()}>`,
    );
    expect(d.spend).toHaveBeenCalledWith(expect.any(String), '<40>');
    d.landings[0]();
    expect(d.trail).toHaveBeenCalledTimes(1);
  });

  it('shows what a project really costs with the active archetype', () => {
    const base = makeState({
      era: 'livingEarth',
      upgrades: gateUpgrades('livingEarth'),
      resources: { protocell: 1e12 },
    });
    const fineTuned = makeState({
      era: 'livingEarth',
      upgrades: gateUpgrades('livingEarth'),
      resources: { protocell: 1e12 },
      prestige: { activeArchetype: 'fineTuned' },
    });
    // El arquetipo cambia el costo: si no, el test no probaría nada.
    expect(projectCost(fineTuned, 'firstCell').eq(projectCost(base, 'firstCell'))).toBe(false);
    resetGameStore(fineTuned);
    const d = deps();
    expect(createPurchaseFx(d).buyProject('firstCell', { x: 0, y: 0 }, (c) => c.toString())).toBe(
      true,
    );
    expect(d.spend).toHaveBeenCalledWith(
      'protocell',
      projectCost(fineTuned, 'firstCell').toString(),
    );
  });
});

describe('buyGenerator with no plan', () => {
  it('fails without spending when the purchase adds no units', () => {
    const state = withEnergy(makeState());
    resetGameStore(state);
    const spy = jest.spyOn(purchasePlan, 'planPurchase').mockReturnValueOnce(null);
    const d = deps();
    try {
      expect(createPurchaseFx(d).buyGenerator('fluctuation', { x: 0, y: 0 })).toBe(false);
    } finally {
      spy.mockRestore();
    }
    expect(d.feedback.buyFailed).toHaveBeenCalledTimes(1);
    expect(d.feedback.buy).not.toHaveBeenCalled();
    expect(d.emit).not.toHaveBeenCalled();
    expect(d.spend).not.toHaveBeenCalled();
    expect(useGameStore.getState().game).toBe(state);
  });
});

describe('buyGenerator in bulk', () => {
  it('buys ten at once with one projectile and charges the total', () => {
    resetGameStore(withEnergy(makeState()));
    const d = deps();
    const format = jest.fn((cost: Decimal) => cost.toFixed(0));
    expect(createPurchaseFx(d).buyGenerator('fluctuation', { x: 0, y: 0 }, format, 10)).toBe(true);
    expect(useGameStore.getState().game.generators.fluctuation.toNumber()).toBe(10);
    expect(d.launch).toHaveBeenCalledTimes(1);
    expect(d.spend).toHaveBeenCalledTimes(1);
  });

  it('charges the bulk cost, read from the current state', () => {
    const state = withEnergy(makeState());
    resetGameStore(state);
    const d = deps();
    const format = jest.fn((cost: Decimal) => cost.toString());
    createPurchaseFx(d).buyGenerator('fluctuation', { x: 0, y: 0 }, format, 10);
    expect(format).toHaveBeenCalledWith(bulkCost(state, 'fluctuation', 10));
  });

  it('is all or nothing: without balance for ten it buys none and fails', () => {
    const state = makeState();
    const energy = generatorCost(state, 'fluctuation').mul(2);
    resetGameStore({ ...state, resources: { ...state.resources, energy } });
    const d = deps();
    expect(createPurchaseFx(d).buyGenerator('fluctuation', { x: 0, y: 0 }, undefined, 10)).toBe(
      false,
    );
    expect(useGameStore.getState().game.generators.fluctuation.toNumber()).toBe(0);
    expect(d.feedback.buyFailed).toHaveBeenCalledTimes(1);
    expect(d.spend).not.toHaveBeenCalled();
  });

  it("buys the most it can with 'max' and fails when it affords nothing", () => {
    resetGameStore(withEnergy(makeState()));
    const d = deps();
    const n = maxAffordable(useGameStore.getState().game, 'fluctuation');
    expect(createPurchaseFx(d).buyGenerator('fluctuation', { x: 0, y: 0 }, undefined, 'max')).toBe(
      true,
    );
    expect(useGameStore.getState().game.generators.fluctuation.toNumber()).toBe(n);
    resetGameStore(makeState());
    const nope = deps();
    expect(
      createPurchaseFx(nope).buyGenerator('fluctuation', { x: 0, y: 0 }, undefined, 'max'),
    ).toBe(false);
    expect(nope.feedback.buyFailed).toHaveBeenCalledTimes(1);
  });
});

describe('the gravitational lens', () => {
  /** Una partida en la galáctica con elementos pesados de sobra. */
  function galactic(darkHalo: number): GameState {
    const s = makeState({ bigBangDone: true, resources: { heavyElement: 1e12 } });
    return {
      ...s,
      unlocked: {
        ...s.unlocked,
        eras: ['quantum', 'nucleosynthesis', 'stellar', 'galactic'],
        generators: [...s.unlocked.generators, 'darkHalo'],
      },
      generators: { ...s.generators, darkHalo: D(darkHalo) },
    };
  }

  it('lights up with the first dark halo of the universe', () => {
    resetGameStore(galactic(0));
    const d = deps();
    expect(createPurchaseFx(d).buyGenerator('darkHalo', { x: 0, y: 0 })).toBe(true);
    expect(d.emit).toHaveBeenCalledWith({ type: 'lens' });
  });

  it('not with the next ones, nor without motion', () => {
    resetGameStore(galactic(1));
    const d = deps();
    createPurchaseFx(d).buyGenerator('darkHalo', { x: 0, y: 0 });
    expect(d.emit).not.toHaveBeenCalledWith({ type: 'lens' });
    resetGameStore(galactic(0));
    const still = deps();
    still.reduceMotion.mockReturnValue(true);
    createPurchaseFx(still).buyGenerator('darkHalo', { x: 0, y: 0 });
    expect(still.emit).not.toHaveBeenCalledWith({ type: 'lens' });
  });
});

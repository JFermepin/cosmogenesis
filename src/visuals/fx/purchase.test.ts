import { D, createInitialState, projectCost, type GameState } from '@/engine';
import { makeState } from '@/engine/testing';
import { resetGameStore } from '@/store/game-store';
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
    resetGameStore(createInitialState());
    const d = deps();
    expect(createPurchaseFx(d).buyGenerator('fluctuation', { x: 0, y: 0 })).toBe(false);
    expect(d.feedback.buyFailed).toHaveBeenCalledTimes(1);
    expect(d.emit).not.toHaveBeenCalled();
  });

  it('hides the actor before buying and reveals it on landing', () => {
    resetGameStore(withEnergy(createInitialState()));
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
    resetGameStore(withEnergy(createInitialState()));
    const d = deps();
    d.reduceMotion.mockReturnValue(true);
    createPurchaseFx(d).buyGenerator('fluctuation', { x: 5, y: 5 });
    expect(d.launch).not.toHaveBeenCalled();
    expect(d.emit).not.toHaveBeenCalled();
    expect(d.feedback.buy).toHaveBeenCalledTimes(1);
  });
});

describe('celebrations', () => {
  it('a loaded game with 100 units does not celebrate', () => {
    const d = deps();
    createPurchaseFx(d);
    resetGameStore(withEnergy(createInitialState(), { fluctuation: D(100) }));
    expect(d.feedback.threshold).not.toHaveBeenCalled();
    expect(d.celebrate).not.toHaveBeenCalled();
  });

  it('buying the tenth unit celebrates once, on landing', () => {
    resetGameStore(withEnergy(createInitialState(), { fluctuation: D(9) }));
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

  it('without motion it celebrates at once', () => {
    resetGameStore(withEnergy(createInitialState(), { fluctuation: D(9) }));
    const d = deps();
    d.reduceMotion.mockReturnValue(true);
    createPurchaseFx(d).buyGenerator('fluctuation', { x: 0, y: 0 });
    expect(d.feedback.threshold).toHaveBeenCalledWith(10);
  });

  it('without motion the counter still bumps once', () => {
    resetGameStore(withEnergy(createInitialState()));
    const d = deps();
    d.reduceMotion.mockReturnValue(true);
    createPurchaseFx(d).buyGenerator('fluctuation', { x: 3, y: 4 });
    expect(d.trail).toHaveBeenCalledTimes(1);
  });

  it('shows the spent cost and sends particles to the produced resource', () => {
    resetGameStore(withEnergy(createInitialState()));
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
      era: 'planet',
      resources: { heavyElement: 1e12 },
      prestige: { permanentUpgrades: ['protoplanetaryDisk'] },
    });
    const fineTuned = makeState({
      era: 'planet',
      resources: { heavyElement: 1e12 },
      prestige: { permanentUpgrades: ['protoplanetaryDisk'], activeArchetype: 'fineTuned' },
    });
    // El arquetipo cambia el costo: si no, el test no probaría nada.
    expect(projectCost(fineTuned, 'rockyPlanet').eq(projectCost(base, 'rockyPlanet'))).toBe(false);
    resetGameStore(fineTuned);
    const d = deps();
    expect(createPurchaseFx(d).buyProject('rockyPlanet', { x: 0, y: 0 }, (c) => c.toString())).toBe(
      true,
    );
    expect(d.spend).toHaveBeenCalledWith(
      'heavyElement',
      projectCost(fineTuned, 'rockyPlanet').toString(),
    );
  });
});

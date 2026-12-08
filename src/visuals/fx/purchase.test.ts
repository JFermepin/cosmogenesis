import { D, createInitialState, type GameState } from '@/engine';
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

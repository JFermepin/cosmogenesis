import {
  D,
  GENERATOR_THRESHOLDS,
  UPGRADE_IDS,
  UPGRADES,
  generatorCost,
  projectCost,
  type GameState,
} from '@/engine';
import { THRESHOLDS as SOUND_THRESHOLDS } from '@/audio/sound-policy';
import { makeState } from '@/engine/testing';
import { resetGameStore, useGameStore } from '@/store/game-store';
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
  const id = UPGRADE_IDS[0];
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
  it('a loaded game with every threshold reached does not celebrate', () => {
    const d = deps();
    createPurchaseFx(d);
    resetGameStore(withEnergy(makeState(), { fluctuation: D(GENERATOR_THRESHOLDS[3]) }));
    expect(d.feedback.threshold).not.toHaveBeenCalled();
    expect(d.celebrate).not.toHaveBeenCalled();
  });

  it('buying the first threshold unit celebrates once, on landing', () => {
    const t = GENERATOR_THRESHOLDS[0];
    resetGameStore(withEnergy(makeState(), { fluctuation: D(t - 1) }));
    const d = deps();
    const fx = createPurchaseFx(d);
    fx.buyGenerator('fluctuation', { x: 0, y: 0 });
    expect(d.feedback.threshold).not.toHaveBeenCalled();
    d.landings[0]();
    // El sonido usa el escalón de audio del umbral; la animación, el umbral del juego.
    expect(d.feedback.threshold).toHaveBeenCalledWith(SOUND_THRESHOLDS[0]);
    expect(d.celebrate).toHaveBeenCalledWith('fluctuation', t);
    fx.buyGenerator('fluctuation', { x: 0, y: 0 });
    d.landings[1]();
    expect(d.feedback.threshold).toHaveBeenCalledTimes(1);
  });

  it('without motion it celebrates at once', () => {
    resetGameStore(withEnergy(makeState(), { fluctuation: D(GENERATOR_THRESHOLDS[0] - 1) }));
    const d = deps();
    d.reduceMotion.mockReturnValue(true);
    createPurchaseFx(d).buyGenerator('fluctuation', { x: 0, y: 0 });
    expect(d.feedback.threshold).toHaveBeenCalledWith(SOUND_THRESHOLDS[0]);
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
    const cost = generatorCost(makeState(), 'fluctuation');
    expect(d.spend).toHaveBeenCalledWith(expect.any(String), `<${cost.toString()}>`);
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

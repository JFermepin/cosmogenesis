import { tick, type GameState } from '@/engine';
import { makeState } from '@/engine/testing';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { resetUiStore, useUiStore } from '@/store/ui-store';
import { createPhenomenonCatch, phenomenonCenter } from './phenomenon-catch';
import { PHENOMENON_HIT_DP } from './phenomenon-spot';

const zone = (p: { x: number; y: number }) => ({ x: p.x * 400, y: p.y * 800 });

beforeEach(() => resetUiStore());

/** Cuántica con fenómenos y uno ya visible. */
function withPhenomenon(): GameState {
  let s = makeState({ upgrades: ['quantumFoamBursts'], generators: { fluctuation: 10 } });
  for (let i = 0; i < 200 && s.stats.phenomena.length === 0; i++) s = tick(s, 1).state;
  if (s.stats.phenomena.length === 0) throw new Error('no phenomenon');
  return s;
}

function deps() {
  return {
    emit: jest.fn(),
    zoneToCanvas: jest.fn(zone),
    float: jest.fn(),
    trail: jest.fn(),
    sound: jest.fn(),
  };
}

describe('createPhenomenonCatch', () => {
  it('catches a tap near the phenomenon: burst, "+N s" and counters', () => {
    resetGameStore(withPhenomenon());
    const d = deps();
    const center = phenomenonCenter(useGameStore.getState().game, zone)!;
    const near = { x: center.x + PHENOMENON_HIT_DP * 0.7, y: center.y };
    expect(createPhenomenonCatch(d)(near)).toBe(true);
    expect(useGameStore.getState().game.stats.phenomena).toEqual([]);
    expect(useGameStore.getState().game.prestige.phenomenaCaught.quantum).toBe(1);
    expect(d.emit).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'phenomenonCaught', era: 'quantum' }),
    );
    expect(d.float).toHaveBeenCalledTimes(1);
    expect(d.trail).toHaveBeenCalled();
  });

  it('a tap far away is a normal tap', () => {
    resetGameStore(withPhenomenon());
    const d = deps();
    const center = phenomenonCenter(useGameStore.getState().game, zone)!;
    expect(createPhenomenonCatch(d)({ x: center.x + PHENOMENON_HIT_DP * 2, y: center.y })).toBe(
      false,
    );
    expect(useGameStore.getState().game.stats.phenomena).toHaveLength(1);
  });

  it('the screen reader catches it without coordinates; nothing to catch is false', () => {
    resetGameStore(withPhenomenon());
    expect(createPhenomenonCatch(deps())(null)).toBe(true);
    expect(createPhenomenonCatch(deps())(null)).toBe(false);
  });

  it('what is not drawn cannot be caught: a later era than the scene or a sequence', () => {
    const s = withPhenomenon();
    // Un fenómeno de una era que la escena todavía no alcanzó no se dibuja, así que no se caza.
    const early: GameState = {
      ...s,
      stats: {
        ...s.stats,
        phenomena: [{ era: 'stellar', appearedAt: s.stats.playTimeSeconds, n: 1, slot: 0 }],
        phenomenaSeen: 1,
      },
    };
    resetGameStore(early);
    const d = deps();
    expect(phenomenonCenter(early, zone)).toBeNull();
    expect(createPhenomenonCatch(d)(null)).toBe(false);
    expect(useGameStore.getState().game).toBe(early);
    resetGameStore(s);
    // Una cinemática a pantalla completa tampoco deja cazar.
    resetGameStore(s);
    useUiStore.getState().setSequence('cooling');
    expect(createPhenomenonCatch(d)(null)).toBe(false);
    expect(d.emit).not.toHaveBeenCalled();
    useUiStore.getState().setSequence(null);
    expect(createPhenomenonCatch(d)(null)).toBe(true);
  });
});

describe('catching a phenomenon carried over to a newer era', () => {
  it('the quantum one is caught on the nucleosynthesis scene and counts for quantum', () => {
    const s = withPhenomenon();
    const moved = { ...s, unlocked: makeState({ era: 'nucleosynthesis' }).unlocked };
    resetGameStore(moved);
    expect(phenomenonCenter(moved, zone)).not.toBeNull();
    expect(createPhenomenonCatch(deps())(null)).toBe(true);
    expect(useGameStore.getState().game.prestige.phenomenaCaught.quantum).toBe(1);
  });
});

describe('catching in the planet era', () => {
  it('catches the stellar phenomenon while the planet scene is on stage', () => {
    const base = makeState({ era: 'planet', upgrades: ['quantumFoamBursts'] });
    const s: GameState = {
      ...base,
      stats: {
        ...base.stats,
        playTimeSeconds: 40,
        phenomena: [{ era: 'stellar', appearedAt: 35, n: 1, slot: 0 }],
        phenomenaSeen: 1,
      },
    };
    resetGameStore(s);
    const d = deps();
    expect(phenomenonCenter(s, zone)).not.toBeNull();
    expect(createPhenomenonCatch(d)(null)).toBe(true);
    expect(useGameStore.getState().game.prestige.phenomenaCaught.stellar).toBe(1);
    expect(d.emit).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'phenomenonCaught', era: 'stellar' }),
    );
  });
});

describe('catching with several phenomena visible (until the scene draws them all)', () => {
  it('draws, taps and the button all agree: the first one on the scene, caught by its own number', () => {
    const base = makeState({ upgrades: ['quantumFoamBursts'], generators: { fluctuation: 10 } });
    const s: GameState = {
      ...base,
      stats: {
        ...base.stats,
        playTimeSeconds: 40,
        phenomenaSeen: 3,
        // El primero es de una era que la escena cuántica no dibuja: no cuenta.
        phenomena: [
          { era: 'stellar', appearedAt: 35, n: 1, slot: 0 },
          { era: 'quantum', appearedAt: 36, n: 2, slot: 1 },
          { era: 'quantum', appearedAt: 37, n: 3, slot: 3 },
        ],
      },
    };
    resetGameStore(s);
    expect(createPhenomenonCatch(deps())(null)).toBe(true);
    const after = useGameStore.getState().game;
    expect(after.stats.phenomena.map((p) => p.n)).toEqual([1, 3]);
    expect(after.prestige.phenomenaCaught.quantum).toBe(1);
  });
});

describe('the burst event carries the quadrant of the caught phenomenon', () => {
  it('emits the slot of the one that was caught, not a fixed one', () => {
    const base = makeState({ upgrades: ['quantumFoamBursts'], generators: { fluctuation: 10 } });
    const s: GameState = {
      ...base,
      stats: {
        ...base.stats,
        playTimeSeconds: 40,
        phenomenaSeen: 1,
        phenomena: [{ era: 'quantum', appearedAt: 36, n: 1, slot: 3 }],
      },
    };
    resetGameStore(s);
    const d = deps();
    expect(createPhenomenonCatch(d)(null)).toBe(true);
    expect(d.emit).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'phenomenonCaught', slot: 3 }),
    );
  });
});

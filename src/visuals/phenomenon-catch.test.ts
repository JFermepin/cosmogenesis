import { PHENOMENON, PHENOMENON_ECHO, tick, type GameState, type UpgradeId } from '@/engine';
import { makeState } from '@/engine/testing';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { resetUiStore, useUiStore } from '@/store/ui-store';
import { catchablePhenomena, createPhenomenonCatch } from './phenomenon-catch';
import { PHENOMENON_HIT_DP } from './phenomenon-spot';

const zone = (p: { x: number; y: number }) => ({ x: p.x * 400, y: p.y * 800 });

beforeEach(() => resetUiStore());

/** El centro (dp del canvas) del primer fenómeno cazable, o null. */
function phenomenonCenter(game: GameState, toCanvas: typeof zone): { x: number; y: number } | null {
  const p = catchablePhenomena(game)[0];
  return p === undefined ? null : toCanvas({ x: p.x, y: p.y });
}

/** Lo que haría el botón accesible del primer fenómeno cazable: cazarlo sin coordenadas. */
function catchFirstByButton(d: ReturnType<typeof deps>): boolean {
  const p = catchablePhenomena(useGameStore.getState().game)[0];
  return p !== undefined && createPhenomenonCatch(d).byId(p.id);
}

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
    expect(createPhenomenonCatch(d).atPoint(near)).toBe(true);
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
    expect(
      createPhenomenonCatch(d).atPoint({ x: center.x + PHENOMENON_HIT_DP * 2, y: center.y }),
    ).toBe(false);
    expect(useGameStore.getState().game.stats.phenomena).toHaveLength(1);
  });

  it('the screen reader catches it without coordinates; nothing to catch is false', () => {
    resetGameStore(withPhenomenon());
    expect(catchFirstByButton(deps())).toBe(true);
    expect(catchFirstByButton(deps())).toBe(false);
  });

  it('what is not drawn cannot be caught: a later era than the scene or a sequence', () => {
    const s = withPhenomenon();
    // Un fenómeno de una era que la escena todavía no alcanzó no se dibuja, así que no se caza.
    const early: GameState = {
      ...s,
      stats: {
        ...s.stats,
        phenomena: [
          { era: 'stellar', appearedAt: s.stats.playTimeSeconds, n: 1, slot: 0, echo: false },
        ],
        phenomenaSeen: 1,
      },
    };
    resetGameStore(early);
    const d = deps();
    expect(phenomenonCenter(early, zone)).toBeNull();
    expect(catchFirstByButton(d)).toBe(false);
    expect(useGameStore.getState().game).toBe(early);
    resetGameStore(s);
    // Una cinemática a pantalla completa tampoco deja cazar.
    resetGameStore(s);
    useUiStore.getState().setSequence('cooling');
    expect(catchFirstByButton(d)).toBe(false);
    expect(d.emit).not.toHaveBeenCalled();
    useUiStore.getState().setSequence(null);
    expect(catchFirstByButton(d)).toBe(true);
  });
});

describe('catching a phenomenon carried over to a newer era', () => {
  it('the quantum one is caught on the nucleosynthesis scene and counts for quantum', () => {
    const s = withPhenomenon();
    const moved = { ...s, unlocked: makeState({ era: 'nucleosynthesis' }).unlocked };
    resetGameStore(moved);
    expect(phenomenonCenter(moved, zone)).not.toBeNull();
    expect(catchFirstByButton(deps())).toBe(true);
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
        phenomena: [{ era: 'stellar', appearedAt: 35, n: 1, slot: 0, echo: false }],
        phenomenaSeen: 1,
      },
    };
    resetGameStore(s);
    const d = deps();
    expect(phenomenonCenter(s, zone)).not.toBeNull();
    expect(catchFirstByButton(d)).toBe(true);
    expect(useGameStore.getState().game.prestige.phenomenaCaught.stellar).toBe(1);
    expect(d.emit).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'phenomenonCaught', era: 'stellar' }),
    );
  });
});

describe('catching with several phenomena visible', () => {
  const several = (): GameState => {
    const base = makeState({ upgrades: ['quantumFoamBursts'], generators: { fluctuation: 10 } });
    return {
      ...base,
      stats: {
        ...base.stats,
        playTimeSeconds: 40,
        phenomenaSeen: 3,
        phenomena: [
          // De una era que la escena cuántica no dibuja: no se ve ni se caza.
          { era: 'stellar', appearedAt: 35, n: 1, slot: 0, echo: false },
          { era: 'quantum', appearedAt: 36, n: 2, slot: 1, echo: false },
          { era: 'quantum', appearedAt: 37, n: 3, slot: 3, echo: false },
        ],
      },
    };
  };

  it('the catchable list is exactly what the scene draws, in order', () => {
    const list = catchablePhenomena(several());
    expect(list.map((p) => p.n)).toEqual([2, 3]);
    expect(list.map((p) => p.slot)).toEqual([1, 3]);
  });

  it('a tap catches only the phenomenon under it; the others stay', () => {
    resetGameStore(several());
    const d = deps();
    const [first, second] = catchablePhenomena(useGameStore.getState().game);
    const at = zone({ x: second.x, y: second.y });
    expect(createPhenomenonCatch(d).atPoint(at)).toBe(true);
    const after = useGameStore.getState().game;
    expect(after.stats.phenomena.map((p) => p.n)).toEqual([1, 2]);
    expect(after.prestige.phenomenaCaught.quantum).toBe(1);
    expect(d.emit).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'phenomenonCaught', slot: second.slot }),
    );
    expect(first.n).toBe(2);
  });

  it('with overlapping circles the closest center wins, not the list order', () => {
    const base = several();
    const s: GameState = {
      ...base,
      stats: {
        ...base.stats,
        phenomena: [base.stats.phenomena[1], base.stats.phenomena[2]],
      },
    };
    resetGameStore(s);
    const [a, b] = catchablePhenomena(s);
    const toward = 0.6;
    const wide = (p: { x: number; y: number }) => ({ x: p.x * 40, y: p.y * 80 });
    // Con una zona chica los dos círculos se pisan; un punto 60 % hacia `b` está más cerca de `b`.
    const d = { ...deps(), zoneToCanvas: jest.fn(wide) };
    const wa = wide({ x: a.x, y: a.y });
    const wb = wide({ x: b.x, y: b.y });
    const point = { x: wa.x + (wb.x - wa.x) * toward, y: wa.y + (wb.y - wa.y) * toward };
    expect(Math.hypot(point.x - wa.x, point.y - wa.y)).toBeLessThan(PHENOMENON_HIT_DP);
    expect(Math.hypot(point.x - wb.x, point.y - wb.y)).toBeLessThan(PHENOMENON_HIT_DP);
    expect(createPhenomenonCatch(d).atPoint(point)).toBe(true);
    expect(useGameStore.getState().game.stats.phenomena.map((p) => p.n)).toEqual([2]);
  });

  it('a tap outside every circle is a normal tap and catches nothing', () => {
    resetGameStore(several());
    const d = deps();
    expect(createPhenomenonCatch(d).atPoint({ x: -500, y: -500 })).toBe(false);
    expect(useGameStore.getState().game.stats.phenomena).toHaveLength(3);
    expect(d.emit).not.toHaveBeenCalled();
  });

  it('each button catches its own phenomenon by id, once', () => {
    resetGameStore(several());
    const d = deps();
    const [, second] = catchablePhenomena(useGameStore.getState().game);
    const c = createPhenomenonCatch(d);
    expect(c.byId(second.id)).toBe(true);
    expect(useGameStore.getState().game.stats.phenomena.map((p) => p.n)).toEqual([1, 2]);
    expect(c.byId(second.id)).toBe(false);
    expect(c.byId(123456789)).toBe(false);
    expect(d.emit).toHaveBeenCalledTimes(1);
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
        phenomena: [{ era: 'quantum', appearedAt: 36, n: 1, slot: 3, echo: false }],
      },
    };
    resetGameStore(s);
    const d = deps();
    expect(catchFirstByButton(d)).toBe(true);
    expect(d.emit).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'phenomenonCaught', slot: 3 }),
    );
  });
});

describe('what the upgrades with identity add to a catch', () => {
  /** Una burbuja visible en el cuadrante 0, con las mejoras dadas. */
  function bubble(upgrades: UpgradeId[], echo = false): GameState {
    const base = makeState({ upgrades, generators: { fluctuation: 10 } });
    return {
      ...base,
      stats: {
        ...base.stats,
        playTimeSeconds: 40,
        phenomenaSeen: 1,
        phenomena: [{ era: 'quantum', appearedAt: 36, n: 1, slot: 0, echo }],
      },
    };
  }

  it('the burst points to the exact place where the echo will surface', () => {
    resetGameStore(bubble(['quantumFoamBursts', 'foamCascade']));
    const d = deps();
    expect(catchFirstByButton(d)).toBe(true);
    const event = d.emit.mock.calls[0][0];
    let s = useGameStore.getState().game;
    for (let i = 0; i < 20 && s.stats.phenomena.length === 0; i++) s = tick(s, 0.1).state;
    const [echo] = catchablePhenomena(s);
    expect(event.echo).toEqual(zone({ x: echo.x, y: echo.y }));
    expect(echo.reward).toBe(PHENOMENON_ECHO.rewardSeconds);
  });

  it('with another echo about to surface in the same tick, the spot is for the second one', () => {
    const base = bubble(['quantumFoamBursts', 'foamCascade']);
    // Un eco anterior que brota justo cuando brotará el que deja esta caza (mismo tick).
    resetGameStore({
      ...base,
      stats: {
        ...base.stats,
        echoes: [{ era: 'quantum', at: 40 + PHENOMENON_ECHO.delaySeconds, slot: 2 }],
      },
    });
    const d = deps();
    expect(catchFirstByButton(d)).toBe(true);
    const event = d.emit.mock.calls[0][0];
    const slot = useGameStore.getState().game.stats.echoes[1].slot;
    let s = useGameStore.getState().game;
    for (let i = 0; i < 40 && s.stats.phenomena.length < 2; i++) s = tick(s, 0.1).state;
    const echo = catchablePhenomena(s).find((p) => p.slot === slot)!;
    expect(event.echo).toEqual(zone({ x: echo.x, y: echo.y }));
  });

  it('an echo floats what it pays and does not announce another one', () => {
    resetGameStore(bubble(['quantumFoamBursts', 'foamCascade'], true));
    const d = deps();
    expect(catchFirstByButton(d)).toBe(true);
    expect(d.float).toHaveBeenCalledWith(expect.anything(), PHENOMENON_ECHO.rewardSeconds);
    expect(d.emit.mock.calls[0][0]).not.toHaveProperty('echo');
  });

  it('without the upgrade there is no echo and it pays the full reward', () => {
    resetGameStore(bubble(['quantumFoamBursts']));
    const d = deps();
    expect(catchFirstByButton(d)).toBe(true);
    expect(d.float).toHaveBeenCalledWith(expect.anything(), PHENOMENON.rewardSeconds);
    expect(d.emit.mock.calls[0][0]).not.toHaveProperty('echo');
  });
});

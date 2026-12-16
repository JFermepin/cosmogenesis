import { AccessibilityInfo, StyleSheet } from 'react-native';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { PHENOMENON, PHENOMENON_ECHO, tick, type GameState } from '@/engine';
import { makeState } from '@/engine/testing';
import { setLanguage } from '@/i18n';
import en from '@/i18n/en.json';
import es from '@/i18n/es.json';
import { resetGameStore } from '@/store/game-store';
import { useIdentityPreview, type PreviewScene } from '@/visuals/identity-preview-store';
import { setCanvasFrame, setCosmosZone } from '@/visuals/layout-registry';
import { PHENOMENON_HIT_DP, phenomenonSeed, phenomenonSpot } from '@/visuals/phenomenon-spot';
import { catchPhenomenonById, tapCosmos } from '@/visuals/tap';
import { getLastInteractionAt, resetUiStore, useUiStore } from '@/store/ui-store';
import { CosmosZone } from './cosmos-zone';

// La pantalla principal sigue montada debajo de Ajustes: la ruta decide si está a la vista.
let mockPathname = '/';
jest.mock('expo-router', () => ({ usePathname: () => mockPathname }));
jest.mock('@/visuals/tap', () => ({ tapCosmos: jest.fn(), catchPhenomenonById: jest.fn() }));
jest.mock('@/visuals/visual-bus', () => ({ cosmosLayout: { set: jest.fn() } }));

jest.setTimeout(30_000);

beforeAll(() => setLanguage('es'));

describe('CosmosZone', () => {
  it('counts a screen reader activation as an interaction', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000);
    resetUiStore();
    resetGameStore(makeState());
    await render(<CosmosZone />);
    now.mockReturnValue(8_000);
    await fireEvent(screen.getByLabelText(es.universe.tap), 'accessibilityAction', {
      nativeEvent: { actionName: 'activate' },
    });
    expect(getLastInteractionAt()).toBe(8_000);
    now.mockRestore();
  });
});

/** Cuántica con fenómenos y uno ya visible. */
function withPhenomenon(): GameState {
  let s = makeState({ upgrades: ['quantumFoamBursts'], generators: { fluctuation: 10 } });
  for (let i = 0; i < 200 && s.stats.phenomena.length === 0; i++) s = tick(s, 1).state;
  if (s.stats.phenomena.length === 0) throw new Error('no phenomenon');
  return s;
}

const ZONE = { x: 10, y: 100, width: 400, height: 600 };
/** Todos los botones de fenómeno: la etiqueta lleva el nombre y el lugar de cada uno. */
const catchLabel = new RegExp(`^${es.universe.catchPhenomenon.split(':')[0]}`);

/** Centro del fenómeno en coordenadas de ventana, con la zona `zone`. */
function centerOf(game: GameState, zone = ZONE) {
  const p = game.stats.phenomena[0];
  const spot = phenomenonSpot(phenomenonSeed(game.prestige.crunches, p.n), p.slot);
  return { x: zone.x + spot.x * zone.width, y: zone.y + spot.y * zone.height };
}

describe('CosmosZone phenomenon button', () => {
  beforeEach(() => {
    jest.mocked(tapCosmos).mockClear();
    jest.mocked(catchPhenomenonById).mockClear();
    resetUiStore();
    setCanvasFrame({ x: 0, y: 0, width: 420, height: 800 });
    setCosmosZone(ZONE);
  });

  it('appears only while a phenomenon is visible', async () => {
    resetGameStore(makeState());
    await render(<CosmosZone />);
    expect(screen.queryByLabelText(catchLabel)).toBeNull();
    await act(async () => resetGameStore(withPhenomenon()));
    expect(screen.getByLabelText(catchLabel)).toBeTruthy();
  });

  it('says what it pays: an echo pays less', async () => {
    const game = withPhenomenon();
    const hint = (seconds: number) =>
      es.universe.catchPhenomenonHint
        .replace('{{name}}', es.phenomenon.quantum)
        .replace('{{seconds}}', String(seconds));
    resetGameStore(game);
    await render(<CosmosZone />);
    const shown = () => screen.getByLabelText(catchLabel).props.accessibilityHint;
    expect(shown()).toBe(hint(PHENOMENON.rewardSeconds));
    const phenomena = [{ ...game.stats.phenomena[0], echo: true }];
    await act(async () => resetGameStore({ ...game, stats: { ...game.stats, phenomena } }));
    expect(shown()).toBe(hint(PHENOMENON_ECHO.rewardSeconds));
  });

  it('is gone while the preview of an upgrade covers the scene', async () => {
    resetGameStore(withPhenomenon());
    await render(<CosmosZone />);
    const scene = { layers: ['shockWaves'] } as unknown as PreviewScene;
    await act(async () => useIdentityPreview.setState({ scene }));
    expect(screen.queryByLabelText(catchLabel)).toBeNull();
    await act(async () => useIdentityPreview.setState({ scene: null }));
    expect(screen.getByLabelText(catchLabel)).toBeTruthy();
  });

  it('shows the running surge over the cosmos, except during a sequence', async () => {
    const base = makeState({ era: 'stellar', upgrades: ['starburst'] });
    const surgeEndsAt = { ...base.stats.surgeEndsAt, stellar: base.stats.playTimeSeconds + 9 };
    resetGameStore({ ...base, stats: { ...base.stats, surgeEndsAt } });
    await render(<CosmosZone />);
    const badge = new RegExp(`^${es.upgrade.starburst.name}.* 9 s$`);
    // Está dibujado, pero oculto al lector de pantalla (que lo anuncia una sola vez).
    expect(screen.getByText(badge, { includeHiddenElements: true })).toBeTruthy();
    await act(async () => useUiStore.getState().setSequence('disk'));
    expect(screen.queryByText(badge, { includeHiddenElements: true })).toBeNull();
  });

  it('is a circle-sized button centered on the drawn phenomenon', async () => {
    const game = withPhenomenon();
    resetGameStore(game);
    await render(<CosmosZone />);
    const style = StyleSheet.flatten(screen.getByLabelText(catchLabel).props.style);
    const c = centerOf(game);
    expect(style.left).toBeCloseTo(c.x - PHENOMENON_HIT_DP);
    expect(style.top).toBeCloseTo(c.y - PHENOMENON_HIT_DP);
    expect(style.width).toBe(PHENOMENON_HIT_DP * 2);
    expect(style.height).toBe(PHENOMENON_HIT_DP * 2);
  });

  it('follows the cosmos zone when it changes size', async () => {
    const game = withPhenomenon();
    resetGameStore(game);
    await render(<CosmosZone />);
    const next = { x: 10, y: 100, width: 300, height: 400 };
    await act(async () => setCosmosZone(next));
    const style = StyleSheet.flatten(screen.getByLabelText(catchLabel).props.style);
    expect(style.left).toBeCloseTo(centerOf(game, next).x - PHENOMENON_HIT_DP);
    expect(style.top).toBeCloseTo(centerOf(game, next).y - PHENOMENON_HIT_DP);
  });

  it('has no button for a phenomenon that is not drawn: a later era than the scene or a sequence', async () => {
    const game = withPhenomenon();
    // Un fenómeno de una era que la escena todavía no alcanzó: el renderer no lo dibuja.
    resetGameStore({
      ...game,
      stats: {
        ...game.stats,
        phenomena: [{ ...game.stats.phenomena[0], era: 'stellar' }],
      },
    });
    await render(<CosmosZone />);
    expect(screen.queryByLabelText(catchLabel)).toBeNull();
    await act(async () => resetGameStore(game));
    expect(screen.getByLabelText(catchLabel)).toBeTruthy();
    await act(async () => useUiStore.getState().setSequence('cooling'));
    expect(screen.queryByLabelText(catchLabel)).toBeNull();
  });

  it('a finger press goes through the cosmos tap with window coordinates, center or corner', async () => {
    const game = withPhenomenon();
    resetGameStore(game);
    await render(<CosmosZone />);
    const c = centerOf(game);
    const button = screen.getByLabelText(catchLabel);
    await fireEvent(button, 'pressIn', {
      nativeEvent: { locationX: PHENOMENON_HIT_DP, locationY: PHENOMENON_HIT_DP },
    });
    expect(tapCosmos).toHaveBeenLastCalledWith(c.x, c.y);
    // La esquina del cuadrado: la misma entrada, el cosmos decide si es toque normal.
    await fireEvent(button, 'pressIn', { nativeEvent: { locationX: 0, locationY: 0 } });
    expect(tapCosmos).toHaveBeenLastCalledWith(c.x - PHENOMENON_HIT_DP, c.y - PHENOMENON_HIT_DP);
    expect(tapCosmos).toHaveBeenCalledTimes(2);
    expect(catchPhenomenonById).not.toHaveBeenCalled();
  });

  it('the accessibility action catches it without coordinates and counts as an interaction', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000);
    const game = withPhenomenon();
    resetGameStore(game);
    await render(<CosmosZone />);
    now.mockReturnValue(9_000);
    await fireEvent(screen.getByLabelText(catchLabel), 'accessibilityAction', {
      nativeEvent: { actionName: 'activate' },
    });
    expect(catchPhenomenonById).toHaveBeenCalledTimes(1);
    const p = game.stats.phenomena[0];
    expect(catchPhenomenonById).toHaveBeenCalledWith(phenomenonSeed(game.prestige.crunches, p.n));
    expect(tapCosmos).not.toHaveBeenCalled();
    expect(getLastInteractionAt()).toBe(9_000);
    now.mockRestore();
  });
});

/** Cuántica con varios fenómenos visibles a la vez, en cuadrantes distintos. */
function withSeveral(slots: readonly number[] = [0, 1, 3]): GameState {
  const base = makeState({ upgrades: ['quantumFoamBursts'], generators: { fluctuation: 10 } });
  return {
    ...base,
    stats: {
      ...base.stats,
      playTimeSeconds: 40,
      phenomenaSeen: slots.length,
      phenomena: slots.map((slot, i) => ({
        era: 'quantum' as const,
        appearedAt: 36 + i,
        n: i + 1,
        slot,
        echo: false,
      })),
    },
  };
}

describe('CosmosZone with several phenomena at once', () => {
  beforeEach(() => {
    jest.mocked(tapCosmos).mockClear();
    jest.mocked(catchPhenomenonById).mockClear();
    resetUiStore();
    setCanvasFrame({ x: 0, y: 0, width: 420, height: 800 });
    setCosmosZone(ZONE);
  });

  it('shows one button per visible phenomenon, each catching its own', async () => {
    const game = withSeveral();
    resetGameStore(game);
    await render(<CosmosZone />);
    const buttons = screen.getAllByLabelText(catchLabel);
    expect(buttons).toHaveLength(3);
    for (const [i, button] of buttons.entries()) {
      await fireEvent(button, 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });
      expect(catchPhenomenonById).toHaveBeenLastCalledWith(
        phenomenonSeed(game.prestige.crunches, i + 1),
      );
    }
    expect(catchPhenomenonById).toHaveBeenCalledTimes(3);
  });

  it('every button says what it is and where: two of the same kind are told apart, in es and en', async () => {
    resetGameStore(withSeveral([0, 3]));
    await render(<CosmosZone />);
    const labels = () =>
      screen
        .getAllByLabelText(/^(Atrapar fenómeno|Catch phenomenon)/)
        .map((b) => b.props.accessibilityLabel);
    expect(labels()).toEqual([
      `Atrapar fenómeno: ${es.phenomenon.quantum}, ${es.universe.phenomenonPlace[0]}`,
      `Atrapar fenómeno: ${es.phenomenon.quantum}, ${es.universe.phenomenonPlace[3]}`,
    ]);
    await act(async () => setLanguage('en'));
    expect(labels()).toEqual([
      'Catch phenomenon: ' + en.phenomenon.quantum + ', top left',
      'Catch phenomenon: ' + en.phenomenon.quantum + ', bottom right',
    ]);
    await act(async () => setLanguage('es'));
  });

  it('each button presses at its own spot', async () => {
    const game = withSeveral();
    resetGameStore(game);
    await render(<CosmosZone />);
    const buttons = screen.getAllByLabelText(catchLabel);
    for (const [i, button] of buttons.entries()) {
      await fireEvent(button, 'pressIn', {
        nativeEvent: { locationX: PHENOMENON_HIT_DP, locationY: PHENOMENON_HIT_DP },
      });
      const p = game.stats.phenomena[i];
      const spot = phenomenonSpot(phenomenonSeed(game.prestige.crunches, p.n), p.slot);
      expect(tapCosmos).toHaveBeenLastCalledWith(
        ZONE.x + spot.x * ZONE.width,
        ZONE.y + spot.y * ZONE.height,
      );
    }
  });

  it('when one leaves the others are not remounted (same native view, keyed by id)', async () => {
    resetGameStore(withSeveral());
    await render(<CosmosZone />);
    type Fiber = { stateNode: unknown };
    const viewOf = (place: string): unknown =>
      (screen.getByLabelText(new RegExp(place + '$')).unstable_fiber as unknown as Fiber).stateNode;
    const place = (slot: number) => es.universe.phenomenonPlace[slot as 0 | 1 | 2 | 3];
    const second = viewOf(place(1));
    const third = viewOf(place(3));
    expect(second).toBeTruthy();
    const rest = withSeveral();
    await act(async () =>
      resetGameStore({
        ...rest,
        stats: { ...rest.stats, phenomena: rest.stats.phenomena.slice(1) },
      }),
    );
    expect(viewOf(place(1))).toBe(second);
    expect(viewOf(place(3))).toBe(third);
  });

  it('when one leaves the others keep their place and nothing else is created', async () => {
    resetGameStore(withSeveral());
    await render(<CosmosZone />);
    const styles = () =>
      screen
        .getAllByLabelText(catchLabel)
        .map((b) => JSON.stringify(StyleSheet.flatten(b.props.style)));
    const before = styles();
    const rest = withSeveral();
    await act(async () =>
      resetGameStore({
        ...rest,
        stats: { ...rest.stats, phenomena: [rest.stats.phenomena[0], rest.stats.phenomena[2]] },
      }),
    );
    expect(styles()).toEqual([before[0], before[2]]);
  });
});

describe('CosmosZone phenomenon button placement with a real origin', () => {
  const ORIGIN = { x: 30, y: 50 };

  beforeEach(() => {
    resetUiStore();
    setCanvasFrame({ x: 0, y: 0, width: 420, height: 800 });
    setCosmosZone(ZONE);
  });

  /** Monta la capa y simula su medición en la ventana (la instancia de test no mide sola). */
  async function renderMeasured() {
    await render(<CosmosZone />);
    const root = screen.getByLabelText(es.universe.tap).parent!;
    // La ref de la View de prueba es la instancia del componente simulado, un fiber más arriba.
    type Fiber = { return: Fiber | null; stateNode: { measureInWindow?: jest.Mock } | null };
    let fiber = root.unstable_fiber as unknown as Fiber | null;
    while (fiber && typeof fiber.stateNode?.measureInWindow !== 'function') fiber = fiber.return;
    fiber!.stateNode!.measureInWindow!.mockImplementation((cb: (...n: number[]) => void) =>
      cb(ORIGIN.x, ORIGIN.y, 400, 700),
    );
    await fireEvent(root, 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 700 } },
    });
  }

  /** Centro del botón en la ventana: su `left/top` está en coordenadas de la capa. */
  const buttonCenter = () => {
    const style = StyleSheet.flatten(screen.getByLabelText(catchLabel).props.style);
    return {
      x: ORIGIN.x + style.left + PHENOMENON_HIT_DP,
      y: ORIGIN.y + style.top + PHENOMENON_HIT_DP,
    };
  };

  it('is centered where the phenomenon is drawn, whatever the layer origin and the zone', async () => {
    const game = withPhenomenon();
    resetGameStore(game);
    await renderMeasured();
    expect(buttonCenter().x).toBeCloseTo(centerOf(game).x);
    expect(buttonCenter().y).toBeCloseTo(centerOf(game).y);
  });

  it('moves when the cosmos zone is measured again', async () => {
    const game = withPhenomenon();
    resetGameStore(game);
    await renderMeasured();
    const next = { x: 25, y: 160, width: 320, height: 380 };
    await act(async () => setCosmosZone(next));
    expect(buttonCenter().x).toBeCloseTo(centerOf(game, next).x);
    expect(buttonCenter().y).toBeCloseTo(centerOf(game, next).y);
  });
});

describe('CosmosZone announcements after a reset', () => {
  let announce: jest.SpyInstance;
  beforeEach(() => {
    cleanup();
    mockPathname = '/';
    resetUiStore();
    resetGameStore(makeState());
    setCosmosZone(ZONE);
    announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation();
    announce.mockClear();
  });
  afterEach(() => announce.mockRestore());

  it('announces again a phenomenon with the same id once the universe was reset', async () => {
    await render(<CosmosZone />);
    await act(async () => resetGameStore(withSeveral([0])));
    expect(announce).toHaveBeenCalledTimes(1);
    // "Reiniciar progreso": nada visible y, después, el mismo (mismos crunches y n, mismo id).
    await act(async () => resetGameStore(makeState()));
    await act(async () => resetGameStore(withSeveral([0])));
    expect(announce).toHaveBeenCalledTimes(2);
  });

  it('does not announce again one that leaves the catchable list only for a sequence', async () => {
    await render(<CosmosZone />);
    await act(async () => resetGameStore(withSeveral([0])));
    await act(async () => useUiStore.getState().setSequence('cooling'));
    await act(async () => useUiStore.getState().setSequence(null));
    expect(announce).toHaveBeenCalledTimes(1);
  });
});

describe('CosmosZone announces several phenomena', () => {
  let announce: jest.SpyInstance;
  beforeEach(() => {
    cleanup();
    mockPathname = '/';
    resetUiStore();
    resetGameStore(makeState());
    setCosmosZone(ZONE);
    announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation();
    announce.mockClear();
  });
  afterEach(() => announce.mockRestore());

  it('announces the second one too, once each, and not the ones already there', async () => {
    const all = withSeveral();
    const upTo = (k: number): GameState => ({
      ...all,
      stats: { ...all.stats, phenomena: all.stats.phenomena.slice(0, k) },
    });
    resetGameStore(upTo(1));
    await render(<CosmosZone />);
    expect(announce).not.toHaveBeenCalled();
    await act(async () => resetGameStore(upTo(2)));
    expect(announce).toHaveBeenCalledTimes(1);
    await act(async () => resetGameStore(upTo(3)));
    expect(announce).toHaveBeenCalledTimes(2);
    // Otro cambio con los mismos tres visibles: no repite.
    await act(async () =>
      resetGameStore({ ...upTo(3), stats: { ...upTo(3).stats, playTimeSeconds: 41 } }),
    );
    expect(announce).toHaveBeenCalledTimes(2);
  });

  it('announces each of two that appear in the same render', async () => {
    resetGameStore(makeState());
    await render(<CosmosZone />);
    await act(async () => resetGameStore(withSeveral([0, 1])));
    expect(announce).toHaveBeenCalledTimes(2);
  });
});

describe('CosmosZone announces a new phenomenon to the screen reader', () => {
  let announce: jest.SpyInstance;
  beforeEach(() => {
    cleanup();
    mockPathname = '/';
    resetUiStore();
    resetGameStore(makeState());
    setCosmosZone(ZONE);
    announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation();
    // Lo que haya disparado el armado de la prueba (la capa anterior, ya desmontada) no cuenta.
    announce.mockClear();
  });
  afterEach(() => announce.mockRestore());

  const name = es.phenomenon.quantum;

  it('announces it once when it appears, not when it re-renders or goes away', async () => {
    resetGameStore(makeState());
    await render(<CosmosZone />);
    expect(announce).not.toHaveBeenCalled();
    const game = withPhenomenon();
    await act(async () => resetGameStore(game));
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce.mock.calls[0][0]).toContain(name);
    // Otro cambio de la partida con el mismo fenómeno visible: no repite.
    await act(async () =>
      resetGameStore({
        ...game,
        stats: { ...game.stats, playTimeSeconds: game.stats.playTimeSeconds + 1 },
      }),
    );
    expect(announce).toHaveBeenCalledTimes(1);
    // Se va: tampoco se anuncia.
    await act(async () => resetGameStore(makeState()));
    expect(announce).toHaveBeenCalledTimes(1);
  });

  it('does not announce one that was already there when the screen mounted', async () => {
    resetGameStore(withPhenomenon());
    await render(<CosmosZone />);
    expect(announce).not.toHaveBeenCalled();
  });

  it('does not announce during a sequence, and not twice for the same one', async () => {
    resetGameStore(makeState());
    await render(<CosmosZone />);
    await act(async () => useUiStore.getState().setSequence('cooling'));
    await act(async () => resetGameStore(withPhenomenon()));
    expect(announce).not.toHaveBeenCalled();
    await act(async () => useUiStore.getState().setSequence(null));
    expect(announce).toHaveBeenCalledTimes(1);
    await act(async () => useUiStore.getState().setSequence('cooling'));
    await act(async () => useUiStore.getState().setSequence(null));
    expect(announce).toHaveBeenCalledTimes(1);
  });

  it('stays quiet with Settings open and announces once on return if it is still catchable', async () => {
    resetGameStore(makeState());
    const view = await render(<CosmosZone />);
    mockPathname = '/settings';
    await view.rerender(<CosmosZone />);
    await act(async () => resetGameStore(withPhenomenon()));
    expect(announce).not.toHaveBeenCalled();
    mockPathname = '/';
    await view.rerender(<CosmosZone />);
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce.mock.calls[0][0]).toContain(name);
    // Otra ida y vuelta con el mismo fenómeno: no repite.
    mockPathname = '/settings';
    await view.rerender(<CosmosZone />);
    mockPathname = '/';
    await view.rerender(<CosmosZone />);
    expect(announce).toHaveBeenCalledTimes(1);
  });

  it('does not announce on return if the phenomenon is already gone', async () => {
    resetGameStore(makeState());
    const view = await render(<CosmosZone />);
    mockPathname = '/settings';
    await view.rerender(<CosmosZone />);
    await act(async () => resetGameStore(withPhenomenon()));
    await act(async () => resetGameStore(makeState()));
    mockPathname = '/';
    await view.rerender(<CosmosZone />);
    expect(announce).not.toHaveBeenCalled();
  });
});

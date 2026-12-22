import { AppState } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { tick, type GameState } from '@/engine';
import { makeState } from '@/engine/testing';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { resetUiStore, useUiStore } from '@/store/ui-store';
import { usePreviewPhenomenon } from './phenomenon-preview';
import { NO_MECHANICS, type SceneInput } from './cosmos/types';
import { useIdentityPreview } from './identity-preview-store';
import { previewSceneFor } from './preview-scene';
import { useTransitionPreview } from './transition-preview';
import { sceneActors, sceneInput } from './visual-bus';
import { useCosmosHost } from './use-cosmos-host';

jest.mock('./visual-bus', () => ({
  sceneInput: { set: jest.fn() },
  sceneActors: { set: jest.fn() },
}));

function withPhenomenon(): GameState {
  let s = makeState({ upgrades: ['quantumFoamBursts'], generators: { fluctuation: 10 } });
  for (let i = 0; i < 200 && s.stats.phenomena.length === 0; i++) s = tick(s, 1).state;
  if (s.stats.phenomena.length === 0) throw new Error('no phenomenon');
  return s;
}

const sets = () => jest.mocked(sceneInput.set).mock.calls;
const lastElapsed = () =>
  (sets().at(-1)![0] as unknown as { phenomena: { elapsed: number }[] }).phenomena[0].elapsed;

/** El juego sigue sin que nadie mire: pasa `seconds` sin cerrar el fenómeno. */
function advance(seconds: number): void {
  const game = useGameStore.getState().game;
  useGameStore.setState({
    game: {
      ...game,
      stats: { ...game.stats, playTimeSeconds: game.stats.playTimeSeconds + seconds },
    },
  });
}

describe('useCosmosHost refreshes the phenomenon clock', () => {
  beforeEach(() => {
    jest.mocked(sceneInput.set).mockClear();
    resetUiStore();
    resetGameStore(withPhenomenon());
  });

  it('does not push a new scene on every game tick', async () => {
    const { unmount } = await renderHook(() => useCosmosHost(false, true));
    const before = sets().length;
    for (let i = 0; i < 5; i++) await act(async () => advance(0.1));
    expect(sets().length).toBe(before);
    await unmount();
  });

  it('pushes a scene with the up-to-date elapsed when the canvas resumes', async () => {
    const view = await renderHook(
      ({ active }: { active: boolean }) => useCosmosHost(false, active),
      {
        initialProps: { active: true },
      },
    );
    const first = lastElapsed();
    await view.rerender({ active: false });
    await act(async () => advance(3));
    await view.rerender({ active: true });
    expect(lastElapsed()).toBeCloseTo(first + 3);
    await view.unmount();
  });

  it('pushes a scene with the up-to-date elapsed when a sequence ends', async () => {
    const { unmount } = await renderHook(() => useCosmosHost(false, true));
    const first = lastElapsed();
    await act(async () => useUiStore.getState().setSequence('cooling'));
    await act(async () => advance(2));
    await act(async () => useUiStore.getState().setSequence(null));
    expect(lastElapsed()).toBeCloseTo(first + 2);
    await unmount();
  });

  it('pushes a scene with the up-to-date elapsed when the app returns from the background', async () => {
    let listener: ((state: string) => void) | null = null;
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation(((
      _: string,
      fn: (state: string) => void,
    ) => {
      listener = fn;
      return { remove: jest.fn() };
    }) as never);
    const { unmount } = await renderHook(() => useCosmosHost(false, true));
    const first = lastElapsed();
    await act(async () => advance(3));
    const before = sets().length;
    // Pasar a segundo plano no escribe nada; volver sí, con el elapsed al día.
    await act(async () => listener!('background'));
    expect(sets().length).toBe(before);
    await act(async () => listener!('active'));
    expect(lastElapsed()).toBeCloseTo(first + 3);
    await unmount();
    spy.mockRestore();
  });
});

describe('useCosmosHost with several phenomena', () => {
  it('refreshes the clock of every visible phenomenon when the canvas resumes', async () => {
    jest.mocked(sceneInput.set).mockClear();
    resetUiStore();
    const spy = jest
      .spyOn(AppState, 'addEventListener')
      .mockImplementation((() => ({ remove: jest.fn() })) as never);
    const game = withPhenomenon();
    const first = game.stats.phenomena[0];
    resetGameStore({
      ...game,
      stats: {
        ...game.stats,
        phenomenaSeen: game.stats.phenomenaSeen + 1,
        phenomena: [
          first,
          {
            ...first,
            n: first.n + 1,
            slot: (first.slot + 1) % 4,
            appearedAt: first.appearedAt - 1,
          },
        ],
      },
    });
    const view = await renderHook(
      ({ active }: { active: boolean }) => useCosmosHost(false, active),
      { initialProps: { active: true } },
    );
    const elapsed = () =>
      (sets().at(-1)![0] as unknown as { phenomena: { elapsed: number }[] }).phenomena.map(
        (p) => p.elapsed,
      );
    const before = elapsed();
    expect(before).toHaveLength(2);
    await view.rerender({ active: false });
    await act(async () => advance(3));
    await view.rerender({ active: true });
    expect(elapsed()).toEqual(before.map((e) => expect.closeTo(e + 3)));
    await view.unmount();
    spy.mockRestore();
  });
});

describe('useCosmosHost and the dev preview', () => {
  it('pushes a scene when the preview appears and again when it goes, without touching the game', async () => {
    jest.mocked(sceneInput.set).mockClear();
    resetUiStore();
    resetGameStore(makeState());
    usePreviewPhenomenon.setState({ phenomena: [] });
    const spy = jest
      .spyOn(AppState, 'addEventListener')
      .mockImplementation((() => ({ remove: jest.fn() })) as never);
    const { unmount } = await renderHook(() => useCosmosHost(false, true));
    const phenomena = () =>
      (sets().at(-1)![0] as unknown as { phenomena: { id: number }[] }).phenomena.map((p) => p.id);
    expect(phenomena()).toEqual([]);
    await act(async () =>
      usePreviewPhenomenon.setState({
        phenomena: [
          { era: 'quantum', slot: 1, x: 0.7, y: 0.3, id: -5, seconds: 5, preview: true },
          { era: 'stellar', slot: 2, x: 0.3, y: 0.7, id: -6, seconds: 5, preview: true },
        ],
      }),
    );
    expect(phenomena()).toEqual([-5, -6]);
    await act(async () => usePreviewPhenomenon.setState({ phenomena: [] }));
    expect(phenomena()).toEqual([]);
    await unmount();
    spy.mockRestore();
  });
});

describe('useCosmosHost and the preview of an upgrade', () => {
  it('replaces the whole scene and its actors, and puts the real ones back', async () => {
    jest.mocked(sceneInput.set).mockClear();
    jest.mocked(sceneActors.set).mockClear();
    resetUiStore();
    resetGameStore(makeState({ generators: { fluctuation: 3 } }));
    const spy = jest
      .spyOn(AppState, 'addEventListener')
      .mockImplementation((() => ({ remove: jest.fn() })) as never);
    const { unmount } = await renderHook(() => useCosmosHost(false, true));
    const last = () => sets().at(-1)![0] as unknown as SceneInput;
    const actors = () => jest.mocked(sceneActors.set).mock.calls.at(-1)![0] as unknown as unknown[];
    const real = last();
    expect(actors()).toHaveLength(3);
    const scene = {
      era: 'stellar',
      stage: 'stellar',
      intensity: 0.5,
      planetFormed: false,
      life: 0,
      finaleReady: false,
      layers: ['starburst'],
      phenomena: [],
      traces: 0,
      surge: null,
      prologue: false,
      features: [],
      mechanics: NO_MECHANICS,
    } as const;
    await act(async () => useIdentityPreview.setState({ scene }));
    expect(last()).toMatchObject(scene);
    expect(actors().length).toBeGreaterThan(20);
    await act(async () => useIdentityPreview.setState({ scene: null }));
    expect(last()).toEqual(real);
    expect(actors()).toHaveLength(3);
    await unmount();
    spy.mockRestore();
  });
});

describe('useCosmosHost and the preview of a transition', () => {
  it('shows the transition scene over an upgrade preview and puts the real one back', async () => {
    jest.mocked(sceneInput.set).mockClear();
    resetUiStore();
    resetGameStore(makeState());
    const spy = jest
      .spyOn(AppState, 'addEventListener')
      .mockImplementation((() => ({ remove: jest.fn() })) as never);
    const { unmount } = await renderHook(() => useCosmosHost(false, true));
    const last = () => sets().at(-1)![0] as unknown as SceneInput;
    const real = last();
    await act(async () => useIdentityPreview.setState({ scene: previewSceneFor('solar') }));
    expect(last().era).toBe('solar');
    await act(async () => useTransitionPreview.setState({ scene: previewSceneFor('galactic') }));
    expect(last().era).toBe('galactic');
    await act(async () => useTransitionPreview.setState({ scene: null }));
    expect(last().era).toBe('solar');
    await act(async () => useIdentityPreview.setState({ scene: null }));
    expect(last()).toEqual(real);
    await unmount();
    spy.mockRestore();
  });
});

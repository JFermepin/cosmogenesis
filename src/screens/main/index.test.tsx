import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { makeState } from '@/engine/testing';
import { resetGameStore, useGameStore, type Notice } from '@/store/game-store';
import { resetUiStore, useUiStore } from '@/store/ui-store';
import { useIdentityPreview } from '@/visuals/identity-preview-store';
import { startSceneMeter, stopSceneMeter, useSceneMeter } from '@/visuals/perf/scene-meter-store';
import { getDirector } from '@/visuals/sequence/instance';
import { useTransitionPreview } from '@/visuals/transition-preview';
import { useCosmosHost } from '@/visuals/use-cosmos-host';
import es from '@/i18n/es.json';
import { setLanguage } from '@/i18n';
import { MainScreen } from './index';

let mockPathname = '/';
jest.mock('expo-router', () => ({ usePathname: () => mockPathname }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/visuals/use-cosmos-host', () => ({ useCosmosHost: jest.fn() }));
jest.mock('@/visuals/use-phenomenon-preview', () => ({ usePhenomenonPreview: jest.fn() }));
jest.mock('@/visuals/visual-bus', () => ({
  emitVisual: jest.fn(),
  uiShake: { set: jest.fn() },
  cosmosLayout: { set: jest.fn() },
}));
jest.mock('@/audio', () => ({ feedback: new Proxy({}, { get: () => jest.fn() }) }));
// Los hijos pesados no importan acá: solo cómo la pantalla le habla al anfitrión del cosmos.
jest.mock('@/components/hud', () => ({ Hud: () => null }));
jest.mock('@/components/sheet/bottom-sheet', () => ({ BottomSheet: () => null }));
jest.mock('@/components/settings-button', () => ({ SettingsButton: () => null }));
jest.mock('@/screens/logo/studio-logo', () => ({ StudioLogo: () => null }));
jest.mock('@/screens/prologue/prologue-screen', () => ({ PrologueScreen: () => null }));
jest.mock('@/screens/universe/cosmos-zone', () => ({ CosmosZone: () => null }));
jest.mock('@/visuals/cosmos-canvas', () => ({ CosmosCanvas: () => null }));
jest.mock('@/visuals/crt-overlay', () => ({ CrtOverlay: () => null }));
jest.mock('@/visuals/fx/fx-layer', () => ({ FxLayer: () => null }));
const mockSkipLayer = jest.fn(() => null);
jest.mock('@/visuals/fx/skip-layer', () => ({
  SkipLayer: () => mockSkipLayer(),
  skipGraceMs: () => 0,
}));
const mockTutorial = jest.fn((_props: { hidden?: boolean }) => null);
jest.mock('@/tutorial/tutorial-overlay', () => ({
  TutorialOverlay: (props: { hidden?: boolean }) => mockTutorial(props),
}));
jest.mock('@/tutorial/use-tutorial', () => ({ useTutorial: () => ({ skip: jest.fn() }) }));

const mockKeepAwake = jest.fn();
const mockRelease = jest.fn();
jest.mock('expo-keep-awake', () => ({
  useKeepAwake: () => {
    const { useEffect } = jest.requireActual<typeof import('react')>('react');
    useEffect(() => {
      mockKeepAwake();
      return () => {
        mockRelease();
      };
    }, []);
  },
}));

jest.setTimeout(30_000);

beforeEach(() => {
  resetUiStore();
  resetGameStore(makeState());
  jest.mocked(useCosmosHost).mockClear();
});

describe('MainScreen', () => {
  it('shows the timeline layer over the sheet and drops it when a sequence starts', async () => {
    setLanguage('es');
    mockPathname = '/';
    await render(<MainScreen />);
    await fireEvent(screen.getByTestId('main-root'), 'layout', {
      nativeEvent: { layout: { width: 400, height: 800 } },
    });
    expect(mockTutorial.mock.lastCall?.[0].hidden).toBe(false);
    expect(screen.queryByText(es.timeline.back)).toBeNull();
    const chrome = () => screen.getByTestId('main-chrome', { includeHiddenElements: true });
    const cosmos = () => screen.getByTestId('main-cosmos', { includeHiddenElements: true });
    expect(chrome().props.importantForAccessibility).toBe('auto');
    expect(cosmos().props.importantForAccessibility).toBe('auto');
    expect(cosmos().props.accessibilityElementsHidden).toBe(false);
    await act(async () => useUiStore.getState().setTimelineOpen(true));
    expect(screen.getByText(es.timeline.back)).toBeTruthy();
    // El HUD y la hoja quedan fuera del alcance de TalkBack y el tutorial se esconde.
    expect(chrome().props.importantForAccessibility).toBe('no-hide-descendants');
    expect(chrome().props.accessibilityElementsHidden).toBe(true);
    expect(cosmos().props.importantForAccessibility).toBe('no-hide-descendants');
    expect(cosmos().props.accessibilityElementsHidden).toBe(true);
    expect(mockTutorial.mock.lastCall?.[0].hidden).toBe(true);
    await act(async () => useUiStore.getState().setSequence('galaxy'));
    expect(useUiStore.getState().timelineOpen).toBe(false);
    expect(screen.queryByText(es.timeline.back)).toBeNull();
  });

  it('tells the cosmos host whether the canvas is in view, so it refreshes on return', async () => {
    mockPathname = '/';
    const view = await render(<MainScreen />);
    expect(jest.mocked(useCosmosHost).mock.lastCall?.[1]).toBe(true);
    mockPathname = '/settings';
    await view.rerender(<MainScreen />);
    expect(jest.mocked(useCosmosHost).mock.lastCall?.[1]).toBe(false);
  });

  it('stops the scene meter when the main screen is left, giving back the scene and the quality', async () => {
    mockPathname = '/';
    const view = await render(<MainScreen />);
    startSceneMeter();
    expect(useSceneMeter.getState().active).toBe(true);
    mockPathname = '/settings';
    await view.rerender(<MainScreen />);
    expect(useSceneMeter.getState().active).toBe(false);
    expect(useIdentityPreview.getState().scene).toBeNull();
    stopSceneMeter();
  });

  it('takes the cosmos out of reach during the finale, and only then among sequences', async () => {
    mockPathname = '/';
    const view = await render(<MainScreen />);
    const cosmos = () => screen.getByTestId('main-cosmos', { includeHiddenElements: true });
    await act(async () => useUiStore.getState().setSequence('galaxy'));
    expect(cosmos().props.pointerEvents).toBe('box-none');
    expect(cosmos().props.accessibilityElementsHidden).toBe(false);
    await act(async () => useUiStore.getState().setSequence('finale'));
    expect(cosmos().props.pointerEvents).toBe('none');
    expect(cosmos().props.importantForAccessibility).toBe('no-hide-descendants');
    expect(cosmos().props.accessibilityElementsHidden).toBe(true);
    await act(async () => useUiStore.getState().setSequence(null));
    expect(cosmos().props.pointerEvents).toBe('box-none');
    expect(cosmos().props.importantForAccessibility).toBe('auto');
    await view.unmount();
  });

  describe('the screen during the ending', () => {
    const play = (kind: 'finale' | 'galaxy' | null) =>
      act(async () => useUiStore.getState().setSequence(kind));
    beforeEach(() => {
      mockPathname = '/';
      mockKeepAwake.mockClear();
      mockRelease.mockClear();
    });

    it('stays on while the finale plays and only then', async () => {
      const view = await render(<MainScreen />);
      await play('galaxy');
      expect(mockKeepAwake).not.toHaveBeenCalled();
      await play('finale');
      expect(mockKeepAwake).toHaveBeenCalledTimes(1);
      expect(mockRelease).not.toHaveBeenCalled();
      await play(null);
      expect(mockRelease).toHaveBeenCalledTimes(1);
      await view.unmount();
    });

    it('is released when the screen unmounts in the middle of the finale', async () => {
      const view = await render(<MainScreen />);
      await play('finale');
      await view.unmount();
      expect(mockRelease).toHaveBeenCalledTimes(1);
    });
  });

  describe('the preview of a transition (Settings)', () => {
    const era = () => useTransitionPreview.getState().scene?.era ?? null;
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('plays the real transition between its two eras whatever era the player is in, and clears at the end', async () => {
      mockPathname = '/';
      const view = await render(<MainScreen />);
      await act(async () => useUiStore.getState().requestDevPreview('galaxy'));
      // Origen primero: el universo viejo que congela el renderer.
      expect(era()).toBe('stellar');
      expect(useUiStore.getState().sequence).toBeNull();
      await act(async () => {
        jest.advanceTimersByTime(1000);
      });
      expect(useUiStore.getState().sequence).toBe('galaxy');
      expect(era()).toBe('galactic');
      await act(async () => useUiStore.getState().setSequence(null));
      await act(async () => {
        jest.advanceTimersByTime(5000);
      });
      expect(useTransitionPreview.getState().scene).toBeNull();
      await view.unmount();
    });

    describe('of the ending, in a store build', () => {
      const originalDev = (globalThis as { __DEV__?: boolean }).__DEV__;
      const setDev = (value: boolean) => {
        (globalThis as { __DEV__?: boolean }).__DEV__ = value;
      };
      beforeEach(() => {
        setDev(false);
        mockPathname = '/';
        mockSkipLayer.mockClear();
      });
      afterEach(() => setDev(originalDev ?? true));

      const request = (kind: 'finale' | 'galaxy') =>
        act(async () => useUiStore.getState().requestDevPreview(kind));
      const tick = () =>
        act(async () => {
          jest.advanceTimersByTime(1000);
        });

      it('plays it without touching a game in another era, and lets the player skip it', async () => {
        const notices: Notice[] = [{ kind: 'saveBlocked' }];
        resetGameStore(makeState(), notices);
        const { game } = useGameStore.getState();
        const view = await render(<MainScreen />);
        await request('finale');
        expect(useTransitionPreview.getState().scene?.life).toBe(0);
        await tick();
        expect(useUiStore.getState().sequence).toBe('finale');
        expect(useTransitionPreview.getState().scene?.life).toBe(1);
        expect(mockSkipLayer).toHaveBeenCalled();
        await act(async () => getDirector()?.skip());
        expect(useUiStore.getState().sequence).toBeNull();
        expect(useTransitionPreview.getState().scene).toBeNull();
        expect(useGameStore.getState().game).toBe(game);
        expect(useGameStore.getState().notices).toBe(notices);
        await view.unmount();
      });

      it('starts from the living Earth when the player already has the first cell', async () => {
        resetGameStore(makeState({ era: 'livingEarth', projects: ['firstCell'] }));
        const view = await render(<MainScreen />);
        await request('finale');
        expect(useTransitionPreview.getState().scene?.life).toBe(1);
        await view.unmount();
      });

      it('keeps ignoring any other preview', async () => {
        const view = await render(<MainScreen />);
        await request('galaxy');
        await tick();
        expect(useTransitionPreview.getState().scene).toBeNull();
        expect(useUiStore.getState().sequence).toBeNull();
        await view.unmount();
      });
    });

    it('clears the forced scene when the main screen is left', async () => {
      mockPathname = '/';
      const view = await render(<MainScreen />);
      await act(async () => useUiStore.getState().requestDevPreview('dawn'));
      expect(era()).toBe('galactic');
      mockPathname = '/settings';
      await view.rerender(<MainScreen />);
      expect(useTransitionPreview.getState().scene).toBeNull();
      await view.unmount();
    });
  });
});

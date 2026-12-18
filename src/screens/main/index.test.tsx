import { render } from '@testing-library/react-native';
import { makeState } from '@/engine/testing';
import { resetGameStore } from '@/store/game-store';
import { resetUiStore } from '@/store/ui-store';
import { useIdentityPreview } from '@/visuals/identity-preview-store';
import { startSceneMeter, stopSceneMeter, useSceneMeter } from '@/visuals/perf/scene-meter-store';
import { useCosmosHost } from '@/visuals/use-cosmos-host';
import { MainScreen } from './index';

let mockPathname = '/';
jest.mock('expo-router', () => ({ usePathname: () => mockPathname }));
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
jest.mock('@/visuals/fx/skip-layer', () => ({ SkipLayer: () => null, skipGraceMs: () => 0 }));
jest.mock('@/tutorial/tutorial-overlay', () => ({ TutorialOverlay: () => null }));
jest.mock('@/tutorial/use-tutorial', () => ({ useTutorial: () => ({ skip: jest.fn() }) }));

jest.setTimeout(30_000);

beforeEach(() => {
  resetUiStore();
  resetGameStore(makeState());
  jest.mocked(useCosmosHost).mockClear();
});

describe('MainScreen', () => {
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
});

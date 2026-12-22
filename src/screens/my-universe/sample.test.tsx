import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { setLanguage } from '@/i18n';
import es from '@/i18n/es.json';
import { makeState } from '@/engine/testing';
import { resetGameStore, useGameStore } from '@/store/game-store';
import { AllUniversesScreen } from './all-universes';
import { MyUniverseScreen } from './index';

let mockParams: { sample?: string } = {};
let mockPerfEnabled = false;
jest.mock('@/visuals/perf/enabled', () => ({
  get PERF_ENABLED() {
    return mockPerfEnabled;
  },
}));
jest.mock('@/visuals/universe/universe-canvas', () => ({ UniverseCanvas: () => null }));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn() },
  usePathname: () => '/my-universe',
  useLocalSearchParams: () => mockParams,
}));
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }: { children: unknown }) => children,
  usePanGesture: () => ({}),
}));
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) => fn(...args),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.setTimeout(30_000);

const originalDev = (globalThis as { __DEV__?: boolean }).__DEV__;
const setDev = (value: boolean) => {
  (globalThis as { __DEV__?: boolean }).__DEV__ = value;
};

beforeAll(() => setLanguage('es'));
beforeEach(() => {
  mockParams = { sample: '1' };
  mockPerfEnabled = false;
  setDev(true);
  jest.mocked(router.push).mockClear();
  resetGameStore({ ...makeState({ era: 'quantum' }), bigBangDone: true });
});
afterEach(() => setDev(originalDev ?? true));

/** La muestra está en la Tierra viva; la partida real, en la Cuántica. */
const inSample = () => screen.queryByText(es.era.livingEarth.name) !== null;

describe('Mi universo with the sample game', () => {
  it('shows the sample without touching the real game', async () => {
    const { game } = useGameStore.getState();
    await render(<MyUniverseScreen />);
    expect(inSample()).toBe(true);
    expect(useGameStore.getState().game).toBe(game);
  });

  it('keeps the sample when opening the full list', async () => {
    await render(<MyUniverseScreen />);
    await fireEvent.press(screen.getByTestId('era-dot-hit-bigBang'));
    // El doble de la reacción corre tras cada render.
    await screen.rerender(<MyUniverseScreen />);
    await fireEvent.press(screen.getByText(es.myUniverse.tab.history));
    await fireEvent.press(screen.getByText(es.myUniverse.seeAll));
    expect(router.push).toHaveBeenCalledWith('/my-universe/all?sample=1');
  });

  it('lists the universes of the sample', async () => {
    const { game } = useGameStore.getState();
    await render(<AllUniversesScreen />);
    expect(screen.getAllByTestId('universe-row').length).toBeGreaterThan(8);
    expect(useGameStore.getState().game).toBe(game);
  });

  it('also works in the perf build', async () => {
    setDev(false);
    mockPerfEnabled = true;
    await render(<MyUniverseScreen />);
    expect(inSample()).toBe(true);
  });

  it('ignores the parameter in a store build', async () => {
    setDev(false);
    await render(<MyUniverseScreen />);
    expect(inSample()).toBe(false);
    expect(screen.getByText(es.era.quantum.name)).toBeTruthy();
  });

  it('shows the real game without the parameter', async () => {
    mockParams = {};
    await render(<MyUniverseScreen />);
    expect(inSample()).toBe(false);
  });
});

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import { feedback } from '@/audio';
import es from '@/i18n/es.json';
import { setLanguage } from '@/i18n';
import { TICK_MS } from '@/store/game-loop';
import { useGameStore } from '@/store/game-store';
import { saveNow, startGame } from '@/store/persistence';
import { AUTOSAVE_MS, resetLeftAtForTests } from '@/store/use-persistence';
import RootLayout from '@/app/_layout';

// El primer render en frío (sin caché de Jest) tarda varios segundos: transforma React Native.
jest.setTimeout(30_000);

/** Permite romper la interfaz desde el test. */
let mockCrash: () => void;

jest.mock('@sentry/react-native', () => {
  // El mock global no atrapa errores: acá hace falta un error boundary de verdad.
  const { Component } = require('react');
  class ErrorBoundary extends Component<any, { failed: boolean }> {
    state = { failed: false };
    static getDerivedStateFromError() {
      return { failed: true };
    }
    render() {
      if (!this.state.failed) return this.props.children;
      return this.props.fallback({ resetError: () => this.setState({ failed: false }) });
    }
  }
  return { ErrorBoundary, wrap: (component: unknown) => component };
});
jest.mock('expo-router/stack', () => {
  const { useState } = require('react');
  function Stack() {
    const [broken, setBroken] = useState(false);
    mockCrash = () => setBroken(true);
    if (broken) throw new Error('ui crash');
    return null;
  }
  Stack.Screen = () => null;
  return { Stack };
});
jest.mock('expo-router/react-navigation', () => ({
  DarkTheme: { colors: {} },
  ThemeProvider: ({ children }: { children: unknown }) => children,
}));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('@/screens/logo/studio-logo', () => ({ StudioLogo: () => null }));
jest.mock('@/components/notice-host', () => ({ NoticeHost: () => null }));
jest.mock('@/services/sentry', () => ({ initSentry: jest.fn() }));
jest.mock('@/store/persistence', () => ({ startGame: jest.fn(), saveNow: jest.fn() }));
jest.mock('@/audio', () => ({
  feedback: {
    setSettings: jest.fn(),
    setEra: jest.fn(),
    startMusic: jest.fn(),
    stopMusic: jest.fn(),
    pause: jest.fn(),
    resume: jest.fn(),
  },
}));

/** Se lee antes de cualquier render: startGame corre al importar el layout. */
const startedOnImport = jest.mocked(startGame).mock.calls.length;

let listeners: Set<(next: AppStateStatus) => void>;
let advance: jest.Mock;
const realAdvance = useGameStore.getState().advance;
const emit = (next: AppStateStatus) =>
  act(() => {
    AppState.currentState = next;
    listeners.forEach((listener) => listener(next));
  });
const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms));

beforeAll(() => setLanguage('es'));
beforeEach(() => {
  jest.useFakeTimers();
  listeners = new Set();
  AppState.currentState = 'active';
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    listeners.add(listener);
    return { remove: () => listeners.delete(listener) } as never;
  });
  // React reporta por consola el error que atrapa el boundary: es el esperado.
  jest.spyOn(console, 'error').mockImplementation(() => {});
  advance = jest.fn();
  useGameStore.setState({ advance });
  jest.mocked(saveNow).mockClear();
  jest.mocked(feedback.setSettings).mockClear();
  resetLeftAtForTests();
});
afterEach(() => {
  useGameStore.setState({ advance: realAdvance });
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('game runtime in the root layout', () => {
  it('starts the game when the layout is imported, before the first render', () => {
    expect(startedOnImport).toBe(1);
  });

  it('runs the loop, the autosave, the background save and the audio settings', async () => {
    await render(<RootLayout />);
    expect(feedback.setSettings).toHaveBeenCalled();
    await wait(TICK_MS);
    expect(advance).toHaveBeenCalled();
    await wait(AUTOSAVE_MS);
    expect(saveNow).toHaveBeenCalledTimes(1);
    await emit('background');
    expect(saveNow).toHaveBeenCalledTimes(2);
  });

  it('stops the loop and every save when the interface crashes', async () => {
    await render(<RootLayout />);
    await act(() => mockCrash());
    expect(screen.getByText(es.errorBoundary.title)).toBeOnTheScreen();
    advance.mockClear();
    jest.mocked(saveNow).mockClear();
    await wait(AUTOSAVE_MS * 2);
    await emit('background');
    expect(advance).not.toHaveBeenCalled();
    expect(saveNow).not.toHaveBeenCalled();
    expect(listeners.size).toBe(0);
  });

  it('starts them again after retrying, without starting the game twice', async () => {
    await render(<RootLayout />);
    await act(() => mockCrash());
    await fireEvent.press(screen.getByText(es.errorBoundary.retry));
    advance.mockClear();
    jest.mocked(saveNow).mockClear();
    await wait(AUTOSAVE_MS);
    expect(advance).toHaveBeenCalled();
    expect(saveNow).toHaveBeenCalledTimes(1);
    expect(startGame).toHaveBeenCalledTimes(1);
  });
});

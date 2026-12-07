import { makeState } from '@/engine/testing';
import { AUTOSAVE_MS, resetLeftAtForTests, usePersistence } from './use-persistence';
import { resetGameStore, useGameStore } from './game-store';
import { saveNow } from './persistence';

type Listener = (state: string) => void;
const mockAppState = {
  currentState: 'active',
  listener: null as Listener | null,
  remove: jest.fn(),
};

// OJO: este mock de `react` solo implementa useEffect; si el hook pasa a usar otro hook
// (useRef, useCallback...) el test se rompe y hay que ampliarlo.
let mockCleanup: (() => void) | undefined;
jest.mock('react', () => ({
  useEffect: (fn: () => () => void) => {
    mockCleanup = fn();
  },
}));
jest.mock('react-native', () => ({
  AppState: {
    get currentState() {
      return mockAppState.currentState;
    },
    addEventListener: (_: string, l: Listener) => {
      mockAppState.listener = l;
      return { remove: mockAppState.remove };
    },
  },
}));
jest.mock('./persistence', () => ({ saveNow: jest.fn() }));

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(0);
  mockAppState.currentState = 'active';
  jest.mocked(saveNow).mockClear();
  mockCleanup?.();
  resetLeftAtForTests();
  usePersistence();
});
afterEach(() => {
  mockCleanup?.();
  mockCleanup = undefined;
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('usePersistence', () => {
  it('autosaves every interval while active', () => {
    jest.advanceTimersByTime(AUTOSAVE_MS * 2);
    expect(saveNow).toHaveBeenCalledTimes(2);
  });

  it('does not autosave in the background', () => {
    mockAppState.currentState = 'background';
    jest.advanceTimersByTime(AUTOSAVE_MS);
    expect(saveNow).not.toHaveBeenCalled();
  });

  it('saves when leaving and credits the time away when returning', () => {
    const applyOffline = jest.fn();
    jest.spyOn(useGameStore, 'getState').mockReturnValue({ applyOffline } as never);
    mockAppState.listener!('background');
    expect(saveNow).toHaveBeenCalledTimes(1);
    jest.setSystemTime(60_000);
    mockAppState.listener!('active');
    expect(applyOffline).toHaveBeenCalledWith(60);
    expect(saveNow).toHaveBeenCalledTimes(2);
  });

  it('does not credit anything for active without a previous leave', () => {
    const applyOffline = jest.fn();
    jest.spyOn(useGameStore, 'getState').mockReturnValue({ applyOffline } as never);
    mockAppState.listener!('active');
    expect(applyOffline).not.toHaveBeenCalled();
  });

  it('keeps the first leave time across inactive then background', () => {
    const applyOffline = jest.fn();
    jest.spyOn(useGameStore, 'getState').mockReturnValue({ applyOffline } as never);
    mockAppState.listener!('inactive');
    jest.setSystemTime(5_000);
    mockAppState.listener!('background');
    jest.setSystemTime(10_000);
    mockAppState.listener!('active');
    expect(applyOffline).toHaveBeenCalledWith(10);
  });

  it('cleans up the interval and the subscription', () => {
    mockCleanup?.();
    mockCleanup = undefined;
    expect(mockAppState.remove).toHaveBeenCalled();
    jest.advanceTimersByTime(AUTOSAVE_MS);
    expect(saveNow).not.toHaveBeenCalled();
  });

  it('keeps the time away when the effect remounts between background and active', () => {
    const applyOffline = jest.fn();
    jest.spyOn(useGameStore, 'getState').mockReturnValue({ applyOffline } as never);
    mockAppState.listener!('background');
    mockCleanup?.();
    jest.setSystemTime(30_000);
    usePersistence();
    mockAppState.listener!('active');
    expect(applyOffline).toHaveBeenCalledWith(30);
    mockAppState.listener!('active');
    expect(applyOffline).toHaveBeenCalledTimes(1);
  });

  it('credits the time away on mount if the active event arrived while unmounted', () => {
    const applyOffline = jest.fn();
    jest.spyOn(useGameStore, 'getState').mockReturnValue({ applyOffline } as never);
    mockAppState.listener!('background');
    mockCleanup?.();
    jest.setSystemTime(30_000);
    mockAppState.currentState = 'active'; // el evento se emitió sin hook montado
    usePersistence();
    expect(applyOffline).toHaveBeenCalledTimes(1);
    expect(applyOffline).toHaveBeenCalledWith(30);
    // una salida/regreso posterior acredita solo el intervalo nuevo
    jest.setSystemTime(40_000);
    mockAppState.listener!('background');
    jest.setSystemTime(45_000);
    mockAppState.listener!('active');
    expect(applyOffline).toHaveBeenCalledTimes(2);
    expect(applyOffline).toHaveBeenLastCalledWith(5);
  });

  it('credits the time spent unmounted (UI crash), even if the app went to the background', () => {
    const applyOffline = jest.fn();
    jest.spyOn(useGameStore, 'getState').mockReturnValue({ applyOffline } as never);
    mockCleanup?.(); // la interfaz se cae con la app activa: ya no se escucha a AppState
    jest.setSystemTime(2 * 3600_000);
    usePersistence();
    expect(applyOffline).toHaveBeenCalledTimes(1);
    expect(applyOffline).toHaveBeenCalledWith(7200);
    mockAppState.listener!('active');
    expect(applyOffline).toHaveBeenCalledTimes(1);
  });

  it('an immediate remount shows no offline summary', () => {
    resetGameStore(makeState({ generators: { fluctuation: 10 } }));
    mockCleanup?.();
    jest.setSystemTime(5);
    usePersistence();
    expect(useGameStore.getState().notices).toEqual([]);
  });
});

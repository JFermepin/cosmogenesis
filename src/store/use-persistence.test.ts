import { AUTOSAVE_MS, usePersistence } from './use-persistence';
import { useGameStore } from './game-store';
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
});

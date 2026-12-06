import { TICK_MS } from './game-loop';
import { useGameStore } from './game-store';
import { useGameLoop } from './use-game-loop';

type Listener = (state: string) => void;
const mockAppState = { currentState: 'active', listener: null as Listener | null };

// OJO: este mock de `react` solo implementa useEffect; si el hook usa otro hook, ampliarlo.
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
      return { remove: jest.fn() };
    },
  },
}));

let now = 0;
let advance: jest.Mock;
beforeEach(() => {
  jest.useFakeTimers();
  now = 0;
  jest.spyOn(performance, 'now').mockImplementation(() => now);
  advance = jest.fn();
  jest.spyOn(useGameStore, 'getState').mockReturnValue({ advance } as never);
  mockAppState.currentState = 'active';
  useGameLoop();
});
afterEach(() => {
  mockCleanup?.();
  mockCleanup = undefined;
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const tick = (ms = TICK_MS) => {
  now += ms;
  jest.advanceTimersByTime(ms);
};

describe('useGameLoop', () => {
  it('advances the game while active', () => {
    tick();
    expect(advance).toHaveBeenCalledTimes(1);
    expect(advance.mock.calls[0][0]).toBeCloseTo(TICK_MS / 1000);
  });

  it('does not advance outside the active state', () => {
    mockAppState.currentState = 'background';
    tick();
    tick();
    expect(advance).not.toHaveBeenCalled();
  });

  it('restarts the clock when coming back, so the first dt is small', () => {
    mockAppState.currentState = 'background';
    tick();
    now += 60_000; // timers congelados: el reloj sigue corriendo
    mockAppState.currentState = 'active';
    mockAppState.listener!('active');
    tick();
    expect(advance).toHaveBeenCalledTimes(1);
    expect(advance.mock.calls[0][0]).toBeCloseTo(TICK_MS / 1000);
  });
});

import { PHENOMENON } from '@/engine';
import { TICK_MS } from './game-loop';
import { useGameStore } from './game-store';
import { useUiStore } from './ui-store';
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
let echoes: unknown[] = [];
let phenomena: { era: string; appearedAt: number; n: number; slot: number }[] = [];
const shown = (n: number, slot = n - 1) => ({ era: 'quantum', appearedAt: 0, n, slot });
beforeEach(() => {
  jest.useFakeTimers();
  now = 0;
  phenomena = [];
  echoes = [];
  jest.spyOn(performance, 'now').mockImplementation(() => now);
  advance = jest.fn();
  jest.spyOn(useGameStore, 'getState').mockReturnValue({
    advance,
    get game() {
      return { stats: { phenomena, echoes } };
    },
  } as never);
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

  describe('dev speed', () => {
    afterEach(() => useUiStore.getState().setDevSpeed(1));

    it('runs at the chosen speed with no phenomenon on screen', () => {
      useUiStore.getState().setDevSpeed(10);
      tick();
      expect(advance.mock.calls[0][0]).toBeCloseTo((TICK_MS / 1000) * 10);
    });

    it('splits a fast tick into steps shorter than the phenomenon lifetime', () => {
      useUiStore.getState().setDevSpeed(100);
      tick();
      // 0,1 s reales a ×100 = 10 s de juego: nunca un solo salto que se coma un fenómeno entero.
      const steps = advance.mock.calls.map(([dt]) => dt as number);
      expect(steps.length).toBeGreaterThan(1);
      expect(steps.reduce((a, b) => a + b, 0)).toBeCloseTo((TICK_MS / 1000) * 100);
      for (const dt of steps) expect(dt).toBeLessThan(PHENOMENON.visibleSeconds);
    });

    it('stops the rest of the tick when a phenomenon appears and goes on at x1', () => {
      useUiStore.getState().setDevSpeed(100);
      advance.mockImplementationOnce(() => {
        phenomena = [shown(1)];
      });
      tick();
      expect(advance).toHaveBeenCalledTimes(1);
      tick();
      expect(advance).toHaveBeenCalledTimes(2);
      expect(advance.mock.calls[1][0]).toBeCloseTo(TICK_MS / 1000);
    });

    it('outside dev speed it is a single advance of dt', () => {
      tick();
      expect(advance).toHaveBeenCalledTimes(1);
    });

    it('drops to x1 while a phenomenon is visible and goes back when it leaves', () => {
      useUiStore.getState().setDevSpeed(10);
      phenomena = [shown(1), shown(2)];
      tick();
      expect(advance.mock.calls[0][0]).toBeCloseTo(TICK_MS / 1000);
      phenomena = [];
      tick();
      expect(advance.mock.calls[1][0]).toBeCloseTo((TICK_MS / 1000) * 10);
    });

    it('drops to x1 while an echo is about to surface and goes back when it does', () => {
      useUiStore.getState().setDevSpeed(10);
      echoes = [{ era: 'quantum', at: 5, slot: 1 }];
      tick();
      expect(advance.mock.calls[0][0]).toBeCloseTo(TICK_MS / 1000);
      echoes = [];
      tick();
      expect(advance.mock.calls[1][0]).toBeCloseTo((TICK_MS / 1000) * 10);
    });
  });
});

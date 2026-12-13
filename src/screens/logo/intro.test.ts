import { resetUiStore, useUiStore } from '@/store/ui-store';
import { revealHoldMs, revealSeconds } from './intro-model';
import { skipIntro, startIntro } from './intro';

const mockSet = jest.fn();
const mockEmit = jest.fn();
jest.mock('@/visuals/visual-bus', () => ({
  introGate: { set: (...args: unknown[]) => mockSet(...args) },
  emitVisual: (...args: unknown[]) => mockEmit(...args),
}));

beforeEach(() => {
  resetUiStore();
  mockSet.mockClear();
  mockEmit.mockClear();
});

describe('startIntro', () => {
  it('en el prólogo anota la corrida y le avisa al renderer con la espera del logo', () => {
    startIntro('prologue', false);
    const run = useUiStore.getState().intro;
    expect(run).toMatchObject({ holdMs: revealHoldMs(false), seconds: revealSeconds(false) });
    expect(mockSet).toHaveBeenCalledWith(
      expect.objectContaining({ holdMs: revealHoldMs(false), seconds: revealSeconds(false) }),
    );
  });

  it('cada arranque trae un id nuevo y saltear el logo quita la espera', () => {
    startIntro('prologue', false);
    startIntro('prologue', false, true);
    const [first, second] = mockSet.mock.calls.map(([gate]) => gate);
    expect(second.id).toBeGreaterThan(first.id);
    expect(second.holdMs).toBe(0);
  });

  it('al retomar una partida no hay nada que revelar', () => {
    startIntro('resume', false);
    expect(useUiStore.getState().intro).toBeNull();
    expect(mockSet).not.toHaveBeenCalled();
  });
});

describe('skipIntro', () => {
  it('manda el salteo al renderer y borra la corrida', () => {
    startIntro('prologue', false);
    skipIntro();
    expect(mockEmit).toHaveBeenCalledWith({ type: 'introSkip' });
    expect(useUiStore.getState().intro).toBeNull();
  });
});

import { act, renderHook } from '@testing-library/react-native';
import type { SequenceKind } from '@/visuals/visual-events';
import { crunchFallMs } from './prologue-model';
import { useCrunchFall } from './use-crunch-fall';

// El primer render en frío (sin caché de Jest) tarda varios segundos: transforma React Native.
jest.setTimeout(30_000);

interface Props {
  done: boolean;
  sequence: SequenceKind | null;
}

const setup = (initial: Props) =>
  renderHook((p: Props) => useCrunchFall(p.done, false, p.sequence), { initialProps: initial });

describe('useCrunchFall', () => {
  afterEach(() => jest.useRealTimers());

  it('is false at rest and when a game is loaded in the middle of the prologue', async () => {
    const { result } = await setup({ done: false, sequence: null });
    expect(result.current).toBe(false);
  });

  it('a crunch holds the prologue back until the director closes the sequence', async () => {
    const { result, rerender } = await setup({ done: true, sequence: null });
    // El estado nuevo llega (y, en el mismo render, ni un frame del prólogo).
    await rerender({ done: false, sequence: null });
    expect(result.current).toBe(true);
    await rerender({ done: false, sequence: 'crunch' });
    expect(result.current).toBe(true);
    // Fin natural o salteo: el director deja la secuencia en null.
    await rerender({ done: false, sequence: null });
    expect(result.current).toBe(false);
  });

  it('another sequence replacing the crunch also releases the prologue', async () => {
    const { result, rerender } = await setup({ done: true, sequence: null });
    await rerender({ done: false, sequence: 'crunch' });
    await rerender({ done: false, sequence: 'cooling' });
    expect(result.current).toBe(false);
  });

  it('falls back to the timer when the sequence never shows up (no director)', async () => {
    jest.useFakeTimers();
    const { result, rerender } = await setup({ done: true, sequence: null });
    await rerender({ done: false, sequence: null });
    expect(result.current).toBe(true);
    await act(() => jest.advanceTimersByTime(crunchFallMs(false) - 1));
    expect(result.current).toBe(true);
    await act(() => jest.advanceTimersByTime(1));
    expect(result.current).toBe(false);
  });
});

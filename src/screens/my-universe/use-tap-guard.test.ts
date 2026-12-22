import { renderHook } from '@testing-library/react-native';
import { useTapGuard } from './use-tap-guard';

describe('useTapGuard', () => {
  const now = jest.spyOn(Date, 'now');
  afterAll(() => now.mockRestore());

  const guard = async () => {
    const action = jest.fn();
    const { result } = await renderHook(() => useTapGuard(action));
    const tap = (at: number) => {
      now.mockReturnValue(at);
      result.current();
    };
    return { action, tap };
  };

  it('runs once for a double tap and again later', async () => {
    const { action, tap } = await guard();
    tap(10_000);
    tap(10_200);
    expect(action).toHaveBeenCalledTimes(1);
    tap(10_800);
    expect(action).toHaveBeenCalledTimes(2);
  });

  it('keeps answering after the phone clock is set back', async () => {
    const { action, tap } = await guard();
    tap(100_000);
    tap(40_000);
    expect(action).toHaveBeenCalledTimes(2);
  });
});

import { measureInWindowOnce } from './measure';

type Callback = (x: number, y: number, w: number, h: number) => void;

function view(respond?: (callback: Callback) => void) {
  return { measureInWindow: jest.fn((callback: Callback) => respond?.(callback)) };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('measureInWindowOnce', () => {
  it('reports a valid measurement once', () => {
    const onResult = jest.fn();
    measureInWindowOnce(
      view((cb) => cb(10, 20, 100, 40)),
      onResult,
    );
    jest.advanceTimersByTime(1000);
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(onResult).toHaveBeenCalledWith({ x: 10, y: 20, width: 100, height: 40 });
  });

  it.each([
    ['undefined', [undefined, undefined, undefined, undefined]],
    ['NaN', [NaN, 1, 10, 10]],
    ['all zero', [0, 0, 0, 0]],
    ['empty size', [5, 5, 0, 0]],
  ])('reports null for an invalid measurement (%s)', (_name, args) => {
    const onResult = jest.fn();
    measureInWindowOnce(
      view((cb) => (cb as (...a: unknown[]) => void)(...args)),
      onResult,
    );
    jest.advanceTimersByTime(1000);
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(onResult).toHaveBeenCalledWith(null);
  });

  it('reports null when the view never answers', () => {
    const onResult = jest.fn();
    measureInWindowOnce(view(), onResult, 150);
    jest.advanceTimersByTime(149);
    expect(onResult).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(onResult).toHaveBeenCalledWith(null);
  });

  it('ignores a late answer after giving up', () => {
    const onResult = jest.fn();
    let late: Callback | undefined;
    measureInWindowOnce(
      view((cb) => (late = cb)),
      onResult,
      150,
    );
    jest.advanceTimersByTime(150);
    late?.(1, 2, 3, 4);
    expect(onResult).toHaveBeenCalledTimes(1);
  });

  it('reports null without a view or when measuring throws', () => {
    const onResult = jest.fn();
    measureInWindowOnce(null, onResult);
    measureInWindowOnce(
      view(() => {
        throw new Error('boom');
      }),
      onResult,
    );
    expect(onResult).toHaveBeenCalledTimes(2);
    expect(onResult).toHaveBeenNthCalledWith(1, null);
    expect(onResult).toHaveBeenNthCalledWith(2, null);
  });
});

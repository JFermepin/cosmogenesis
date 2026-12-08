import { allowFlash, type FlashKind } from './flash-limiter';

function run(times: readonly number[], kind: FlashKind = 'normal') {
  let history: readonly number[] = [];
  const allowed = times.map((now) => {
    const result = allowFlash(history, now, kind);
    history = result.history;
    return result.allowed;
  });
  return { allowed, history };
}

describe('allowFlash', () => {
  it('rejects the fourth flash within one second', () => {
    expect(run([0, 100, 200, 999]).allowed).toEqual([true, true, true, false]);
  });

  it('allows a new flash once the oldest is a second old', () => {
    expect(run([0, 100, 200, 1000]).allowed).toEqual([true, true, true, true]);
  });

  it('does not count rejected flashes', () => {
    const { allowed, history } = run([0, 100, 200, 300, 400, 1000]);
    expect(allowed).toEqual([true, true, true, false, false, true]);
    expect(history).toEqual([100, 200, 1000]);
  });

  it('applies the limit to the Big Bang too', () => {
    const { history } = run([0, 100, 200]);
    expect(allowFlash(history, 300, 'bigBang').allowed).toBe(false);
  });

  it('caps the opacity at 0.6, and 0.9 for a Big Bang longer than 0.5 s', () => {
    expect(allowFlash([], 0, 'normal')).toMatchObject({ opacity: 0.6 });
    const bang = allowFlash([], 0, 'bigBang');
    expect(bang).toMatchObject({ opacity: 0.9 });
    expect(bang.allowed && bang.durationMs).toBeGreaterThan(500);
  });

  it('does not mutate the history it receives', () => {
    const history = Object.freeze([0]);
    expect(allowFlash(history, 10, 'normal').history).toEqual([0, 10]);
  });
});

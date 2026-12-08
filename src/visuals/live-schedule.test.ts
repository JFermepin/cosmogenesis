import { createScheduler } from './live-schedule';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('createScheduler', () => {
  it('runs a step after its delay', () => {
    const scheduler = createScheduler(jest.fn());
    const run = jest.fn();
    scheduler.schedule(run, 500);
    jest.advanceTimersByTime(499);
    expect(run).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('catches and reports a step that throws', () => {
    const report = jest.fn();
    const scheduler = createScheduler(report);
    scheduler.schedule(() => {
      throw new Error('boom');
    }, 10);
    expect(() => jest.advanceTimersByTime(10)).not.toThrow();
    expect(report).toHaveBeenCalledWith('live step failed', expect.anything());
  });

  it('clear cancels the pending steps', () => {
    const scheduler = createScheduler(jest.fn());
    const run = jest.fn();
    scheduler.schedule(run, 500);
    scheduler.clear();
    jest.advanceTimersByTime(1000);
    expect(run).not.toHaveBeenCalled();
  });
});

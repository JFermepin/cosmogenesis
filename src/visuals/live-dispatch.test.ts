import { createInitialState } from '@/engine';
import { createDirector } from './sequence/director';
import { createScheduler } from './live-schedule';
import { createLiveHandler, type LiveDeps } from './live-dispatch';

const base = createInitialState();

function deps(live = true): jest.Mocked<LiveDeps> {
  return {
    isLive: jest.fn(() => live),
    isActive: jest.fn(() => true),
    reduceMotion: jest.fn(() => false),
    emit: jest.fn(),
    title: jest.fn(),
    flash: jest.fn(),
    sound: jest.fn(),
    schedule: jest.fn(),
    fallback: jest.fn(),
    skipSequence: jest.fn(),
  };
}

const milestone = {
  prev: base,
  next: base,
  events: { eras: [], milestones: ['firstHadron' as const] },
  crunch: false,
};

describe('createLiveHandler', () => {
  it('animates nothing and handles nothing outside Universe', () => {
    const d = deps(false);
    expect(createLiveHandler(d)(milestone)).toEqual({ eras: [], milestones: [] });
    expect(d.emit).not.toHaveBeenCalled();
  });

  it('runs the immediate steps and reports them handled', () => {
    const d = deps();
    expect(createLiveHandler(d)(milestone).milestones).toEqual(['firstHadron']);
    expect(d.emit).toHaveBeenCalledWith({ type: 'bursts', count: 5, shake: 0.6 });
    expect(d.title).toHaveBeenCalledWith({ key: 'fx.milestone', id: 'firstHadron' });
    expect(d.sound).toHaveBeenCalledWith({ kind: 'milestone', id: 'firstHadron' });
    expect(d.flash).toHaveBeenCalledWith('normal');
  });

  it('schedules the delayed steps', () => {
    const d = deps();
    createLiveHandler(d)({
      prev: base,
      next: base,
      events: { eras: [], milestones: [] },
      crunch: true,
    });
    expect(d.schedule).toHaveBeenCalledWith(expect.any(Function), 1400);
  });

  it('animates a crunch from any tab while the app is active', () => {
    const d = deps(false);
    createLiveHandler(d)({
      prev: base,
      next: base,
      events: { eras: [], milestones: [] },
      crunch: true,
    });
    expect(d.emit).toHaveBeenCalledWith({ type: 'crunch' });
  });

  const crunchChange = {
    prev: base,
    next: base,
    events: { eras: [], milestones: [] },
    crunch: true,
  };

  it('a deferred step does not run once the view is no longer live', () => {
    const d = deps();
    createLiveHandler(d)(crunchChange);
    d.emit.mockClear();
    d.isActive.mockReturnValue(false);
    d.schedule.mock.calls[0][0]();
    expect(d.title).not.toHaveBeenCalled();
  });

  it('a deferred step of a non-crunch change asks isLive again', () => {
    const d = deps();
    createLiveHandler(d)({
      prev: base,
      next: base,
      events: { eras: ['planet'], milestones: ['stardust'] },
      crunch: false,
    });
    d.title.mockClear();
    // El último paso diferido es el título de la era, escalonado tras el del hito.
    const titleStep = d.schedule.mock.calls[d.schedule.mock.calls.length - 1][0];
    d.isLive.mockReturnValue(false);
    titleStep();
    expect(d.title).not.toHaveBeenCalled();
    d.isLive.mockReturnValue(true);
    titleStep();
    expect(d.title).toHaveBeenCalled();
  });

  it('a crunch drops the deferred steps of the older universe', () => {
    const d = deps();
    const handler = createLiveHandler(d);
    handler({
      prev: base,
      next: base,
      events: { eras: ['planet'], milestones: ['stardust'] },
      crunch: false,
    });
    const stale = d.schedule.mock.calls[0][0];
    handler(crunchChange);
    d.sound.mockClear();
    stale();
    expect(d.sound).not.toHaveBeenCalled();
    // El paso diferido del propio crunch sí corre.
    const own = d.schedule.mock.calls[d.schedule.mock.calls.length - 1][0];
    own();
    expect(d.flash).toHaveBeenCalledWith('bigBang');
  });

  it('a deferred title that is no longer live is queued as a notice instead', () => {
    const d = deps();
    createLiveHandler(d)({
      prev: base,
      next: base,
      events: { eras: ['planet'], milestones: ['stardust'] },
      crunch: false,
    });
    const titleStep = d.schedule.mock.calls[d.schedule.mock.calls.length - 1][0];
    d.isLive.mockReturnValue(false);
    titleStep();
    expect(d.title).not.toHaveBeenCalledWith({ key: 'fx.newEra', era: 'planet' });
    expect(d.fallback).toHaveBeenCalledWith({ kind: 'era', id: 'planet' });
  });

  it('a deferred title from an older universe is not queued', () => {
    const d = deps();
    const handler = createLiveHandler(d);
    handler({
      prev: base,
      next: base,
      events: { eras: ['planet'], milestones: ['stardust'] },
      crunch: false,
    });
    const stale = d.schedule.mock.calls[d.schedule.mock.calls.length - 1][0];
    handler(crunchChange);
    d.isLive.mockReturnValue(false);
    stale();
    expect(d.fallback).not.toHaveBeenCalled();
  });

  it('the generation advances on a crunch even when nothing is animated', () => {
    const d = deps();
    const handler = createLiveHandler(d);
    handler({
      prev: base,
      next: base,
      events: { eras: ['planet'], milestones: ['stardust'] },
      crunch: false,
    });
    const stale = d.schedule.mock.calls[d.schedule.mock.calls.length - 1][0];
    d.isActive.mockReturnValue(false);
    handler(crunchChange);
    d.isActive.mockReturnValue(true);
    d.isLive.mockReturnValue(true);
    d.title.mockClear();
    stale();
    expect(d.title).not.toHaveBeenCalled();
  });

  it('does not queue a milestone the animation left to its own modal', () => {
    const d = deps();
    createLiveHandler(d)({
      prev: base,
      next: base,
      events: { eras: [], milestones: ['stardust', 'firstWorld'] },
      crunch: false,
    });
    const titleStep = d.schedule.mock.calls[d.schedule.mock.calls.length - 1][0];
    d.isLive.mockReturnValue(false);
    titleStep();
    expect(d.fallback).not.toHaveBeenCalled();
  });
});

describe('a Big Crunch during a sequence', () => {
  const crunch = {
    prev: base,
    next: base,
    events: { eras: [], milestones: [] },
    crunch: true,
  };

  it('asks to skip the sequence before the reset, even outside Universe', () => {
    const d = deps(false);
    const order: string[] = [];
    jest.mocked(d.skipSequence!).mockImplementation(() => void order.push('skip'));
    d.emit.mockImplementation((event) => order.push(event.type));
    createLiveHandler(d)(crunch);
    expect(order[0]).toBe('skip');
    expect(order).toContain('crunch');
  });

  it('ends the real director: pending cues run now and none run over the new universe', () => {
    jest.useFakeTimers();
    try {
      const scheduler = createScheduler(jest.fn());
      const ran: string[] = [];
      const director = createDirector({
        schedule: scheduler.schedule,
        clear: scheduler.clear,
        emit: jest.fn(),
        setSequence: jest.fn(),
        lowerSheet: jest.fn(),
        reduceMotion: () => false,
      });
      director.start('cooling', [{ atMs: 3000, run: () => ran.push('title') }], () =>
        ran.push('end'),
      );
      const d = deps();
      jest.mocked(d.skipSequence!).mockImplementation(() => director.skip());
      createLiveHandler(d)(crunch);
      expect(director.active()).toBeNull();
      expect(ran).toEqual(['title', 'end']);
      jest.advanceTimersByTime(10_000);
      expect(ran).toEqual(['title', 'end']);
    } finally {
      jest.useRealTimers();
    }
  });
});

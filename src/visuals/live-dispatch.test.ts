import { createInitialState } from '@/engine';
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
});

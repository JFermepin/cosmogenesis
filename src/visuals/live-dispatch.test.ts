import { GENERATOR_IDS, createInitialState, type GeneratorId } from '@/engine';
import { TITLE_MS } from './fx/title-timing';
import type { Director } from './sequence/director';
import { createDirector } from './sequence/director';
import { createScheduler } from './live-schedule';
import { totalMs } from './sequence/timeline';
import { createLiveHandler, type LiveDeps } from './live-dispatch';
import { SUPERNOVA_LEAD_MS } from './live-effects';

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
      events: { eras: ['quantum'], milestones: ['stardust'] },
      crunch: false,
    });
    expect(d.schedule).toHaveBeenCalledWith(expect.any(Function), SUPERNOVA_LEAD_MS);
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

  it('a deferred step of a non-crunch change asks isLive again', () => {
    const d = deps();
    createLiveHandler(d)({
      prev: base,
      next: base,
      events: { eras: ['quantum'], milestones: ['stardust'] },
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
      events: { eras: ['quantum'], milestones: ['stardust'] },
      crunch: false,
    });
    const stale = d.schedule.mock.calls[0][0];
    handler(crunchChange);
    // El paso inmediato del propio crunch sí corrió.
    expect(d.sound).toHaveBeenCalledWith({ kind: 'crunch' });
    d.sound.mockClear();
    stale();
    expect(d.sound).not.toHaveBeenCalled();
  });

  it('a deferred title that is no longer live is queued as a notice instead', () => {
    const d = deps();
    createLiveHandler(d)({
      prev: base,
      next: base,
      events: { eras: ['quantum'], milestones: ['stardust'] },
      crunch: false,
    });
    const titleStep = d.schedule.mock.calls[d.schedule.mock.calls.length - 1][0];
    d.isLive.mockReturnValue(false);
    titleStep();
    expect(d.title).not.toHaveBeenCalledWith({ key: 'fx.newEra', era: 'quantum' });
    expect(d.fallback).toHaveBeenCalledWith({ kind: 'era', id: 'quantum' });
  });

  it('a deferred title from an older universe is not queued', () => {
    const d = deps();
    const handler = createLiveHandler(d);
    handler({
      prev: base,
      next: base,
      events: { eras: ['quantum'], milestones: ['stardust'] },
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
      events: { eras: ['quantum'], milestones: ['stardust'] },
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

describe('a cooling transition', () => {
  const buy = {
    prev: base,
    next: base,
    events: { eras: ['nucleosynthesis' as const], milestones: [] },
    crunch: false,
  };

  /** Director real con timers falsos; `d` lo recibe como `director`. */
  function setup(opts: { reduce?: boolean; live?: boolean } = {}) {
    const scheduler = createScheduler(jest.fn());
    const emitted: string[] = [];
    const director = createDirector({
      schedule: scheduler.schedule,
      clear: scheduler.clear,
      emit: (e) => emitted.push(e.type),
      setSequence: jest.fn(),
      lowerSheet: jest.fn(),
      reduceMotion: () => opts.reduce ?? false,
    });
    const d = deps(opts.live ?? true);
    d.reduceMotion.mockReturnValue(opts.reduce ?? false);
    d.director = () => director;
    d.timeLabels = { show: jest.fn(), roll: jest.fn() };
    return { d, director, emitted };
  }

  it('starts the sequence through the director and shows the rolling time labels', () => {
    jest.useFakeTimers();
    try {
      const { d, director, emitted } = setup();
      const handled = createLiveHandler(d)(buy);
      expect(handled.eras).toEqual(['nucleosynthesis']);
      expect(director.active()).toBe('cooling');
      expect(emitted).toEqual(['sequence']);
      expect(d.timeLabels!.show).toHaveBeenCalledWith(['quantum', 'nucleosynthesis']);
      expect(d.emit).not.toHaveBeenCalled();
      expect(d.title).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('the title, sound and label roll arrive as a cue, at the flash peak of the last hit', () => {
    jest.useFakeTimers();
    try {
      const { d, director } = setup();
      createLiveHandler(d)(buy);
      jest.advanceTimersByTime(3619);
      expect(d.title).not.toHaveBeenCalled();
      jest.advanceTimersByTime(1);
      expect(d.title).toHaveBeenCalledWith({
        key: 'fx.newEra',
        era: 'nucleosynthesis',
        subtitleEra: 'nucleosynthesis',
      });
      expect(d.sound).toHaveBeenCalledWith({ kind: 'newEra', era: 'nucleosynthesis' });
      expect(d.timeLabels!.roll).toHaveBeenCalledTimes(1);
      jest.advanceTimersByTime(900);
      expect(director.active()).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('the two fusion hits sound at their impacts, before the title', () => {
    jest.useFakeTimers();
    try {
      const { d, director } = setup();
      createLiveHandler(d)(buy);
      jest.advanceTimersByTime(2295);
      expect(d.sound).toHaveBeenLastCalledWith({ kind: 'fusionHit', level: 1 });
      jest.advanceTimersByTime(845);
      expect(d.sound).toHaveBeenLastCalledWith({ kind: 'fusionHit', level: 2 });
      expect(d.title).not.toHaveBeenCalled();
      director.skip();
    } finally {
      jest.useRealTimers();
    }
  });

  it('skipping brings the title forward', () => {
    jest.useFakeTimers();
    try {
      const { d, director } = setup();
      createLiveHandler(d)(buy);
      director.skip();
      expect(d.title).toHaveBeenCalledTimes(1);
      // Solo la fanfarria: los golpes de ambiente no se amontonan al saltear.
      expect(d.sound).toHaveBeenCalledTimes(1);
      expect(d.sound).toHaveBeenCalledWith({ kind: 'newEra', era: 'nucleosynthesis' });
      jest.advanceTimersByTime(10_000);
      expect(d.title).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('with reduce motion the sequence is a 500 ms fade', () => {
    jest.useFakeTimers();
    try {
      const { d, director } = setup({ reduce: true });
      createLiveHandler(d)(buy);
      jest.advanceTimersByTime(499);
      expect(director.active()).toBe('cooling');
      jest.advanceTimersByTime(1);
      expect(director.active()).toBeNull();
      expect(d.title).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('without a director it dissolves and shows the title after 500 ms at most', () => {
    const d = deps();
    createLiveHandler(d)(buy);
    expect(d.emit).toHaveBeenCalledWith({ type: 'dissolve' });
    const [run, ms] = d.schedule.mock.calls[0];
    expect(ms).toBe(500);
    run();
    expect(d.title).toHaveBeenCalledTimes(1);
  });

  it('without a director, the cues of an older universe do not run after a crunch', () => {
    const d = deps();
    const handler = createLiveHandler(d);
    handler(buy);
    handler({ prev: base, next: base, events: { eras: [], milestones: [] }, crunch: true });
    d.title.mockClear();
    for (const [run] of d.schedule.mock.calls) run();
    expect(d.title).not.toHaveBeenCalled();
  });

  it('buying another era mid-sequence ends the first and starts the new one', () => {
    jest.useFakeTimers();
    try {
      const { d, director } = setup();
      const handler = createLiveHandler(d);
      handler(buy);
      handler({ ...buy, events: { eras: ['nucleosynthesis'], milestones: [] } });
      // La primera se cerró (su título se adelantó) y hay una nueva en curso.
      expect(d.title).toHaveBeenCalledTimes(1);
      expect(director.active()).toBe('cooling');
    } finally {
      jest.useRealTimers();
    }
  });

  it('shows nothing when the universe is not on screen', () => {
    const { d, director } = setup({ live: false });
    expect(createLiveHandler(d)(buy)).toEqual({ eras: [], milestones: [] });
    expect(director.active()).toBeNull();
  });

  it('with the supernova first the sequence starts after the hold, and falls back to a notice', () => {
    jest.useFakeTimers();
    const { d, director } = setup();
    createLiveHandler(d)({
      ...buy,
      events: { eras: ['nucleosynthesis'], milestones: ['stardust'] },
    });
    expect(director.active()).toBeNull();
    const delayed = d.schedule.mock.calls.find(([, ms]) => ms === SUPERNOVA_LEAD_MS)![0];
    d.isLive.mockReturnValue(false);
    delayed();
    expect(director.active()).toBeNull();
    expect(d.fallback).toHaveBeenCalledWith({ kind: 'era', id: 'nucleosynthesis' });
    d.isLive.mockReturnValue(true);
    delayed();
    expect(director.active()).toBe('cooling');
    director.skip();
    jest.useRealTimers();
  });
});

describe('a dark ages transition', () => {
  const buy = {
    prev: base,
    next: base,
    events: { eras: ['stellar' as const], milestones: [] },
    crunch: false,
  };

  function setup() {
    const scheduler = createScheduler(jest.fn());
    const director = createDirector({
      schedule: scheduler.schedule,
      clear: scheduler.clear,
      emit: jest.fn(),
      setSequence: jest.fn(),
      lowerSheet: jest.fn(),
      reduceMotion: () => false,
    });
    const d = deps();
    d.director = () => director;
    d.timeLabels = { show: jest.fn(), roll: jest.fn() };
    return { d, director };
  }

  it('lights six stars with sound, rolls the labels twice and titles the era at the first light', () => {
    jest.useFakeTimers();
    try {
      const { d, director } = setup();
      createLiveHandler(d)(buy);
      expect(director.active()).toBe('darkAges');
      expect(d.timeLabels!.show).toHaveBeenCalledWith([
        'nucleosynthesis',
        'recombination',
        'stellar',
      ]);
      jest.advanceTimersByTime(4199);
      const ignites = d.sound.mock.calls.filter(([cue]) => cue.kind === 'ignite');
      expect(ignites).toHaveLength(6);
      expect(d.title).not.toHaveBeenCalled();
      expect(d.timeLabels!.roll).toHaveBeenCalledTimes(1);
      jest.advanceTimersByTime(1);
      expect(d.title).toHaveBeenCalledWith({
        key: 'fx.newEra',
        era: 'stellar',
        subtitleEra: 'stellar',
      });
      expect(d.timeLabels!.roll).toHaveBeenCalledTimes(2);
      jest.advanceTimersByTime(800);
      expect(director.active()).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('skipping early drops the ignite sounds but still titles the era', () => {
    jest.useFakeTimers();
    try {
      const { d, director } = setup();
      createLiveHandler(d)(buy);
      jest.advanceTimersByTime(1500);
      director.skip();
      expect(d.sound.mock.calls.filter(([cue]) => cue.kind === 'ignite')).toHaveLength(0);
      expect(d.sound).toHaveBeenCalledWith({ kind: 'newEra', era: 'stellar' });
      expect(d.title).toHaveBeenCalledTimes(1);
      expect(director.active()).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('a disk transition', () => {
  const buy = {
    prev: base,
    next: base,
    events: { eras: ['planet' as const], milestones: [] },
    crunch: false,
  };
  const withStardust = {
    ...buy,
    events: { eras: ['planet' as const], milestones: ['stardust' as const] },
  };

  function setup() {
    const scheduler = createScheduler(jest.fn());
    const director = createDirector({
      schedule: scheduler.schedule,
      clear: scheduler.clear,
      emit: jest.fn(),
      setSequence: jest.fn(),
      lowerSheet: jest.fn(),
      reduceMotion: () => false,
    });
    const d = deps();
    d.director = () => director;
    d.timeLabels = { show: jest.fn(), roll: jest.fn() };
    // El live handler agenda los pasos diferidos con el mismo scheduler que el director.
    d.schedule.mockImplementation(scheduler.schedule);
    return { d, director };
  }

  it('sounds four fusions, then titles the era with the final flash and rolls the label', () => {
    jest.useFakeTimers();
    try {
      const { d, director } = setup();
      createLiveHandler(d)(buy);
      expect(director.active()).toBe('disk');
      expect(d.timeLabels!.show).toHaveBeenCalledWith(['solar', 'planet']);
      jest.advanceTimersByTime(3699);
      const hits = d.sound.mock.calls.filter(([cue]) => cue.kind === 'fusionHit');
      expect(hits.map(([cue]) => (cue as { level: number }).level)).toEqual([1, 1, 1, 2]);
      expect(d.title).not.toHaveBeenCalled();
      expect(d.timeLabels!.roll).not.toHaveBeenCalled();
      jest.advanceTimersByTime(1);
      expect(d.title).toHaveBeenCalledWith({
        key: 'fx.newEra',
        era: 'planet',
        subtitleEra: 'planet',
      });
      expect(d.sound).toHaveBeenCalledWith({ kind: 'newEra', era: 'planet' });
      expect(d.timeLabels!.roll).toHaveBeenCalledTimes(1);
      jest.advanceTimersByTime(1300);
      expect(director.active()).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('skipping early drops the fusion sounds but still titles the era once', () => {
    jest.useFakeTimers();
    try {
      const { d, director } = setup();
      createLiveHandler(d)(buy);
      jest.advanceTimersByTime(2300);
      director.skip();
      expect(d.sound.mock.calls.filter(([cue]) => cue.kind === 'fusionHit')).toHaveLength(0);
      expect(d.sound).toHaveBeenCalledWith({ kind: 'newEra', era: 'planet' });
      expect(d.title).toHaveBeenCalledTimes(1);
      expect(director.active()).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('with stardust the supernova plays first and the disk starts 1400 ms later', () => {
    jest.useFakeTimers();
    try {
      const { d, director } = setup();
      createLiveHandler(d)(withStardust);
      expect(d.emit).toHaveBeenCalledWith({ type: 'supernova', holdMs: SUPERNOVA_LEAD_MS });
      expect(director.active()).toBeNull();
      jest.advanceTimersByTime(SUPERNOVA_LEAD_MS - 1);
      expect(director.active()).toBeNull();
      jest.advanceTimersByTime(1);
      expect(director.active()).toBe('disk');
      director.skip();
    } finally {
      jest.useRealTimers();
    }
  });

  it('a replacement ends the disk and starts the next sequence', () => {
    jest.useFakeTimers();
    try {
      const { d, director } = setup();
      const handler = createLiveHandler(d);
      handler(buy);
      jest.advanceTimersByTime(1000);
      handler({ ...buy, events: { eras: ['stellar' as const], milestones: [] } });
      expect(director.active()).toBe('darkAges');
      director.skip();
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('a Big Crunch as a sequence', () => {
  const crunch = {
    prev: base,
    next: base,
    events: { eras: [], milestones: [] },
    crunch: true,
  };

  /** Director real con timers falsos; registra el orden de lo que emite y de `setSequence`. */
  function setup(opts: { reduce?: boolean; active?: boolean } = {}) {
    const scheduler = createScheduler(jest.fn());
    const log: string[] = [];
    const setSequence = jest.fn((kind: string | null) => void log.push(`ui:${kind}`));
    const lowerSheet = jest.fn(() => void log.push('lower'));
    const director = createDirector({
      schedule: scheduler.schedule,
      clear: scheduler.clear,
      emit: (e) => log.push(e.type),
      setSequence,
      lowerSheet,
      reduceMotion: () => opts.reduce ?? false,
    });
    const d = deps(true);
    d.isActive.mockReturnValue(opts.active ?? true);
    d.reduceMotion.mockReturnValue(opts.reduce ?? false);
    d.director = () => director;
    d.timeLabels = { show: jest.fn(), roll: jest.fn() };
    d.skipSequence = () => director.skip();
    d.emit.mockImplementation((e) => void log.push(e.type));
    return { d, director, log, setSequence, lowerSheet };
  }

  it('hides the HUD and lowers the sheet right when the crunch starts, and keeps them hidden', () => {
    jest.useFakeTimers();
    try {
      const { d, director, log, setSequence, lowerSheet } = setup();
      createLiveHandler(d)(crunch);
      expect(director.active()).toBe('crunch');
      expect(setSequence).toHaveBeenCalledWith('crunch');
      expect(lowerSheet).toHaveBeenCalledTimes(1);
      // El canvas recibe la secuencia y el aviso del crunch en el mismo paso.
      expect(log).toEqual(expect.arrayContaining(['sequence', 'crunch']));
      expect(d.sound).toHaveBeenCalledWith({ kind: 'crunch' });
      // Hasta el final no se vuelve a mostrar nada; al terminar, la interfaz queda libre y la hoja baja.
      jest.advanceTimersByTime(3099);
      expect(director.active()).toBe('crunch');
      expect(setSequence).not.toHaveBeenCalledWith(null);
      jest.advanceTimersByTime(1);
      expect(director.active()).toBeNull();
      expect(setSequence).toHaveBeenLastCalledWith(null);
      expect(log).toContain('sequenceEnd');
      expect(lowerSheet).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('rumbles with each wave and stops at the silence; skipping drops the pending rumbles', () => {
    jest.useFakeTimers();
    try {
      const { d, director } = setup();
      createLiveHandler(d)(crunch);
      jest.advanceTimersByTime(1500);
      const heard = d.sound.mock.calls.filter(([c]) => c.kind === 'rumble').length;
      expect(heard).toBeGreaterThan(0);
      director.skip();
      jest.advanceTimersByTime(5000);
      expect(d.sound.mock.calls.filter(([c]) => c.kind === 'rumble')).toHaveLength(heard);
    } finally {
      jest.useRealTimers();
    }
  });

  it('skipping cuts the sound; the natural end also closes it', () => {
    jest.useFakeTimers();
    try {
      const { d, director } = setup();
      createLiveHandler(d)(crunch);
      jest.advanceTimersByTime(1500);
      expect(d.sound).not.toHaveBeenCalledWith({ kind: 'stopCrunch' });
      director.skip();
      expect(d.sound).toHaveBeenCalledWith({ kind: 'stopCrunch' });
    } finally {
      jest.useRealTimers();
    }
  });

  it('with reduced motion it is a 500 ms fade with no rumble and no title', () => {
    jest.useFakeTimers();
    try {
      const { d, director } = setup({ reduce: true });
      createLiveHandler(d)(crunch);
      expect(director.active()).toBe('crunch');
      jest.advanceTimersByTime(500);
      expect(director.active()).toBeNull();
      expect(d.sound.mock.calls.filter(([c]) => c.kind === 'rumble')).toHaveLength(0);
      expect(d.title).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('a second crunch order closes the running one first (generation and sequence stay in order)', () => {
    jest.useFakeTimers();
    try {
      const { d, director, log } = setup();
      const handler = createLiveHandler(d);
      handler(crunch);
      jest.advanceTimersByTime(1000);
      handler(crunch);
      expect(director.active()).toBe('crunch');
      // Primero cierra la anterior (sequenceEnd) y recién después arranca la nueva (sequence).
      const ends = log.indexOf('sequenceEnd');
      expect(ends).toBeGreaterThan(-1);
      expect(log.indexOf('sequence', ends)).toBeGreaterThan(ends);
    } finally {
      jest.useRealTimers();
    }
  });

  it('a crunch over a cooling sequence ends the cooling before the universe is reset', () => {
    jest.useFakeTimers();
    try {
      const { d, director, log } = setup();
      director.start('cooling', [], () => {});
      log.length = 0;
      createLiveHandler(d)(crunch);
      expect(log.indexOf('sequenceEnd')).toBeLessThan(log.indexOf('crunch'));
      expect(director.active()).toBe('crunch');
    } finally {
      jest.useRealTimers();
    }
  });

  it('without a director nothing animates except the crunch event, and no rumble is scheduled', () => {
    const d = deps(true);
    createLiveHandler(d)(crunch);
    expect(d.emit).toHaveBeenCalledWith({ type: 'crunch' });
    expect(d.schedule).not.toHaveBeenCalled();
  });
});

describe('autobuy thresholds', () => {
  const [first, second, third] = GENERATOR_IDS;
  /** Un cambio de autocompra que suma `adds` unidades a cada generador indicado. */
  const change = (adds: Partial<Record<GeneratorId, number>>, extra = {}) => {
    const generators = { ...base.generators };
    for (const [id, n] of Object.entries(adds)) {
      generators[id as GeneratorId] = generators[id as GeneratorId].add(n);
    }
    return {
      prev: base,
      next: { ...base, generators },
      events: { eras: [], milestones: [] },
      crunch: false,
      autobuy: true,
      ...extra,
    };
  };

  it('celebrates the thresholds crossed by the autobuy, and only those', () => {
    const d = { ...deps(), celebrate: jest.fn() };
    createLiveHandler(d)(change({ [first]: 12 }, { autobuy: false }));
    expect(d.celebrate).not.toHaveBeenCalled();
    createLiveHandler(d)(change({ [first]: 12 }));
    expect(d.celebrate).toHaveBeenCalledWith(first, 10);
  });

  it('celebrates only the highest threshold of a change', () => {
    const d = { ...deps(), celebrate: jest.fn() };
    createLiveHandler(d)(change({ [first]: 12, [second]: 30, [third]: 10 }));
    expect(d.celebrate).toHaveBeenCalledTimes(1);
    expect(d.celebrate).toHaveBeenCalledWith(second, 25);
  });

  it('breaks a tie with the most advanced generator', () => {
    const d = { ...deps(), celebrate: jest.fn() };
    createLiveHandler(d)(change({ [first]: 12, [third]: 10 }));
    expect(d.celebrate).toHaveBeenCalledTimes(1);
    expect(d.celebrate).toHaveBeenCalledWith(third, 10);
  });

  it('does not celebrate while a sequence is playing', () => {
    const d = {
      ...deps(),
      celebrate: jest.fn(),
      director: () => ({ active: () => 'cooling' }) as unknown as Director,
    };
    createLiveHandler(d)(change({ [first]: 12 }));
    expect(d.celebrate).not.toHaveBeenCalled();
  });

  it('does not celebrate over the title of an era or a milestone in the same change', () => {
    const d = { ...deps(), celebrate: jest.fn() };
    createLiveHandler(d)(
      change({ [first]: 12 }, { events: { eras: [], milestones: ['firstHadron'] } }),
    );
    createLiveHandler(d)(
      change({ [first]: 12 }, { events: { eras: ['quantum'], milestones: [] } }),
    );
    expect(d.celebrate).not.toHaveBeenCalled();
  });

  it('does not celebrate when the universe is not live', () => {
    const d = { ...deps(false), celebrate: jest.fn() };
    createLiveHandler(d)(change({ [first]: 12 }));
    expect(d.celebrate).not.toHaveBeenCalled();
  });

  it('the first celebration is never silenced by a clock that starts near zero', () => {
    const d = { ...deps(), celebrate: jest.fn(), now: () => 0 };
    createLiveHandler(d)(change({ [first]: 12 }));
    expect(d.celebrate).toHaveBeenCalledTimes(1);
  });

  it('by default it follows the monotonic clock, not the wall clock', () => {
    let wall = 1_700_000_000_000;
    let mono = 1000;
    const wallSpy = jest.spyOn(Date, 'now').mockImplementation(() => wall);
    const monoSpy = jest.spyOn(performance, 'now').mockImplementation(() => mono);
    try {
      const d = { ...deps(), celebrate: jest.fn() };
      const handler = createLiveHandler(d);
      handler(change({ [first]: 12 }));
      // Dentro del intervalo: callada.
      mono += TITLE_MS.threshold - 1;
      handler(change({ [first]: 12 }));
      expect(d.celebrate).toHaveBeenCalledTimes(1);
      // El reloj del teléfono se atrasa una hora; el monotónico ya pasó el intervalo.
      wall -= 3_600_000;
      mono += 1;
      handler(change({ [first]: 12 }));
      expect(d.celebrate).toHaveBeenCalledTimes(2);
    } finally {
      wallSpy.mockRestore();
      monoSpy.mockRestore();
    }
  });

  it('waits one threshold title between automatic celebrations', () => {
    let now = 1000;
    const d = { ...deps(), celebrate: jest.fn(), now: () => now };
    const handler = createLiveHandler(d);
    handler(change({ [first]: 12 }));
    now += TITLE_MS.threshold - 1;
    handler(change({ [first]: 12 }));
    expect(d.celebrate).toHaveBeenCalledTimes(1);
    now += 1;
    handler(change({ [first]: 12 }));
    expect(d.celebrate).toHaveBeenCalledTimes(2);
  });
});

describe('the clock of the ending', () => {
  const change = {
    prev: base,
    next: { ...base, projects: ['firstCell' as const] },
    events: { eras: [], milestones: ['firstLife' as const] },
    crunch: false,
  };

  function setup() {
    const scheduler = createScheduler(jest.fn());
    const director = createDirector({
      schedule: scheduler.schedule,
      clear: scheduler.clear,
      emit: jest.fn(),
      setSequence: jest.fn(),
      lowerSheet: jest.fn(),
      reduceMotion: () => false,
    });
    const d = deps();
    d.director = () => director;
    const clock = jest.fn();
    d.timeLabels = { show: jest.fn(), roll: jest.fn(), clock };
    createLiveHandler(d)(change);
    return { d, director, clock };
  }

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('starts and stops it at its cues', () => {
    const { clock } = setup();
    jest.advanceTimersByTime(9900);
    expect(clock.mock.calls).toEqual([[true]]);
    jest.advanceTimersByTime(totalMs('finale', false));
    expect(clock.mock.calls).toEqual([[true], [false]]);
  });

  it('skipping early shows no title over the real universe', () => {
    const { d, director, clock } = setup();
    jest.advanceTimersByTime(3000);
    director.skip();
    jest.advanceTimersByTime(totalMs('finale', false));
    expect(d.title).not.toHaveBeenCalled();
    expect(clock).not.toHaveBeenCalled();
  });
});

describe('milestones reached while the ending plays', () => {
  const stardust = {
    prev: base,
    next: base,
    events: { eras: ['quantum' as const], milestones: ['stardust' as const] },
    crunch: false,
  };

  function setup() {
    const director = createDirector({
      schedule: jest.fn(),
      clear: jest.fn(),
      emit: jest.fn(),
      setSequence: jest.fn(),
      lowerSheet: jest.fn(),
      reduceMotion: () => false,
    });
    const d = deps();
    d.director = () => director;
    return { d, director, handler: createLiveHandler(d) };
  }

  it('animates nothing over it: they are left to the notice queue', () => {
    const { d, director, handler } = setup();
    director.start('finale', [], () => {});
    expect(handler(milestone)).toEqual({ eras: [], milestones: [] });
    expect(d.title).not.toHaveBeenCalled();
  });

  it('a deferred title that would land on it becomes a notice', () => {
    const { d, director, handler } = setup();
    handler(stardust);
    const titleStep = d.schedule.mock.calls[d.schedule.mock.calls.length - 1][0];
    d.title.mockClear();
    director.start('finale', [], () => {});
    titleStep();
    expect(d.title).not.toHaveBeenCalled();
    expect(d.fallback).toHaveBeenCalledWith({ kind: 'era', id: 'quantum' });
  });

  it('a Big Crunch is still animated', () => {
    const { d, director, handler } = setup();
    director.start('finale', [], () => {});
    handler({ ...milestone, events: { eras: [], milestones: [] }, crunch: true });
    expect(d.emit).toHaveBeenCalledWith({ type: 'crunch' });
  });
});

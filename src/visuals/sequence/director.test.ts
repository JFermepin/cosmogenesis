import { createDirector, type Cue } from './director';
import type { SequenceKind, VisualEvent } from '../visual-events';
import { totalMs } from './timeline';

/** Reloj manual: `advance` dispara lo que vence, en orden de hora. */
function harness(reduce = false) {
  let now = 0;
  let pending: { at: number; run: () => void; seq: number }[] = [];
  let seq = 0;
  const events: VisualEvent[] = [];
  const log: string[] = [];
  const sequences: (SequenceKind | null)[] = [];
  const onFinish = jest.fn();
  const clear = jest.fn(() => {
    pending = [];
  });
  const director = createDirector({
    schedule: (run, ms) => pending.push({ at: now + ms, run, seq: seq++ }),
    clear,
    emit: (event) => {
      events.push(event);
      log.push(event.type);
    },
    setSequence: (kind) => sequences.push(kind),
    lowerSheet: () => log.push('lowerSheet'),
    reduceMotion: () => reduce,
    onFinish,
  });
  const advance = (ms: number) => {
    const target = now + ms;
    for (;;) {
      const due = pending
        .filter((p) => p.at <= target)
        .sort((a, b) => a.at - b.at || a.seq - b.seq);
      if (due.length === 0) break;
      const next = due[0];
      pending = pending.filter((p) => p !== next);
      now = next.at;
      next.run();
    }
    now = target;
  };
  const cue = (atMs: number, name: string): Cue => ({ atMs, run: () => log.push(name) });
  return { director, events, log, sequences, clear, advance, cue, onFinish };
}

describe('createDirector', () => {
  it('reports its own reduced motion, the one cues should follow', () => {
    expect(harness(true).director.reduced()).toBe(true);
    expect(harness(false).director.reduced()).toBe(false);
  });

  it('start emits the sequence, marks it active and lowers the sheet', () => {
    const h = harness();
    h.director.start('cooling', [], () => {});
    expect(h.events).toEqual([
      { type: 'sequence', kind: 'cooling', durationMs: totalMs('cooling', false) },
    ]);
    expect(h.sequences).toEqual(['cooling']);
    expect(h.log).toContain('lowerSheet');
    expect(h.director.active()).toBe('cooling');
  });

  it('runs cues at their time and ends naturally with the same closing path', () => {
    const h = harness();
    const onEnd = jest.fn();
    h.director.start('cooling', [h.cue(1000, 'a'), h.cue(3500, 'b')], onEnd);
    h.advance(999);
    expect(h.log).not.toContain('a');
    h.advance(1);
    expect(h.log).toContain('a');
    expect(h.log).not.toContain('b');
    h.advance(totalMs('cooling', false) - 1000);
    expect(h.log.filter((x) => x === 'a' || x === 'b')).toEqual(['a', 'b']);
    expect(h.events[h.events.length - 1]).toEqual({ type: 'sequenceEnd' });
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(h.director.active()).toBeNull();
    expect(h.sequences).toEqual(['cooling', null]);
    expect(h.clear).toHaveBeenCalled();
  });

  it('skip runs the missing cues in order, emits sequenceEnd and ends once', () => {
    const h = harness();
    const onEnd = jest.fn();
    h.director.start(
      'darkAges',
      [h.cue(4000, 'late'), h.cue(100, 'early'), h.cue(2000, 'mid')],
      onEnd,
    );
    h.advance(150);
    h.director.skip();
    expect(h.log.filter((x) => ['early', 'mid', 'late'].includes(x))).toEqual([
      'early',
      'mid',
      'late',
    ]);
    // Un salteo se avisa al renderer (`skipped`); el fin natural no.
    expect(h.events[h.events.length - 1]).toEqual({ type: 'sequenceEnd', skipped: true });
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(h.director.active()).toBeNull();
    expect(h.sequences[h.sequences.length - 1]).toBeNull();
  });

  it('skip leaves out skippable cues, but they run in time otherwise', () => {
    const h = harness();
    h.director.start(
      'darkAges',
      [{ ...h.cue(100, 'thud'), skippable: true }, h.cue(2000, 'title')],
      jest.fn(),
    );
    h.advance(150);
    expect(h.log).toContain('thud');
    const skipped = harness();
    skipped.director.start(
      'darkAges',
      [{ ...skipped.cue(100, 'thud'), skippable: true }, skipped.cue(2000, 'title')],
      jest.fn(),
    );
    skipped.director.skip();
    expect(skipped.log).not.toContain('thud');
    expect(skipped.log).toContain('title');
  });

  it('skip is idempotent and nothing fires afterwards', () => {
    const h = harness();
    const onEnd = jest.fn();
    h.director.start('disk', [h.cue(500, 'a')], onEnd);
    h.director.skip();
    const before = h.log.length;
    h.director.skip();
    h.advance(10000);
    expect(h.log).toHaveLength(before);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(h.log.filter((x) => x === 'a')).toHaveLength(1);
  });

  it('skip without an active sequence does nothing', () => {
    const h = harness();
    h.director.skip();
    expect(h.events).toEqual([]);
    expect(h.sequences).toEqual([]);
  });

  it('reduced motion uses 500 ms and collapses every cue to at most 500 ms', () => {
    const h = harness(true);
    h.director.start('disk', [h.cue(100, 'a'), h.cue(4000, 'b')], () => {});
    expect(h.events[0]).toEqual({ type: 'sequence', kind: 'disk', durationMs: 500 });
    h.advance(99);
    expect(h.log).not.toContain('a');
    h.advance(1);
    expect(h.log).toContain('a');
    expect(h.log).not.toContain('b');
    h.advance(400);
    expect(h.log).toContain('b');
    expect(h.director.active()).toBeNull();
  });

  it('a new start closes the active sequence first', () => {
    const h = harness();
    const first = jest.fn();
    h.director.start('cooling', [h.cue(3000, 'x')], first);
    h.advance(100);
    h.director.start('disk', [], () => {});
    expect(first).toHaveBeenCalledTimes(1);
    expect(h.log).toContain('x');
    expect(h.director.active()).toBe('disk');
    expect(h.sequences).toEqual(['cooling', 'disk']);
    // El fin viejo no cierra la nueva.
    h.advance(totalMs('cooling', false) - 100);
    expect(h.director.active()).toBe('disk');
  });

  it('a throwing cue does not stop the others nor onEnd', () => {
    const h = harness();
    const onEnd = jest.fn();
    const boom: Cue = {
      atMs: 10,
      run: () => {
        throw new Error('boom');
      },
    };
    h.director.start('cooling', [boom, h.cue(20, 'after')], onEnd);
    h.advance(10);
    h.advance(20);
    expect(h.log).toContain('after');
    h.advance(totalMs('cooling', false));
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('a throwing cue during skip does not stop the others nor onEnd', () => {
    const h = harness();
    const onEnd = jest.fn();
    const boom: Cue = {
      atMs: 10,
      run: () => {
        throw new Error('boom');
      },
    };
    h.director.start('cooling', [boom, h.cue(20, 'after')], onEnd);
    h.director.skip();
    expect(h.log).toContain('after');
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('calls onFinish on natural end, on skip and when another start closes it', () => {
    const h = harness();
    h.director.start('cooling', [], () => {});
    h.advance(totalMs('cooling', false));
    expect(h.onFinish).toHaveBeenCalledTimes(1);
    h.director.start('disk', [], () => {});
    h.director.skip();
    expect(h.onFinish).toHaveBeenCalledTimes(2);
    h.director.start('disk', [], () => {});
    h.director.start('cooling', [], () => {});
    expect(h.onFinish).toHaveBeenCalledTimes(3);
  });

  it('a start over an active sequence never passes through setSequence(null)', () => {
    const h = harness();
    h.director.start('cooling', [], () => {});
    h.director.start('disk', [], () => {});
    expect(h.sequences).toEqual(['cooling', 'disk']);
  });

  it('a start from onEnd of a natural end is not overwritten', () => {
    const h = harness();
    h.director.start('cooling', [], () => h.director.start('disk', [], () => {}));
    h.advance(totalMs('cooling', false));
    expect(h.director.active()).toBe('disk');
    h.advance(totalMs('disk', false));
    expect(h.director.active()).toBeNull();
    expect(h.sequences).toEqual(['cooling', null, 'disk', null]);
  });

  it('a start from onEnd of a sequence closed by another start leaves the last start active', () => {
    const h = harness();
    const onEnd = jest.fn(() => h.director.start('darkAges', [], () => {}));
    h.director.start('cooling', [], onEnd);
    h.director.start('disk', [], () => {});
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(h.director.active()).toBe('disk');
  });

  it('skip inside a cue is a harmless reentry: the other cues and onEnd run once', () => {
    const h = harness();
    const onEnd = jest.fn();
    h.director.start(
      'cooling',
      [{ atMs: 10, run: () => h.director.skip() }, h.cue(20, 'after')],
      onEnd,
    );
    h.advance(10);
    expect(h.log).toContain('after');
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(h.director.active()).toBeNull();
    expect(h.log.filter((x) => x === 'sequenceEnd')).toHaveLength(1);
  });
});

describe('late timers', () => {
  /** Los timers no corren solos: se disparan en tanda con el reloj donde diga la prueba. */
  function setup() {
    let clock = 0;
    const timers: (() => void)[] = [];
    const ran: string[] = [];
    const director = createDirector({
      schedule: (run) => void timers.push(run),
      clear: () => void timers.splice(0),
      emit: () => {},
      setSequence: () => {},
      lowerSheet: () => {},
      reduceMotion: () => false,
      now: () => clock,
    });
    const cue = (atMs: number, skippable: boolean): Cue => ({
      atMs,
      run: () => ran.push(`${atMs}`),
      skippable,
    });
    const fireAt = (ms: number, index: number) => {
      clock = ms;
      timers[index]();
    };
    return { director, ran, cue, fireAt, timers };
  }

  it('drops a skippable cue that arrives over a second late, and keeps the others', () => {
    const h = setup();
    h.director.start('finale', [h.cue(1000, true), h.cue(2000, false)], () => {});
    h.fireAt(16000, 0);
    h.fireAt(16000, 1);
    expect(h.ran).toEqual(['2000']);
  });

  it('still runs a skippable cue up to a second late', () => {
    const h = setup();
    h.director.start('finale', [h.cue(1000, true), h.cue(2000, true)], () => {});
    h.fireAt(2000, 0);
    h.fireAt(3001, 1);
    expect(h.ran).toEqual(['1000']);
  });
});

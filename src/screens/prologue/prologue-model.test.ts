import { PROLOGUE_TAPS } from '@/engine';
import { DETONATION_PEAK_AFTER_MS, phaseStart } from '@/visuals/sequence/timeline';
import { CRUNCH_SECONDS, REDUCED_CRUNCH_SECONDS } from '@/visuals/cosmos/scene-clock';
import {
  RUMBLE_STOP_BEFORE_SILENCE_MS,
  createPrologue,
  crunchFallMs,
  detonationCues,
  pressDot,
  progress,
  rumbleSchedule,
} from './prologue-model';

describe('prologue model', () => {
  it('starts with no taps and not detonating', () => {
    expect(createPrologue(PROLOGUE_TAPS.first)).toEqual({
      taps: 0,
      goal: PROLOGUE_TAPS.first,
      detonating: false,
    });
  });

  it('counts a tap and reports the progress', () => {
    const s = pressDot(createPrologue(4));
    expect(s.taps).toBe(1);
    expect(progress(s)).toBe(0.25);
    expect(s.detonating).toBe(false);
  });

  it('detonates on the last tap and ignores the ones after it', () => {
    let s = createPrologue(PROLOGUE_TAPS.afterCrunch);
    for (let i = 0; i < PROLOGUE_TAPS.afterCrunch; i++) s = pressDot(s);
    expect(s.detonating).toBe(true);
    expect(progress(s)).toBe(1);
    expect(pressDot(s)).toBe(s);
  });

  it('never goes over 1, whatever the goal', () => {
    expect(progress({ taps: 9, goal: 5, detonating: false })).toBe(1);
    expect(progress({ taps: 0, goal: 0, detonating: false })).toBe(1);
  });
});

const actions = (calls: string[]) => ({
  flash: () => calls.push('flash'),
  bang: () => calls.push('bang'),
  ignite: () => calls.push('ignite'),
  title: () => calls.push('title'),
  rumble: (level: 1 | 2 | 3) => calls.push(`rumble${level}`),
});

describe('rumbleSchedule', () => {
  const silenceAt = phaseStart('detonation', 'silence');
  const schedule = rumbleSchedule();

  it('grows from soft to strong through the hold and the collapse', () => {
    expect(schedule.length).toBeGreaterThan(5);
    expect(schedule[0].level).toBe(1);
    expect(schedule[schedule.length - 1].level).toBe(3);
    for (let i = 1; i < schedule.length; i++) {
      expect(schedule[i].atMs).toBeGreaterThan(schedule[i - 1].atMs);
      expect(schedule[i].level).toBeGreaterThanOrEqual(schedule[i - 1].level);
    }
  });

  it('never vibrates inside the silence (a margin before it, for the latency)', () => {
    for (const { atMs } of schedule) {
      expect(atMs).toBeLessThanOrEqual(silenceAt - RUMBLE_STOP_BEFORE_SILENCE_MS);
    }
  });
});

describe('detonationCues', () => {
  const blastAt = phaseStart('detonation', 'blast');

  it('rumbles, bangs at the blast, ignites at the peak of the flash and titles when it cools', () => {
    const calls: string[] = [];
    const cues = detonationCues(actions(calls));
    const rest = cues.filter((c) => !c.skippable || c.atMs >= blastAt);
    expect(rest.map((c) => c.atMs)).toEqual([
      blastAt,
      blastAt + DETONATION_PEAK_AFTER_MS,
      phaseStart('detonation', 'cool'),
    ]);
    cues.forEach((c) => c.run());
    expect(calls.filter((c) => !c.startsWith('rumble'))).toEqual(['bang', 'ignite', 'title']);
    expect(calls.filter((c) => c.startsWith('rumble')).length).toBe(rumbleSchedule().length);
    // La pantalla es blanca en el pico, no antes: el estado cambia después del golpe.
    expect(blastAt + DETONATION_PEAK_AFTER_MS).toBeGreaterThan(blastAt);
  });

  it('marks the ambient cues (rumble and bang) as skippable and the rest not', () => {
    const cues = detonationCues(actions([]));
    for (const cue of cues) {
      const ambient = cue.atMs <= blastAt;
      expect(cue.skippable ?? false).toBe(ambient);
    }
  });

  it('has no vibration in the silence, whatever the time', () => {
    const silenceAt = phaseStart('detonation', 'silence');
    for (const cue of detonationCues(actions([]))) {
      expect(cue.atMs >= silenceAt && cue.atMs < blastAt).toBe(false);
    }
  });

  it('with reduced motion: no crescendo, and the screen flash is the soft one', () => {
    const calls: string[] = [];
    const cues = detonationCues(actions(calls), true);
    cues.forEach((c) => c.run());
    expect(calls).toEqual(['flash', 'bang', 'ignite', 'title']);
  });
});

describe('crunchFallMs', () => {
  it('waits for the fall of the canvas, a little longer', () => {
    expect(crunchFallMs(false)).toBeGreaterThan(CRUNCH_SECONDS * 1000);
    expect(crunchFallMs(true)).toBeGreaterThan(REDUCED_CRUNCH_SECONDS * 1000);
    expect(crunchFallMs(true)).toBeLessThan(crunchFallMs(false));
  });
});

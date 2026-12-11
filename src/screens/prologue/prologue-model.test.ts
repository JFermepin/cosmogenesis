import { PROLOGUE_TAPS } from '@/engine';
import { phaseStart } from '@/visuals/sequence/timeline';
import { CRUNCH_SECONDS, REDUCED_CRUNCH_SECONDS } from '@/visuals/cosmos/scene-clock';
import { createPrologue, crunchFallMs, detonationCues, pressDot, progress } from './prologue-model';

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

describe('detonationCues', () => {
  it('ignites at the start of the flash and titles at the start of the shock, in that order', () => {
    const calls: string[] = [];
    const cues = detonationCues({
      flash: () => calls.push('flash'),
      bang: () => calls.push('bang'),
      ignite: () => calls.push('ignite'),
      title: () => calls.push('title'),
    });
    expect(cues.map((c) => c.atMs)).toEqual([
      phaseStart('detonation', 'flash'),
      phaseStart('detonation', 'shock'),
    ]);
    const flashAt = phaseStart('detonation', 'flash');
    expect(flashAt).toBeGreaterThan(0);
    expect(phaseStart('detonation', 'shock')).toBeGreaterThan(flashAt);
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

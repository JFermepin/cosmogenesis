import {
  DETONATION_PEAK_AFTER_MS,
  DISK_MERGE_MS,
  DISK_SWAP_AFTER_MS,
  SEQUENCES,
  ease,
  phaseProgress,
  phaseStart,
  totalMs,
} from './timeline';
import type { SequenceKind } from '../visual-events';

const KINDS = Object.keys(SEQUENCES) as SequenceKind[];
const sum = (kind: SequenceKind) => SEQUENCES[kind].reduce((acc, phase) => acc + phase.ms, 0);

describe('SEQUENCES', () => {
  it('defines the ten sequences', () => {
    expect([...KINDS].sort()).toEqual([
      'approach',
      'cooling',
      'crunch',
      'darkAges',
      'dawn',
      'detonation',
      'disk',
      'finale',
      'galaxy',
      'ocean',
    ]);
  });

  it.each([
    ['detonation', 4500],
    ['cooling', 4400],
    ['darkAges', 5000],
    ['disk', 5000],
    ['approach', 5100],
    ['galaxy', 4400],
    ['dawn', 4400],
    ['ocean', 6600],
    ['crunch', 3100],
    ['finale', 32200],
  ] as const)('%s lasts %i ms', (kind, ms) => {
    expect(sum(kind)).toBe(ms);
    expect(totalMs(kind, false)).toBe(ms);
  });

  it('detonation holds, collapses, goes silent, blasts and cools, within 5 s', () => {
    expect(SEQUENCES.detonation.map((p) => p.name)).toEqual([
      'hold',
      'collapse',
      'silence',
      'blast',
      'cool',
    ]);
    expect(sum('detonation')).toBeLessThanOrEqual(5000);
    // El silencio dura ~500 ms y el pico del destello cae dentro del golpe.
    expect(SEQUENCES.detonation[2].ms).toBe(500);
    expect(DETONATION_PEAK_AFTER_MS).toBeGreaterThan(0);
    expect(DETONATION_PEAK_AFTER_MS).toBeLessThan(SEQUENCES.detonation[3].ms);
  });

  it('cooling is tension, silence and three hits, the last one 900 ms before the end', () => {
    expect(SEQUENCES.cooling.map((p) => p.name)).toEqual(['chaos', 'cut', 'hit1', 'hit2', 'hit3']);
    expect(phaseStart('cooling', 'hit3')).toBe(totalMs('cooling', false) - 900);
  });

  it('disk is zoom, debris, clumps that fuse and an ember that cools', () => {
    expect(SEQUENCES.disk.map((p) => [p.name, p.ms])).toEqual([
      ['zoom', 1100],
      ['debris', 1100],
      ['clump', 1500],
      ['ember', 1300],
    ]);
    // Los cuatro primeros choques caen dentro de `clump`; el quinto es el pico, al empezar `ember`.
    const clump = phaseStart('disk', 'clump');
    for (const ms of DISK_MERGE_MS) expect(ms).toBeGreaterThan(0);
    expect(DISK_MERGE_MS[DISK_MERGE_MS.length - 1]).toBeLessThan(SEQUENCES.disk[2].ms);
    expect(clump + SEQUENCES.disk[2].ms).toBe(phaseStart('disk', 'ember'));
    expect(DISK_SWAP_AFTER_MS).toBeGreaterThan(0);
  });

  it('has unique phase names with positive durations', () => {
    for (const kind of KINDS) {
      const names = SEQUENCES[kind].map((phase) => phase.name);
      expect(new Set(names).size).toBe(names.length);
      for (const phase of SEQUENCES[kind]) expect(phase.ms).toBeGreaterThan(0);
    }
  });
});

describe('totalMs', () => {
  it('is 500 ms for every sequence with reduced motion', () => {
    for (const kind of KINDS) expect(totalMs(kind, true)).toBe(500);
  });
});

describe('phaseStart', () => {
  it('adds up the phases before it', () => {
    for (const kind of KINDS) {
      let start = 0;
      for (const phase of SEQUENCES[kind]) {
        expect(phaseStart(kind, phase.name)).toBe(start);
        start += phase.ms;
      }
    }
    expect(phaseStart('detonation', 'nope')).toBe(-1);
  });
});

describe('phaseProgress', () => {
  it('is 0 before the phase and 1 after it', () => {
    for (const kind of KINDS) {
      let start = 0;
      for (const phase of SEQUENCES[kind]) {
        expect(phaseProgress(kind, phase.name, start - 1)).toBe(0);
        expect(phaseProgress(kind, phase.name, start)).toBe(0);
        expect(phaseProgress(kind, phase.name, start + phase.ms)).toBe(1);
        expect(phaseProgress(kind, phase.name, start + phase.ms + 1)).toBe(1);
        start += phase.ms;
      }
    }
  });

  it('is half way in the middle of a phase', () => {
    const [first] = SEQUENCES.cooling;
    expect(phaseProgress('cooling', first.name, first.ms / 2)).toBeCloseTo(0.5);
  });

  it('never decreases as time passes', () => {
    for (const kind of KINDS) {
      for (const phase of SEQUENCES[kind]) {
        let last = 0;
        for (let t = 0; t <= totalMs(kind, false); t += 50) {
          const u = phaseProgress(kind, phase.name, t);
          expect(u).toBeGreaterThanOrEqual(last);
          last = u;
        }
      }
    }
  });

  it('is 0 for an unknown phase', () => {
    expect(phaseProgress('cooling', 'nope', 1000)).toBe(0);
  });
});

describe('ease', () => {
  it.each(['out3', 'in2', 'in3', 'inOut'] as const)(
    '%s maps 0 to 0 and 1 to 1, monotonic',
    (name) => {
      const fn = ease[name];
      expect(fn(0)).toBe(0);
      expect(fn(1)).toBe(1);
      let last = 0;
      for (let u = 0; u <= 1; u += 0.05) {
        expect(fn(u)).toBeGreaterThanOrEqual(last);
        last = fn(u);
      }
    },
  );

  it('out3 brakes and in2 accelerates', () => {
    expect(ease.out3(0.5)).toBeGreaterThan(0.5);
    expect(ease.in2(0.5)).toBeLessThan(0.5);
    expect(ease.in3(0.5)).toBeLessThan(ease.in2(0.5));
  });

  it('clamps outside 0..1', () => {
    expect(ease.out3(-1)).toBe(0);
    expect(ease.in2(2)).toBe(1);
  });
});

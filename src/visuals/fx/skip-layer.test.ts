import { phaseStart, totalMs } from '../sequence/timeline';
import { CRUNCH_SKIP_GRACE_MS, SKIP_GRACE_MS, skipGraceMs } from './skip-layer';

describe('SKIP_GRACE_MS', () => {
  it('is shorter than every normal sequence and not shorter than a reduced one', () => {
    for (const kind of ['detonation', 'cooling', 'darkAges', 'disk'] as const) {
      expect(SKIP_GRACE_MS).toBeLessThan(totalMs(kind, false));
      expect(SKIP_GRACE_MS).toBeGreaterThan(totalMs(kind, true));
    }
  });
});

describe('skipGraceMs', () => {
  it('lets the detonation be skipped only from the blast on (the player is still tapping)', () => {
    const grace = skipGraceMs('detonation', false);
    expect(grace).toBe(phaseStart('detonation', 'blast'));
    expect(grace).toBeGreaterThanOrEqual(2000);
    expect(grace).toBeLessThan(totalMs('detonation', false));
  });

  it('keeps the normal margin for the others and with reduced motion', () => {
    expect(skipGraceMs('detonation', true)).toBe(SKIP_GRACE_MS);
    expect(skipGraceMs('crunch', true)).toBe(SKIP_GRACE_MS);
    for (const kind of ['cooling', 'darkAges', 'disk', null] as const) {
      expect(skipGraceMs(kind, false)).toBe(SKIP_GRACE_MS);
    }
  });

  it('gives the crunch its own, longer margin: the confirming tap must not skip it', () => {
    expect(skipGraceMs('crunch', false)).toBe(CRUNCH_SKIP_GRACE_MS);
    expect(CRUNCH_SKIP_GRACE_MS).toBeGreaterThan(SKIP_GRACE_MS);
    expect(CRUNCH_SKIP_GRACE_MS).toBeLessThan(totalMs('crunch', false));
  });
});

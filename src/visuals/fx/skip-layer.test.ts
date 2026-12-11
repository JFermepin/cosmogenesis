import { totalMs } from '../sequence/timeline';
import { SKIP_GRACE_MS } from './skip-layer';

describe('SKIP_GRACE_MS', () => {
  it('is shorter than every normal sequence and not shorter than a reduced one', () => {
    for (const kind of ['detonation', 'cooling', 'darkAges', 'disk'] as const) {
      expect(SKIP_GRACE_MS).toBeLessThan(totalMs(kind, false));
      expect(SKIP_GRACE_MS).toBeGreaterThan(totalMs(kind, true));
    }
  });
});

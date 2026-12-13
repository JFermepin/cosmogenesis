import { PAIR_LOOK } from './era-look';

describe('PAIR_LOOK', () => {
  const q = PAIR_LOOK.quantum!;
  const n = PAIR_LOOK.nucleosynthesis!;

  it('makes quantum pairs faster, shorter-lived and wider than nucleosynthesis ones', () => {
    expect(q.rate).toBeGreaterThan(n.rate);
    expect(q.life + q.lifeSpan).toBeLessThan(n.life);
    expect(q.reach).toBeGreaterThan(n.reach);
  });

  it('keeps the average number of live pairs under the renderer cap (24) at full foam', () => {
    const live = (l: typeof q, extra: number) => (l.rate + extra) * (l.life + l.lifeSpan / 2);
    expect(live(q, 14)).toBeLessThan(24);
    expect(live(n, 0) * 1.6).toBeLessThan(24);
  });
});

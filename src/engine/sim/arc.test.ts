import { PHENOMENON } from '../content';
import { firstTapShare, simulateArc } from './arc';

describe('simulateArc (short run)', () => {
  const arc = simulateArc(720);

  it('plays exactly the requested time and opens the first era at 0', () => {
    expect(arc.seconds).toBe(720);
    expect(arc.eraEnteredAt.quantum).toBe(0);
  });

  it('records each bought upgrade once, at the time it shows in the purchases', () => {
    const ids = Object.keys(arc.upgradeAt);
    expect(ids.length).toBeGreaterThan(0);
    const upgradePurchases = arc.purchases.filter((p) => p.kind === 'upgrade');
    expect(upgradePurchases).toHaveLength(ids.length);
    for (const time of Object.values(arc.upgradeAt) as number[]) {
      expect(upgradePurchases.some((p) => p.t === time)).toBe(true);
    }
    for (const p of arc.purchases) {
      expect(p.t).toBeGreaterThan(0);
      expect(p.t).toBeLessThanOrEqual(720);
      expect(p.count).toBeGreaterThanOrEqual(1);
    }
  });

  it('restarts the tap-share window when the frontier era changes', () => {
    const entered = arc.eraEnteredAt.nucleosynthesis;
    expect(entered).toBeDefined();
    const first = arc.tapShare.find((s) => s.era === 'nucleosynthesis');
    expect(first).toBeDefined();
    // La primera ventana de la nueva era arranca en la entrada, no en la ventana vieja.
    expect(first!.t).toBeGreaterThanOrEqual(entered! + 60);
    expect(first!.t).toBeLessThanOrEqual(entered! + 61);
    expect(firstTapShare(arc, 'nucleosynthesis')).toBe(first!.share);
    expect(firstTapShare(arc, 'stellar')).toBeNull();
  });

  it('rejects a dt above visibleSeconds', () => {
    expect(() => simulateArc(60, PHENOMENON.visibleSeconds + 1)).toThrow();
  });
});

import { D } from './decimal';
import { offlineEfficiency, productionPerSecond } from './formulas';
import { OFFLINE_CAP_SECONDS, simulateOffline } from './offline';
import { constantLevels, createInitialState } from './state';
import { eraResources, makeState } from './testing';
import { tick } from './tick';

const producing = () => makeState({ generators: { fluctuation: 10 } });

function brokenState() {
  const base = producing();
  return { ...base, resources: { ...base.resources, energy: D(NaN) } };
}

describe('simulateOffline', () => {
  it.each([0, -5, NaN, Infinity, -Infinity])('ignores %p seconds', (seconds) => {
    const s = producing();
    const { state, summary, discarded } = simulateOffline(s, seconds);
    expect(state).toBe(s);
    expect(discarded).toBe(false);
    expect(summary.seconds).toBe(0);
    expect(summary.gains).toEqual({});
  });

  it('credits production × seconds × efficiency', () => {
    const s = producing();
    const rate = productionPerSecond(s, 'fluctuation').toNumber();
    const { state, summary } = simulateOffline(s, 100);
    expect(summary.efficiency.toNumber()).toBe(0.5);
    expect(state.resources.energy.toNumber()).toBeCloseTo(rate * 100 * 0.5, 6);
    expect(summary.gains.energy?.toNumber()).toBeCloseTo(rate * 100 * 0.5, 6);
  });

  it('matches repeated one-second ticks at the same efficiency', () => {
    const s = producing();
    let ticked = s;
    for (let i = 0; i < 50; i++) ticked = tick(ticked, 1).state;
    const { state } = simulateOffline(s, 100);
    expect(state.resources.energy.toNumber()).toBeCloseTo(ticked.resources.energy.toNumber(), 6);
  });

  it('applies the dark energy efficiency', () => {
    const s = makeState({
      generators: { fluctuation: 10 },
      prestige: {
        unlockedConstants: ['gravity', 'fineStructure', 'darkEnergy'],
        constants: { active: constantLevels({ darkEnergy: 3 }), pending: constantLevels() },
      },
    });
    const rate = productionPerSecond(s, 'fluctuation').toNumber();
    const { state, summary } = simulateOffline(s, 100);
    expect(summary.efficiency.toNumber()).toBeCloseTo(offlineEfficiency(s).toNumber(), 10);
    expect(state.resources.energy.toNumber()).toBeCloseTo(rate * 100 * 0.9765625, 6);
  });

  it('caps the credited time at 8 hours', () => {
    const s = producing();
    const rate = productionPerSecond(s, 'fluctuation').toNumber();
    const { state, summary } = simulateOffline(s, 10 * 3600);
    expect(OFFLINE_CAP_SECONDS).toBe(8 * 3600);
    expect(summary.seconds).toBe(OFFLINE_CAP_SECONDS);
    expect(summary.absentSeconds).toBe(10 * 3600);
    expect(state.resources.energy.toNumber()).toBeCloseTo(rate * OFFLINE_CAP_SECONDS * 0.5, 4);
  });

  it('advances play time and lifetime by real credited seconds, not effective ones', () => {
    const s = producing();
    const { state } = simulateOffline(s, 10 * 3600);
    expect(state.stats.playTimeSeconds).toBe(s.stats.playTimeSeconds + OFFLINE_CAP_SECONDS);
    expect(state.prestige.lifetimeSeconds).toBe(s.prestige.lifetimeSeconds + OFFLINE_CAP_SECONDS);
  });

  it('counts stars produced offline for the Big Crunch', () => {
    const s = makeState({
      era: 'stellar',
      resources: eraResources('stellar'),
      generators: { stellarCollapse: 5 },
    });
    const { state, summary } = simulateOffline(s, 600);
    expect(state.stats.starsProduced.gt(0)).toBe(true);
    expect(state.stats.starsProduced.toNumber()).toBeCloseTo(summary.gains.star!.toNumber(), 6);
  });

  it('does not open eras while away: they are bought', () => {
    const s = makeState({ generators: { confinement: 1e9 } });
    const { state, summary } = simulateOffline(s, 3600);
    expect(summary.eras).toEqual([]);
    expect(state.unlocked.eras).toEqual(['quantum']);
    expect(summary.milestones).toContain('firstHadron');
  });

  it('credits nothing before the Big Bang', () => {
    const s = makeState({ bigBangDone: false, generators: { fluctuation: 10 } });
    const { state, summary } = simulateOffline(s, 3600);
    expect(state).toBe(s);
    expect(summary.seconds).toBe(0);
    expect(summary.absentSeconds).toBe(0);
  });

  it('lists only resources that went up', () => {
    const { summary } = simulateOffline(producing(), 60);
    expect(Object.keys(summary.gains)).toEqual(['energy']);
  });

  it('keeps the state and flags a discarded tick', () => {
    const broken = brokenState();
    const { state, discarded, summary } = simulateOffline(broken, 100);
    expect(state).toBe(broken);
    expect(discarded).toBe(true);
    expect(summary.seconds).toBe(0);
  });

  it('does not mutate the input', () => {
    const s = createInitialState();
    const withGen = { ...s, generators: { ...s.generators, fluctuation: D(3) } };
    simulateOffline(withGen, 100);
    expect(withGen.resources.energy.eq(0)).toBe(true);
  });
});

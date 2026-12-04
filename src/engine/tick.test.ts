import { D } from './decimal';
import { createInitialState } from './state';
import { makeState } from './testing';
import { tick } from './tick';

describe('tick', () => {
  it('adds production * dt to each produced resource', () => {
    const { state, discarded } = tick(makeState({ generators: { fluctuation: 2 } }), 1);
    expect(discarded).toBe(false);
    expect(state.resources.energy.toNumber()).toBeCloseTo(2);
  });

  it('scales with fractional dt', () => {
    const { state } = tick(makeState({ generators: { fluctuation: 10 } }), 0.1);
    expect(state.resources.energy.toNumber()).toBeCloseTo(1);
  });

  it('produces several resources at once', () => {
    const { state } = tick(makeState({ generators: { quarkField: 2, confinement: 5 } }), 2);
    expect(state.resources.quark.toNumber()).toBeCloseTo(2);
    expect(state.resources.hadron.toNumber()).toBeCloseTo(2);
  });

  it('applies unlocks reached during the tick', () => {
    const { state } = tick(makeState({ generators: { fluctuation: 50 } }), 1);
    expect(state.unlocked.generators).toContain('quarkField');
  });

  it('accumulates play time', () => {
    const { state } = tick(createInitialState(), 0.5);
    expect(state.stats.playTimeSeconds).toBeCloseTo(0.5);
  });

  it('does not mutate the input state', () => {
    const input = makeState({ generators: { fluctuation: 2 } });
    tick(input, 1);
    expect(input.resources.energy.eq(0)).toBe(true);
  });

  it.each([0, -1, NaN, Infinity])('ignores invalid dt %p', (dt) => {
    const input = createInitialState();
    const result = tick(input, dt);
    expect(result.state).toBe(input);
    expect(result.discarded).toBe(false);
  });

  it('discards the tick when the result is invalid (e.g. corrupt input)', () => {
    const base = makeState({ generators: { fluctuation: 1 } });
    const broken = { ...base, resources: { ...base.resources, energy: D(NaN) } };
    const result = tick(broken, 1);
    expect(result.discarded).toBe(true);
    expect(result.state).toBe(broken);
    expect(result.state.stats.playTimeSeconds).toBe(broken.stats.playTimeSeconds);
  });

  it('applies upgrade multipliers', () => {
    const { state } = tick(
      makeState({ generators: { fluctuation: 3 }, upgrades: ['strongerFluctuations'] }),
      1,
    );
    expect(state.resources.energy.toNumber()).toBeCloseTo(6);
  });

  it('handles large offline-sized steps', () => {
    const { state, discarded } = tick(makeState({ generators: { fluctuation: 10 } }), 144);
    expect(discarded).toBe(false);
    expect(state.resources.energy.toNumber()).toBeCloseTo(1440);
  });

  it('accumulates the stars produced in this universe', () => {
    const { state } = tick(makeState({ generators: { stellarCollapse: 10 } }), 2);
    expect(state.stats.starsProduced.toNumber()).toBeCloseTo(state.resources.star.toNumber());
    expect(state.stats.starsProduced.gt(0)).toBe(true);
  });

  it('keeps counting stars that were spent', () => {
    const s = makeState({ generators: { stellarCollapse: 10 }, starsProduced: 5 });
    const { state } = tick(s, 2);
    expect(state.stats.starsProduced.toNumber()).toBeCloseTo(5 + state.resources.star.toNumber());
  });
});

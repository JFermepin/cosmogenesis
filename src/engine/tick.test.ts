import { GENERATORS, GENERATOR_SCALE, GENERATOR_THRESHOLDS } from './content';
import { D } from './decimal';
import { makeState } from './testing';
import { tick } from './tick';

/** Producción por segundo de una unidad de un generador (ya reescalada), sin mejoras. */
const perSecond = (id: keyof typeof GENERATORS) => Number(GENERATORS[id].produces.perSecond);

describe('tick', () => {
  it('adds production * dt to each produced resource', () => {
    const { state, discarded } = tick(makeState({ generators: { fluctuation: 2 } }), 1);
    expect(discarded).toBe(false);
    expect(state.resources.energy.toNumber()).toBeCloseTo(2 * perSecond('fluctuation'));
  });

  it('scales with fractional dt', () => {
    const t1 = GENERATOR_THRESHOLDS[0];
    const { state } = tick(makeState({ generators: { fluctuation: t1 } }), 0.1);
    // t1 unidades × perSecond × 0,1 s × ×2 del primer umbral.
    expect(state.resources.energy.toNumber()).toBeCloseTo(t1 * perSecond('fluctuation') * 0.1 * 2);
  });

  it('produces several resources at once', () => {
    const { state } = tick(makeState({ generators: { quarkField: 2, confinement: 5 } }), 2);
    expect(state.resources.quark.toNumber()).toBeCloseTo(2 * perSecond('quarkField') * 2);
    expect(state.resources.hadron.toNumber()).toBeCloseTo(5 * perSecond('confinement') * 2);
  });

  it('applies unlocks reached during the tick', () => {
    const { state } = tick(makeState({ generators: { fluctuation: 200 } }), 1);
    expect(state.unlocked.generators).toContain('quarkField');
  });

  it('accumulates play time', () => {
    const { state } = tick(makeState(), 0.5);
    expect(state.stats.playTimeSeconds).toBeCloseTo(0.5);
  });

  it('accumulates lifetime seconds', () => {
    const { state } = tick(makeState(), 0.5);
    expect(state.prestige.lifetimeSeconds).toBeCloseTo(0.5);
  });

  it('does not mutate the input state', () => {
    const input = makeState({ generators: { fluctuation: 2 } });
    tick(input, 1);
    expect(input.resources.energy.eq(0)).toBe(true);
  });

  it.each([0, -1, NaN, Infinity])('ignores invalid dt %p', (dt) => {
    const input = makeState();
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
    expect(state.resources.energy.toNumber()).toBeCloseTo(6 * perSecond('fluctuation'));
  });

  it('handles large offline-sized steps', () => {
    const t1 = GENERATOR_THRESHOLDS[0];
    const { state, discarded } = tick(makeState({ generators: { fluctuation: t1 } }), 144);
    expect(discarded).toBe(false);
    // t1 unidades × perSecond × 144 s × ×2 del primer umbral.
    expect(state.resources.energy.toNumber()).toBeCloseTo(t1 * perSecond('fluctuation') * 144 * 2);
  });

  it('accumulates the stars produced in this universe, not the star balance', () => {
    const s = makeState({ resources: { star: 100 }, generators: { stellarCollapse: 10 } });
    const { state } = tick(s, 2);
    const produced = state.resources.star.sub(100).toNumber();
    expect(produced).toBeGreaterThan(0);
    expect(state.stats.starsProduced.toNumber()).toBeCloseTo(produced);
  });

  it('does not count production of other resources as stars', () => {
    const { state } = tick(makeState({ generators: { fluctuation: 10 } }), 2);
    expect(state.resources.energy.gt(0)).toBe(true);
    expect(state.stats.starsProduced.eq(0)).toBe(true);
  });

  it('keeps counting stars that were spent', () => {
    const s = makeState({ generators: { stellarCollapse: 10 }, starsProduced: 5 });
    const { state } = tick(s, 2);
    expect(state.stats.starsProduced.toNumber()).toBeCloseTo(5 + state.resources.star.toNumber());
  });
});

it('produces nothing before the Big Bang', () => {
  const s = makeState({ bigBangDone: false, generators: { fluctuation: 10 } });
  const { state } = tick(s, 10);
  expect(state).toBe(s);
});

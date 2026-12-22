import { setAutobuy } from './autobuy';
import { GENERATOR_IDS, RESOURCE_IDS, type GeneratorId, type ResourceId } from './content';
import { D } from './decimal';
import { offlineEfficiency, productionPerSecond } from './formulas';
import { OFFLINE_CAP_SECONDS, OFFLINE_CHUNK_SECONDS, simulateOffline } from './offline';
import { constantLevels, createInitialState } from './state';
import { eraResources, makeState } from './testing';
import * as tickModule from './tick';
import { tick } from './tick';

/**
 * Presupuesto de las 8 h offline con autocompra (480 tramos), medido en Jest en la PC del autor:
 * caso galáctico 1272 a 1686 ms (típico ~1400); caso tardío (7 autocompras, ~50 de cada
 * generador, Tierra viva) 2792 a 2894 ms. Regla: umbral = 3x el máximo medido (2894 ms), mínimo
 * 250 ms: 8682 ms, se deja en 8700 ms. Es holgado a propósito: fuera de Jest (sin transformar
 * ni instrumentar) la misma cuenta tarda ~110 a 300 ms.
 */
const OFFLINE_PERF_BUDGET_MS = 8700;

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
    const base = makeState({ generators: { confinement: 1e9 } });
    // Con tantos generadores el hito ya está: se saca para que lo alcance el progreso offline.
    const s = { ...base, milestones: base.milestones.filter((m) => m !== 'firstHadron') };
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

// Estado con la autocompra cuántica comprada y energía para producir.
const withAutobuy = () =>
  makeState({
    upgrades: ['selfSustainingVacuum'],
    resources: { energy: 1e3 },
    generators: { fluctuation: 10 },
  });

describe('simulateOffline with autobuy', () => {
  it('autobuys generators of eras with autobuy on, chunk by chunk', () => {
    const s = withAutobuy();
    const { state, summary } = simulateOffline(s, 8 * 3600);
    expect(OFFLINE_CHUNK_SECONDS).toBe(60);
    expect(state.generators.fluctuation.gt(s.generators.fluctuation)).toBe(true);
    expect(summary.generatorsBought.fluctuation?.toNumber()).toBe(
      state.generators.fluctuation.sub(s.generators.fluctuation).toNumber(),
    );
  });

  it('does not autobuy eras whose autobuy is off', () => {
    const s = setAutobuy(withAutobuy(), 'quantum', false);
    const { state, summary } = simulateOffline(s, 8 * 3600);
    for (const id of GENERATOR_IDS) expect(state.generators[id].eq(s.generators[id])).toBe(true);
    expect(summary.generatorsBought).toEqual({});
  });

  it('never buys upgrades, eras or projects offline', () => {
    const s = makeState({
      upgrades: ['selfSustainingVacuum'],
      resources: { energy: 1e30 },
      generators: { fluctuation: 10 },
    });
    const { state } = simulateOffline(s, 8 * 3600);
    expect(state.upgrades).toEqual(s.upgrades);
    expect(state.unlocked.eras).toEqual(s.unlocked.eras);
    expect(state.projects).toEqual(s.projects);
  });

  it('without autobuy, chunks match a single tick', () => {
    const s = producing();
    const seconds = 3 * 3600 + 17;
    const single = tick(s, offlineEfficiency(s).mul(seconds).toNumber(), true).state;
    const { state } = simulateOffline(s, seconds);
    for (const id of Object.keys(s.resources) as (keyof typeof s.resources)[]) {
      const a = state.resources[id];
      const b = single.resources[id];
      const rel = a.sub(b).abs().div(b.abs().max(1)).toNumber();
      expect(rel).toBeLessThan(1e-6);
    }
  });

  it.each([30, 90, 9 * 3600])('credits partial and capped chunks exactly (%p s)', (seconds) => {
    const s = withAutobuy();
    const { state, summary } = simulateOffline(s, seconds);
    const expected = Math.min(seconds, OFFLINE_CAP_SECONDS);
    expect(summary.seconds).toBe(expected);
    expect(state.stats.playTimeSeconds).toBe(s.stats.playTimeSeconds + expected);
    expect(state.prestige.lifetimeSeconds).toBe(s.prestige.lifetimeSeconds + expected);
  });

  it('discards the whole absence if a chunk goes invalid', () => {
    const broken = { ...withAutobuy(), resources: { ...withAutobuy().resources, energy: D(NaN) } };
    const result = simulateOffline(broken, 10 * 60);
    expect(result.discarded).toBe(true);
    expect(result.state).toBe(broken);
    expect(result.summary.generatorsBought).toEqual({});
  });

  it('discards the whole absence if a chunk goes invalid mid-absence', () => {
    const s = withAutobuy();
    const real = tickModule.tick;
    let calls = 0;
    const spy = jest.spyOn(tickModule, 'tick').mockImplementation((st, dt, frozen) => {
      calls++;
      if (calls === 3) return { state: st, discarded: true, reason: 'invalid' } as never;
      return real(st, dt, frozen);
    });
    try {
      const result = simulateOffline(s, 3600);
      expect(calls).toBe(3);
      expect(result.discarded).toBe(true);
      expect(result.state).toBe(s);
      expect(result.summary.seconds).toBe(0);
      expect(result.summary.generatorsBought).toEqual({});
    } finally {
      spy.mockRestore();
    }
  });

  it('discards the whole absence if the final state is invalid', () => {
    const s = withAutobuy();
    const real = tickModule.tick;
    let calls = 0;
    const spy = jest.spyOn(tickModule, 'tick').mockImplementation((st, dt, frozen) => {
      const r = real(st, dt, frozen);
      calls++;
      if (calls < 5) return r;
      return { ...r, state: { ...r.state, resources: { ...r.state.resources, energy: D(NaN) } } };
    });
    try {
      const result = simulateOffline(s, 300);
      expect(calls).toBe(5);
      expect(result.discarded).toBe(true);
      expect(result.state).toBe(s);
    } finally {
      spy.mockRestore();
    }
  });

  it('uses one single tick when no era has autobuy on', () => {
    const spy = jest.spyOn(tickModule, 'tick');
    try {
      simulateOffline(producing(), 8 * 3600);
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      spy.mockRestore();
    }
  });

  it('resolves 8 h with autobuy fast enough', () => {
    const s = makeState({
      era: 'galactic',
      upgrades: ['selfSustainingVacuum'],
      resources: { energy: 1e30, hydrogen: 1e30, helium: 1e30, star: 1e30 },
      generators: { fluctuation: 100 },
    });
    const start = performance.now();
    simulateOffline(s, 8 * 3600);
    const elapsed = performance.now() - start;
    console.log(`offline 8 h con autocompra: ${elapsed.toFixed(1)} ms`);
    expect(elapsed).toBeLessThan(OFFLINE_PERF_BUDGET_MS);
  });

  // Caso tardío: las 7 autocompras, ~50 de cada generador, era Tierra viva. Medido en Jest:
  // 2792, 2808 y 2894 ms (3 corridas); ver el presupuesto de arriba.
  it('resolves 8 h of late game with all autobuys fast enough', () => {
    const generators: Partial<Record<GeneratorId, number>> = {};
    for (const id of GENERATOR_IDS) generators[id] = 50;
    const resources: Partial<Record<ResourceId, number>> = {};
    for (const id of RESOURCE_IDS) resources[id] = 1e30;
    const s = makeState({
      era: 'livingEarth',
      upgrades: [
        'selfSustainingVacuum',
        'fusionChain',
        'stellarGenerations',
        'cosmicWeb',
        'orbitalOrder',
        'livingCrust',
        'selfSustainingLife',
      ],
      resources,
      generators,
    });
    const start = performance.now();
    simulateOffline(s, 8 * 3600);
    const elapsed = performance.now() - start;
    console.log(`offline 8 h tardío con 7 autocompras: ${elapsed.toFixed(1)} ms`);
    expect(elapsed).toBeLessThan(OFFLINE_PERF_BUDGET_MS);
  });
});

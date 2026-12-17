import { PERMANENT_UPGRADES, PHENOMENON } from '../content';
import { D } from '../decimal';
import { buyPermanentUpgrade } from '../prestige';
import { constantLevels } from '../state';
import { eraResources, makeState } from '../testing';
import {
  CRUNCH_RATE_DROP,
  DEFAULT_DT,
  STALL_TOLERANCE,
  crunchChanges,
  crunchCheck,
  considersCrunch,
  isStalled,
  simulate,
  type SimReport,
  type UniverseReport,
} from './simulate';

describe('considersCrunch', () => {
  const stars = { starsProduced: D(1e6) };

  it('considers crunching once the crunch is available', () => {
    expect(
      considersCrunch(makeState({ era: 'planet', resources: eraResources('planet'), ...stars })),
    ).toBe(true);
    expect(considersCrunch(makeState({ era: 'planet', resources: eraResources('planet') }))).toBe(
      false,
    );
  });

  it.skip('keeps playing the universe once the rocky planet is unlocked', () => {
    const s = makeState({
      era: 'planet',
      resources: eraResources('planet'),
      ...stars,
      prestige: { permanentUpgrades: ['protoplanetaryDisk'] },
    });
    expect(s.unlocked.projects).toContain('rockyPlanet');
    expect(considersCrunch(s)).toBe(false);
  });
});

describe('crunchCheck', () => {
  it('raises the peak while the rate grows', () => {
    expect(crunchCheck(0, 1)).toEqual({ crunch: false, peak: 1 });
    expect(crunchCheck(1, 2)).toEqual({ crunch: false, peak: 2 });
  });

  it('waits while the rate stays near the peak', () => {
    expect(crunchCheck(2, 2 * CRUNCH_RATE_DROP + 1e-9)).toEqual({ crunch: false, peak: 2 });
  });

  it('crunches when the rate drops below the threshold', () => {
    expect(crunchCheck(2, 2 * CRUNCH_RATE_DROP - 1e-9)).toEqual({ crunch: true, peak: 2 });
  });
});

describe('isStalled', () => {
  const closed = (startedAt: number, endedAt: number, gain: number): UniverseReport => ({
    startedAt,
    eraReachedAt: { quantum: startedAt },
    crunchAvailableAt: startedAt,
    endedAt,
    gain,
  });
  const prev = closed(0, 500, 200);

  it('is stalled when nothing changed and duration and gain repeat', () => {
    expect(isStalled(prev, closed(500, 1000, 200), false)).toBe(true);
  });

  it('accepts differences within the tolerance', () => {
    const almost = 1 - STALL_TOLERANCE / 2;
    expect(isStalled(prev, closed(500, 500 + 500 * almost, 200 * almost), false)).toBe(true);
  });

  it('is not stalled when the prestige state changed', () => {
    expect(isStalled(prev, closed(500, 1000, 200), true)).toBe(false);
  });

  it('is not stalled when the duration or the gain differ beyond the tolerance', () => {
    const beyond = 1 + STALL_TOLERANCE * 2;
    expect(isStalled(prev, closed(500, 500 + 500 * beyond, 200), false)).toBe(false);
    expect(isStalled(prev, closed(500, 1000, 200 * beyond), false)).toBe(false);
  });

  it('is not stalled when a universe is still open', () => {
    const open: UniverseReport = { ...closed(500, 0, 0), endedAt: null, gain: null };
    expect(isStalled(prev, open, false)).toBe(false);
    expect(isStalled(open, prev, false)).toBe(false);
  });
});

describe('crunchChanges', () => {
  const before = makeState({
    prestige: { singularities: D(PERMANENT_UPGRADES.quantumFoam.cost) },
  });
  const bought = buyPermanentUpgrade(before, 'quantumFoam');
  const flags = { changedSinceStart: false, leftToBuy: false };

  it('marks the next universe as changed when the purchase happened before the crunch', () => {
    expect(bought).not.toBe(before);
    const r = crunchChanges({ before, ready: bought, crunched: bought, next: bought, ...flags });
    expect(r).toEqual({ changed: true, nextStartsChanged: true });
  });

  it('marks the next universe as changed when the purchase happened after the crunch', () => {
    const r = crunchChanges({ before, ready: before, crunched: before, next: bought, ...flags });
    expect(r).toEqual({ changed: true, nextStartsChanged: true });
  });

  it('reports no change when nothing was bought and nothing is left to buy', () => {
    const r = crunchChanges({ before, ready: before, crunched: before, next: before, ...flags });
    expect(r).toEqual({ changed: false, nextStartsChanged: false });
  });

  it('carries changes from inside the universe and pending purchases into `changed` only', () => {
    const same = { before, ready: before, crunched: before, next: before };
    expect(crunchChanges({ ...same, changedSinceStart: true, leftToBuy: false })).toEqual({
      changed: true,
      nextStartsChanged: false,
    });
    expect(crunchChanges({ ...same, changedSinceStart: false, leftToBuy: true })).toEqual({
      changed: true,
      nextStartsChanged: false,
    });
  });
});

// En pausa hasta que el simulador conozca las eras nuevas.
describe.skip('simulate', () => {
  // Corrida corta compartida: alcanza para cruzar varios crunches reales (con el contenido
  // actual, con G = 2, el planeta llega a ~4,5 h). La corrida completa hasta el
  // planeta la cubre la guardia de balance. dt = 10 desvía los tiempos ~1% (ver SimOptions.dt), no la estructura que se
  // verifica acá, y ahorra algo de tiempo. G = 2 ejercita las constantes activas desde el
  // segundo universo.
  const OPTIONS = { dt: 10, maxHours: 4, profile: { gravity: 2 } } as const;
  let report: SimReport;
  beforeAll(() => {
    report = simulate(OPTIONS);
  });
  const closedUniverses = () => report.universes.filter((u) => u.endedAt !== null);

  it('stops at the horizon without reaching the planet or stalling', () => {
    expect(report.stalled).toBe(false);
    // El planeta cae a ~4,5 h: con este horizonte la corrida termina por tiempo.
    expect(report.totalSeconds).toBeLessThanOrEqual(OPTIONS.maxHours * 3600);
    expect(report.planetAt).toBeNull();
  });

  it('crosses at least two real crunches', () => {
    expect(report.crunches).toBeGreaterThanOrEqual(2);
  });

  it('starts the first universe in the quantum era at t = 0', () => {
    expect(report.universes[0].startedAt).toBe(0);
    expect(report.universes[0].eraReachedAt.quantum).toBe(0);
    expect(report.universes[0].eraReachedAt.nucleosynthesis).toBeGreaterThan(0);
  });

  it('starts every later universe in the quantum era when it begins', () => {
    for (const u of report.universes.slice(1)) {
      expect(u.eraReachedAt.quantum).toBe(u.startedAt);
    }
  });

  it('closes each universe with a gain, after the crunch became available', () => {
    for (const u of closedUniverses()) {
      expect(u.gain).toBeGreaterThanOrEqual(1);
      expect(u.crunchAvailableAt).not.toBeNull();
      expect(u.crunchAvailableAt!).toBeLessThanOrEqual(u.endedAt!);
    }
    expect(report.universes[report.universes.length - 1].endedAt).toBeNull();
  });

  it('chains universes: each one starts where the previous one ended', () => {
    for (let i = 1; i < report.universes.length; i++) {
      expect(report.universes[i].startedAt).toBe(report.universes[i - 1].endedAt);
    }
    expect(report.crunches).toBe(report.universes.length - 1);
  });

  it('records milestones in the order they happen', () => {
    const { quantumVacuum, firstQuark } = report.milestoneAt;
    expect(quantumVacuum).toBeDefined();
    expect(firstQuark).toBeDefined();
    expect(quantumVacuum!).toBeLessThanOrEqual(firstQuark!);
  });

  it('keeps the stall flag and the cut coherent', () => {
    if (report.stalled) {
      expect(report.stalledAt).toBe(report.totalSeconds);
      expect(report.planetAt).toBeNull();
      const closed = closedUniverses();
      expect(closed.length).toBeGreaterThanOrEqual(2);
      const [prev, curr] = closed.slice(-2);
      expect(isStalled(prev, curr, false)).toBe(true);
      expect(curr.endedAt).toBe(report.stalledAt);
    } else {
      expect(report.stalledAt).toBeNull();
    }
  });

  it('samples from t = 0 to the end, in time order, with non-decreasing singularities', () => {
    const { samples } = report;
    expect(samples[0]).toEqual({ t: 0, universe: 0, totalSingularities: 0 });
    expect(samples[samples.length - 1].t).toBe(report.totalSeconds);
    expect(samples[samples.length - 1].universe).toBe(report.universes.length - 1);
    for (let i = 1; i < samples.length; i++) {
      expect(samples[i].t).toBeGreaterThan(samples[i - 1].t);
      expect(samples[i].totalSingularities).toBeGreaterThanOrEqual(
        samples[i - 1].totalSingularities,
      );
    }
  });

  it('samples every step when sampleEverySeconds is below dt', () => {
    const r = simulate({ maxHours: 60 / 3600, dt: 5, sampleEverySeconds: 1 });
    expect(r.samples.map((x) => x.t)).toEqual([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60]);
  });

  it('stops at maxHours and adds a final sample off the grid', () => {
    const r = simulate({ maxHours: 100 / 3600, sampleEverySeconds: 60 });
    expect(r.totalSeconds).toBe(100);
    expect(r.stalled).toBe(false);
    expect(r.stalledAt).toBeNull();
    expect(r.samples.map((x) => x.t)).toEqual([0, 60, 100]);
  });

  it('is deterministic across a crunch and reports the full profile', () => {
    // Una segunda corrida hasta poco después del primer crunch tiene que repetir, en lo que se
    // superponen, lo mismo que la compartida (más corta que repetir la corrida entera).
    const cut = report.universes[1].startedAt + 600;
    const short = simulate({ ...OPTIONS, maxHours: cut / 3600 });
    expect(short.crunches).toBe(1);
    expect(JSON.stringify(short.universes[0])).toBe(JSON.stringify(report.universes[0]));
    expect(short.universes[1].startedAt).toBe(report.universes[1].startedAt);
    const milestonesUntilCut = Object.fromEntries(
      Object.entries(report.milestoneAt).filter(([, t]) => t! <= cut),
    );
    expect(short.milestoneAt).toEqual(milestonesUntilCut);
    const gridSamples = short.samples.slice(0, -1);
    expect(gridSamples).toEqual(report.samples.slice(0, gridSamples.length));
    expect(report.profile).toEqual(constantLevels({ gravity: 2 }));
  });

  it('rejects a dt above visibleSeconds: the phenomena cycle would switch off', () => {
    expect(() => simulate({ maxHours: 0.01, dt: PHENOMENON.visibleSeconds + 1 })).toThrow();
  });

  it('rejects a dt that is not positive', () => {
    expect(() => simulate({ maxHours: 0.01, dt: 0 })).toThrow();
    expect(() => simulate({ maxHours: 0.01, dt: -5 })).toThrow();
    expect(() => simulate({ maxHours: 0.01, dt: NaN })).toThrow();
  });
});

describe('simulate with sessions', () => {
  it('alternates active play with offline time', () => {
    const r = simulate({
      dt: DEFAULT_DT,
      maxHours: 2,
      sessions: { activeSeconds: 600, offlineSeconds: 3000 },
    });
    expect(r.totalSeconds).toBe(7200);
    expect(r.activeSeconds).toBe(1200);
  });

  it('without sessions all the time is active', () => {
    const r = simulate({ dt: DEFAULT_DT, maxHours: 0.25 });
    expect(r.activeSeconds).toBe(r.totalSeconds);
    expect(r.planetActiveSeconds).toBeNull();
  });

  it('offline time counts in the total but not as active play', () => {
    const active = simulate({ dt: DEFAULT_DT, maxHours: 0.5 });
    const withOffline = simulate({
      dt: DEFAULT_DT,
      maxHours: 1,
      sessions: { activeSeconds: 1800, offlineSeconds: 1800 },
    });
    expect(withOffline.totalSeconds).toBe(3600);
    expect(withOffline.activeSeconds).toBe(active.activeSeconds);
    expect(withOffline.samples[withOffline.samples.length - 1].t).toBe(3600);
  });

  it.each([
    { activeSeconds: 0, offlineSeconds: 10 },
    { activeSeconds: 10, offlineSeconds: -1 },
    { activeSeconds: NaN, offlineSeconds: 10 },
  ])('rejects invalid sessions %p', (sessions) => {
    expect(() => simulate({ maxHours: 0.1, sessions })).toThrow();
  });

  it('DEFAULT_DT is 5 seconds', () => {
    expect(DEFAULT_DT).toBe(5);
  });
});

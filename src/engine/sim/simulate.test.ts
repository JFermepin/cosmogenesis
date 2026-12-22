import {
  PERMANENT_UPGRADES,
  PERMANENT_UPGRADE_IDS,
  PHENOMENON,
  PROJECTS,
  UPGRADES,
  UPGRADES_BY_ERA,
} from '../content';
import { D, type DecimalSource } from '../decimal';
import { buyPermanentUpgrade, canBigCrunch, singularityGain } from '../prestige';
import { resourceRatePerSecond } from '../formulas';
import { constantLevels } from '../state';
import { eraResources, gateUpgrades, makeState, type StateOverrides } from '../testing';
import {
  CRUNCH_RATE_DROP,
  DEFAULT_DT,
  NEAR_GOAL_SECONDS,
  STALL_TOLERANCE,
  crunchChanges,
  crunchCheck,
  considersCrunch,
  isStalled,
  paysEraKey,
  secondsToGoal,
  simulate,
  type SimReport,
  type UniverseReport,
} from './simulate';

describe('considersCrunch', () => {
  // Con 1e10 estrellas el crunch está disponible y paga alguna permanente.
  const stars = { starsProduced: D(1e10), generators: { dwarfGalaxy: 1 } };
  /** La era siguiente (Solar) está abierta por el Disco, y lejos: no se produce su recurso. */
  const farFromSolar = {
    era: 'galactic',
    resources: eraResources('galactic'),
    prestige: { permanentUpgrades: ['protoplanetaryDisk'] as const },
    ...stars,
  } as const;

  it('considers crunching once the crunch is available and the next era is far', () => {
    expect(considersCrunch(makeState(farFromSolar))).toBe(true);
    expect(considersCrunch(makeState({ ...farFromSolar, starsProduced: D(0) }))).toBe(false);
  });

  it('does not crunch when the gain pays for no new permanent upgrade', () => {
    const s = makeState({
      ...farFromSolar,
      prestige: { permanentUpgrades: [...PERMANENT_UPGRADE_IDS] },
    });
    expect(considersCrunch(s)).toBe(false);
  });

  it('does not crunch when the gain is too small for the upgrades still missing', () => {
    const poor = makeState({ ...farFromSolar, starsProduced: D(10) });
    const { permanentUpgrades } = poor.prestige;
    const missing = PERMANENT_UPGRADE_IDS.filter((id) => !permanentUpgrades.includes(id));
    expect(canBigCrunch(poor)).toBe(true);
    expect(missing.length).toBeGreaterThan(0);
    for (const id of missing) {
      expect(singularityGain(poor).toNumber()).toBeLessThan(Number(PERMANENT_UPGRADES[id].cost));
    }
    expect(secondsToGoal(poor)).toBeGreaterThan(NEAR_GOAL_SECONDS);
    expect(considersCrunch(poor)).toBe(false);
  });

  it('does not crunch with the next era already affordable', () => {
    const near = makeState({
      ...farFromSolar,
      resources: eraResources('solar'),
      upgrades: gateUpgrades('galactic'),
    });
    expect(secondsToGoal(near)).toBe(0);
    expect(considersCrunch(near)).toBe(false);
  });

  it('never waits for a locked era', () => {
    const locked = makeState({ ...farFromSolar, resources: eraResources('solar'), prestige: {} });
    expect(secondsToGoal(locked)).toBe(Infinity);
  });

  it('waits for the mandatory upgrades of the era, not just for the era cost', () => {
    const quantumGate = gateUpgrades('quantum');
    const gated = (upgrades: typeof quantumGate) =>
      makeState({
        era: 'quantum',
        resources: eraResources('nucleosynthesis'),
        generators: { fluctuation: 5 },
        upgrades,
      });
    // Con la era pagable y todas las mejoras compradas, el objetivo está a mano.
    expect(secondsToGoal(gated(quantumGate))).toBe(0);
    // Falta una mejora ya desbloqueada pero que todavía no alcanza: se espera a juntarla.
    const missing = gated(quantumGate.filter((id) => id !== 'strongerFluctuations'));
    expect(missing.unlocked.upgrades).toContain('strongerFluctuations');
    const rate = resourceRatePerSecond(missing, UPGRADES.strongerFluctuations.cost.resource);
    const expected = D(UPGRADES.strongerFluctuations.cost.amount)
      .sub(missing.resources[UPGRADES.strongerFluctuations.cost.resource])
      .div(rate)
      .toNumber();
    expect(expected).toBeGreaterThan(0);
    expect(secondsToGoal(missing)).toBeCloseTo(expected, 6);
    // Falta una que ni siquiera se desbloqueó: no se alcanza esperando.
    const locked = gated(quantumGate.filter((id) => id !== 'quarkCondensation'));
    expect(locked.unlocked.upgrades).not.toContain('quarkCondensation');
    expect(secondsToGoal(locked)).toBe(Infinity);
  });

  it('measures the way to the final project in the last era', () => {
    const { resource, amount } = PROJECTS.firstCell.cost;
    const at = (value: DecimalSource) =>
      secondsToGoal(
        makeState({
          era: 'livingEarth',
          resources: { [resource]: value },
          upgrades: gateUpgrades('livingEarth'),
        }),
      );
    expect(at(amount)).toBe(0);
    expect(at(0)).toBe(Infinity);
  });
});

describe('paysEraKey', () => {
  const ready = {
    era: 'galactic' as const,
    resources: eraResources('galactic'),
    upgrades: [...UPGRADES_BY_ERA.galactic],
    starsProduced: D(1e12),
    generators: { dwarfGalaxy: 1 },
  } satisfies StateOverrides;

  it('is true when the next era is locked and the gain pays for its key', () => {
    expect(paysEraKey(makeState(ready))).toBe(true);
  });

  it('is false with upgrades of the current era left to buy', () => {
    expect(paysEraKey(makeState({ ...ready, upgrades: [] }))).toBe(false);
  });

  it('is false when the gain does not pay for the key, or the era is already open', () => {
    expect(paysEraKey(makeState({ ...ready, starsProduced: D(0) }))).toBe(false);
    expect(
      paysEraKey(makeState({ ...ready, prestige: { permanentUpgrades: ['protoplanetaryDisk'] } })),
    ).toBe(false);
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

  it('marks the next universe as changed when the cosmic memory grew', () => {
    const crunched = { ...before, prestige: { ...before.prestige, furthestEra: 4 } };
    const r = crunchChanges({ before, ready: before, crunched, next: crunched, ...flags });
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

describe('simulate', () => {
  // Corrida corta compartida: alcanza para cruzar varios crunches reales (con el contenido
  // actual, el perfil base llega al final a ~6,1 h). La corrida completa hasta el
  // final la cubre la guardia de balance. dt = 10 desvía los tiempos ~1% (ver SimOptions.dt), no la estructura que se
  // verifica acá, y ahorra algo de tiempo. G = 2 ejercita las constantes activas desde el
  // segundo universo.
  const OPTIONS = { dt: 10, maxHours: 4, profile: { gravity: 2 } } as const;
  let report: SimReport;
  beforeAll(() => {
    report = simulate(OPTIONS);
  });
  const closedUniverses = () => report.universes.filter((u) => u.endedAt !== null);

  it('stops at the horizon without reaching the end or stalling', () => {
    expect(report.stalled).toBe(false);
    // El final cae a ~6,1 h en el perfil base: con este horizonte la corrida termina por tiempo.
    expect(report.totalSeconds).toBeLessThanOrEqual(OPTIONS.maxHours * 3600);
    expect(report.finalAt).toBeNull();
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
      expect(report.finalAt).toBeNull();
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

  it('records the milestone that the first crunch itself gives', () => {
    expect(report.milestoneAt.cyclicUniverse).toBe(report.universes[0].endedAt);
  });

  it('notes novelties in order: every crunch counts, buying something again does not', () => {
    const { noveltyAt, universes } = report;
    for (let i = 1; i < noveltyAt.length; i++) {
      expect(noveltyAt[i]).toBeGreaterThanOrEqual(noveltyAt[i - 1]);
    }
    for (const u of closedUniverses()) expect(noveltyAt).toContain(u.endedAt);
    // Justo después de un crunch se recompran las primeras mejoras: no son novedad.
    const second = universes[1];
    expect(noveltyAt.filter((t) => t > second.startedAt && t < second.startedAt + 120)).toEqual([]);
  });

  it('is deterministic across a crunch and reports the full profile', () => {
    // Una segunda corrida hasta poco después del primer crunch tiene que repetir, en lo que se
    // superponen, lo mismo que la compartida (más corta que repetir la corrida entera).
    const cut = report.universes[1].startedAt + 120;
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
    expect(r.finalActiveSeconds).toBeNull();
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

describe('simulate tracking options', () => {
  it('records tap share samples only when asked', () => {
    const off = simulate({ dt: 10, maxHours: 0.1 });
    expect(off.tapShare).toBeUndefined();
    const on = simulate({ dt: 10, maxHours: 0.1, trackTapShare: true });
    expect(on.tapShare).toBeDefined();
    expect(on.tapShare!.length).toBeGreaterThan(0);
    expect(on.tapShare![0]).toEqual(
      expect.objectContaining({ t: 10, universe: 0, era: 'quantum' }),
    );
    for (const sample of on.tapShare!) {
      expect(sample.share).toBeGreaterThanOrEqual(0);
      expect(sample.share).toBeLessThanOrEqual(1);
    }
  });

  it('stops when stopAtEra opens', () => {
    const full = simulate({ dt: 10, maxHours: 0.5 });
    const stopped = simulate({ dt: 10, maxHours: 0.5, stopAtEra: 'nucleosynthesis' });
    const at = stopped.universes[0].eraReachedAt.nucleosynthesis;
    expect(at).toBeDefined();
    expect(at).toBe(stopped.totalSeconds);
    expect(stopped.totalSeconds).toBeLessThan(full.totalSeconds);
  });

  it('records the first purchase time of each upgrade', () => {
    const report = simulate({ dt: 10, maxHours: 0.1 });
    const ids = Object.keys(report.upgradeFirstAt);
    expect(ids.length).toBeGreaterThan(0);
    for (const t of Object.values(report.upgradeFirstAt) as number[]) {
      expect(t).toBeGreaterThan(0);
      expect(t).toBeLessThanOrEqual(report.totalSeconds);
    }
  });
});

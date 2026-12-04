import { constantLevels } from '../state';
import { CRUNCH_RATE_DROP, crunchCheck, simulate } from './simulate';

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

describe('simulate', () => {
  // Una hora con el contenido real: rápido y suficiente para las primeras eras.
  const report = simulate({ maxHours: 1 });

  it('starts the first universe in the quantum era at t = 0', () => {
    expect(report.universes[0].startedAt).toBe(0);
    expect(report.universes[0].eraReachedAt.quantum).toBe(0);
  });

  it('reaches the second era within the first hour', () => {
    expect(report.universes[0].eraReachedAt.nucleosynthesis).toBeGreaterThan(0);
  });

  it('records milestones in the order they happen', () => {
    const { quantumVacuum, firstQuark } = report.milestoneAt;
    expect(quantumVacuum).toBeDefined();
    expect(firstQuark).toBeDefined();
    expect(quantumVacuum!).toBeLessThanOrEqual(firstQuark!);
  });

  it('samples in time order and total singularities never decrease', () => {
    for (let i = 1; i < report.samples.length; i++) {
      expect(report.samples[i].t).toBeGreaterThan(report.samples[i - 1].t);
      expect(report.samples[i].totalSingularities).toBeGreaterThanOrEqual(
        report.samples[i - 1].totalSingularities,
      );
    }
  });

  it('chains universes: each one starts where the previous one ended', () => {
    for (let i = 1; i < report.universes.length; i++) {
      expect(report.universes[i].startedAt).toBe(report.universes[i - 1].endedAt);
    }
    expect(report.crunches).toBe(report.universes.length - 1);
  });

  it('stops at maxHours', () => {
    expect(report.totalSeconds).toBeLessThanOrEqual(3600);
  });

  it('is deterministic and reports the full profile', () => {
    const a = simulate({ maxHours: 0.25, profile: { gravity: 2 } });
    const b = simulate({ maxHours: 0.25, profile: { gravity: 2 } });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.profile).toEqual(constantLevels({ gravity: 2 }));
  });

  it('rejects a dt that is not positive', () => {
    expect(() => simulate({ maxHours: 0.01, dt: 0 })).toThrow();
    expect(() => simulate({ maxHours: 0.01, dt: -5 })).toThrow();
    expect(() => simulate({ maxHours: 0.01, dt: NaN })).toThrow();
  });
});

import { archetypeFor } from '../archetypes';
import { ARCHETYPE_IDS } from '../content';
import { constantLevels } from '../state';
import { constantsNeeded } from './policy';
import type { SimReport } from './simulate';
import {
  ALL_BALANCE_PROFILES,
  ARCHETYPE_PROFILES,
  BALANCE_PROFILES,
  checkSessionTargets,
  checkTargets,
  inRange,
  summarize,
} from './targets';

function fakeReport(patch: Partial<SimReport> = {}): SimReport {
  return {
    profile: constantLevels(),
    universes: [
      {
        startedAt: 0,
        eraReachedAt: { quantum: 0, nucleosynthesis: 12 * 60 },
        crunchAvailableAt: 1.5 * 3600,
        endedAt: 2 * 3600,
        gain: 10,
      },
    ],
    milestoneAt: {},
    firstCrunchAvailableAt: 1.5 * 3600,
    planetAt: 8 * 3600,
    crunches: 5,
    totalSeconds: 8 * 3600,
    activeSeconds: 8 * 3600,
    planetActiveSeconds: 8 * 3600,
    stalled: false,
    stalledAt: null,
    samples: [],
    ...patch,
  };
}

/** Un recorrido que se cortó por estancamiento: nunca llega al planeta. */
const stalledReport = (hours: number, crunches: number) =>
  fakeReport({
    planetAt: null,
    stalled: true,
    stalledAt: hours * 3600,
    totalSeconds: hours * 3600,
    crunches,
  });

describe('BALANCE_PROFILES', () => {
  it('has the base profile and every constant at both extremes', () => {
    expect(BALANCE_PROFILES.map((p) => p.name)).toEqual([
      'base',
      'gravity-3',
      'gravity+3',
      'fineStructure-3',
      'fineStructure+3',
      'darkEnergy-3',
      'darkEnergy+3',
    ]);
  });
});

describe('ARCHETYPE_PROFILES', () => {
  it('has one profile per archetype, named archetype:<id>', () => {
    expect(ARCHETYPE_PROFILES.map((p) => p.name)).toEqual(
      ARCHETYPE_IDS.map((id) => `archetype:${id}`),
    );
  });

  it.each(ARCHETYPE_IDS)('the %s profile resolves to its own archetype', (id) => {
    const profile = ARCHETYPE_PROFILES.find((p) => p.name === `archetype:${id}`)!.profile;
    const levels = constantLevels(profile);
    expect(archetypeFor(levels, constantsNeeded(profile))).toBe(id);
  });

  it('is part of the full set that the balance script runs', () => {
    expect(ALL_BALANCE_PROFILES).toEqual([...BALANCE_PROFILES, ...ARCHETYPE_PROFILES]);
  });
});

describe('inRange', () => {
  it('includes both ends', () => {
    expect(inRange(10, [10, 15])).toBe(true);
    expect(inRange(15, [10, 15])).toBe(true);
    expect(inRange(12, [10, 15])).toBe(true);
  });

  it('rejects values outside and null', () => {
    expect(inRange(9.99, [10, 15])).toBe(false);
    expect(inRange(15.01, [10, 15])).toBe(false);
    expect(inRange(null, [10, 15])).toBe(false);
  });
});

describe('summarize', () => {
  it('converts the report into minutes and hours', () => {
    expect(summarize(fakeReport())).toEqual({
      era2Minutes: 12,
      firstCrunchHours: 1.5,
      crunches: 5,
      planetHours: 8,
      planetActiveHours: 8,
      lastUniverseHours: 8,
      stalledHours: null,
    });
  });

  it('measures the last universe from its start to the planet', () => {
    const universes = [
      { startedAt: 0, eraReachedAt: {}, crunchAvailableAt: null, endedAt: 7 * 3600, gain: 1 },
      { startedAt: 7 * 3600, eraReachedAt: {}, crunchAvailableAt: null, endedAt: null, gain: null },
    ];
    expect(
      summarize(fakeReport({ universes, planetAt: 7.45 * 3600 })).lastUniverseHours,
    ).toBeCloseTo(0.45);
    expect(summarize(fakeReport({ universes, planetAt: null })).lastUniverseHours).toBeNull();
  });

  it('uses null for what was not reached', () => {
    const s = summarize(fakeReport({ planetAt: null, firstCrunchAvailableAt: null }));
    expect(s.planetHours).toBeNull();
    expect(s.firstCrunchHours).toBeNull();
  });

  it('reports when the run stalled', () => {
    const s = summarize(stalledReport(1.4, 3));
    expect(s.stalledHours).toBeCloseTo(1.4);
    expect(s.planetHours).toBeNull();
  });
});

describe('checkTargets', () => {
  it('passes a report inside every target', () => {
    expect(checkTargets([{ name: 'base', report: fakeReport() }])).toEqual([]);
  });

  it('lists every target the base profile misses', () => {
    const failures = checkTargets([
      { name: 'base', report: fakeReport({ crunches: 1, planetAt: 20 * 3600 }) },
    ]);
    expect(failures).toHaveLength(2);
  });

  it('flags profiles that never reach the planet or drift too far from the base', () => {
    const failures = checkTargets([
      { name: 'base', report: fakeReport() },
      { name: 'gravity+3', report: fakeReport({ planetAt: null }) },
      { name: 'gravity-3', report: fakeReport({ planetAt: 20 * 3600 }) },
    ]);
    expect(failures).toHaveLength(2);
  });

  it('explains a stalled base profile instead of a missing planet time', () => {
    const failures = checkTargets([{ name: 'base', report: stalledReport(1.4, 3) }]);
    const planet = failures.find((f) => f.includes('planet'));
    expect(planet).toBe('base: stalls at 1.40 h after 3 crunches, planet never reached');
  });

  it('explains a stalled profile other than the base', () => {
    const failures = checkTargets([
      { name: 'base', report: fakeReport() },
      { name: 'darkEnergy+3', report: stalledReport(2.5, 4) },
    ]);
    expect(failures).toEqual([
      'darkEnergy+3: stalls at 2.50 h after 4 crunches, planet never reached',
    ]);
  });

  it('says when a profile ran out of time without stalling', () => {
    const failures = checkTargets([
      { name: 'base', report: fakeReport() },
      { name: 'gravity+3', report: fakeReport({ planetAt: null, totalSeconds: 30 * 3600 }) },
    ]);
    expect(failures).toEqual(['gravity+3: planet not reached in 30.00 h']);
  });

  it('accepts values exactly on the target edges', () => {
    const base = fakeReport({
      universes: [
        { ...fakeReport().universes[0], eraReachedAt: { quantum: 0, nucleosynthesis: 10 * 60 } },
      ],
    });
    expect(
      checkTargets([
        { name: 'base', report: base },
        { name: 'gravity-3', report: fakeReport({ planetAt: 0.6 * 8 * 3600 }) },
        { name: 'gravity+3', report: fakeReport({ planetAt: 1.6 * 8 * 3600 }) },
      ]),
    ).toEqual([]);
  });

  it('says the profile ratios were not checked when the base never reaches the planet', () => {
    const failures = checkTargets([
      { name: 'base', report: stalledReport(1.4, 4) },
      { name: 'gravity+3', report: fakeReport() },
    ]);
    expect(failures).toEqual([
      'base: stalls at 1.40 h after 4 crunches, planet never reached',
      'profile ratios not checked: the base profile never reached the planet',
    ]);
  });
});

describe('checkSessionTargets', () => {
  const at = (name: string, hours: number | null) => ({
    name,
    report: fakeReport({ planetActiveSeconds: hours === null ? null : hours * 3600 }),
  });

  it('passes when every profile is within the ratio of the base active time', () => {
    expect(checkSessionTargets([at('base', 8), at('darkEnergy+3', 6)])).toEqual([]);
  });

  it('flags a profile outside the ratio', () => {
    const failures = checkSessionTargets([at('base', 8), at('darkEnergy-3', 16)]);
    expect(failures).toHaveLength(1);
    expect(failures[0]).toContain('sessions darkEnergy-3');
  });

  it('flags a profile that never reaches the planet', () => {
    expect(checkSessionTargets([at('base', 8), at('gravity+3', null)])[0]).toContain(
      'sessions gravity+3',
    );
  });

  it('needs the base profile', () => {
    expect(checkSessionTargets([at('gravity+3', 8)])).toEqual(['sessions: missing base profile']);
  });
});

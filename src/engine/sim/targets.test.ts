import { archetypeFor } from '../archetypes';
import { ARCHETYPE_IDS, ERA_IDS, type EraId } from '../content';
import { constantLevels } from '../state';
import { ladderOf } from './arc';
import { constantsNeeded } from './policy';
import type { SimReport } from './simulate';
import {
  ALL_BALANCE_PROFILES,
  ARCHETYPE_PROFILES,
  BALANCE_PROFILES,
  ERA_MINUTES_TARGET,
  autobuyFraction,
  checkAttentive,
  checkSessionTargets,
  checkTargets,
  eraMinutes,
  eraWindows,
  erasFirstReachedAt,
  inRange,
  longestNoveltyGap,
  longestNoveltyGaps,
  prestigeAccelerates,
  summarize,
  firstVisitTapSamples,
  tapShareProfile,
} from './targets';

const MIN = 60;
/** Minutos en los que se abre cada era si todas duran justo su objetivo. */
const ERA_OPENS_MIN = ERA_IDS.reduce<number[]>(
  (acc, _era, i) => [...acc, i === 0 ? 0 : acc[i - 1] + ERA_MINUTES_TARGET[ERA_IDS[i - 1]]],
  [],
);
const ERA_OPENS: Partial<Record<EraId, number>> = Object.fromEntries(
  ERA_IDS.map((era, i) => [era, ERA_OPENS_MIN[i] * MIN]),
);
const FINAL_AT = (ERA_OPENS_MIN[ERA_IDS.length - 1] + ERA_MINUTES_TARGET.livingEarth) * MIN;
/** La autocompra de cada era con escalera, comprada al 30 % de la ventana de la era. */
const autobuyAt30 = () =>
  Object.fromEntries(
    ERA_IDS.flatMap((era, i) => {
      const ladder = ladderOf(era);
      if (ladder.length === 0) return [];
      const from = ERA_OPENS_MIN[i] * MIN;
      return [[ladder[ladder.length - 1], from + 0.3 * ERA_MINUTES_TARGET[era] * MIN]];
    }),
  );

function fakeReport(patch: Partial<SimReport> = {}): SimReport {
  return {
    profile: constantLevels(),
    universes: [
      {
        startedAt: 0,
        eraReachedAt: ERA_OPENS,
        crunchAvailableAt: 0.9 * 3600,
        endedAt: 1 * 3600,
        gain: 10,
      },
    ],
    milestoneAt: { firstWorld: 4 * 3600 },
    noveltyAt: Array.from({ length: 24 }, (_, i) => i * 1200),
    firstCrunchAvailableAt: 0.9 * 3600,
    finalAt: FINAL_AT,
    crunches: 5,
    totalSeconds: FINAL_AT,
    activeSeconds: FINAL_AT,
    finalActiveSeconds: FINAL_AT,
    stalled: false,
    stalledAt: null,
    samples: [],
    upgradeFirstAt: autobuyAt30(),
    tapShare: [],
    ...patch,
  };
}

/** Un recorrido que se cortó por estancamiento: nunca llega al final. */
const stalledReport = (hours: number, crunches: number) =>
  fakeReport({
    finalAt: null,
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
      era2Minutes: 4.5,
      firstCrunchHours: 0.9,
      firstRealCrunchHours: 1,
      crunches: 5,
      earthHours: 4,
      finalHours: FINAL_AT / 3600,
      noveltyGapMinutes: 20,
      finalActiveHours: FINAL_AT / 3600,
      lastUniverseHours: FINAL_AT / 3600,
      stalledHours: null,
    });
  });

  it('measures the last universe from its start to the end', () => {
    const universes = [
      { startedAt: 0, eraReachedAt: {}, crunchAvailableAt: null, endedAt: 7 * 3600, gain: 1 },
      { startedAt: 7 * 3600, eraReachedAt: {}, crunchAvailableAt: null, endedAt: null, gain: null },
    ];
    expect(
      summarize(fakeReport({ universes, finalAt: 7.45 * 3600 })).lastUniverseHours,
    ).toBeCloseTo(0.45);
    expect(summarize(fakeReport({ universes, finalAt: null })).lastUniverseHours).toBeNull();
  });

  it('uses null for what was not reached', () => {
    const s = summarize(fakeReport({ finalAt: null, firstCrunchAvailableAt: null }));
    expect(s.finalHours).toBeNull();
    expect(s.firstCrunchHours).toBeNull();
    expect(
      summarize(
        fakeReport({
          universes: [{ ...fakeReport().universes[0], endedAt: null }],
        }),
      ).firstRealCrunchHours,
    ).toBeNull();
  });

  it('reports when the run stalled', () => {
    const s = summarize(stalledReport(1.4, 3));
    expect(s.stalledHours).toBeCloseTo(1.4);
    expect(s.finalHours).toBeNull();
  });
});

describe('longestNoveltyGap', () => {
  it('is the longest stretch between two novelties, and says where it starts', () => {
    const report = fakeReport({ noveltyAt: [60, 400, 3000, 3600], finalAt: 4000 });
    expect(longestNoveltyGap(report)).toEqual({ from: 400, seconds: 2600 });
  });

  it('counts the stretch before the first novelty and the one before the end', () => {
    expect(longestNoveltyGap(fakeReport({ noveltyAt: [900, 1000], finalAt: 1100 }))).toEqual({
      from: 0,
      seconds: 900,
    });
    expect(longestNoveltyGap(fakeReport({ noveltyAt: [100], finalAt: 1100 }))).toEqual({
      from: 100,
      seconds: 1000,
    });
  });

  it('ends where the run was cut when it never reached the end', () => {
    const report = fakeReport({ noveltyAt: [100], finalAt: null, totalSeconds: 5000 });
    expect(longestNoveltyGap(report).seconds).toBe(4900);
  });
});

describe('longestNoveltyGaps', () => {
  it('lists the n longest, longest first, and ties start earliest first', () => {
    const report = fakeReport({ noveltyAt: [100, 400, 700], finalAt: 1000 });
    expect(longestNoveltyGaps(report, 3)).toEqual([
      { from: 100, seconds: 300 },
      { from: 400, seconds: 300 },
      { from: 700, seconds: 300 },
    ]);
  });

  it('puts the longest first and returns fewer when there are fewer gaps', () => {
    const report = fakeReport({ noveltyAt: [0, 50, 400], finalAt: 1000 });
    const gaps = longestNoveltyGaps(report, 3);
    expect(gaps[0]).toEqual({ from: 400, seconds: 600 });
    expect(gaps).toHaveLength(3);
    expect(longestNoveltyGaps(report, 1)).toEqual([{ from: 400, seconds: 600 }]);
    expect(longestNoveltyGaps(fakeReport({ noveltyAt: [], finalAt: 500 }), 3)).toEqual([
      { from: 0, seconds: 500 },
    ]);
  });
});

describe('erasFirstReachedAt', () => {
  it('takes the first universe that reached each era', () => {
    const universe = fakeReport().universes[0];
    const report = fakeReport({
      universes: [
        { ...universe, eraReachedAt: { quantum: 0, stellar: 50 } },
        { ...universe, eraReachedAt: { quantum: 100, stellar: 130, galactic: 170 } },
      ],
    });
    expect(erasFirstReachedAt(report)).toEqual({ quantum: 0, stellar: 50, galactic: 170 });
  });
});

describe('checkTargets', () => {
  it('passes a report inside every target', () => {
    expect(checkTargets([{ name: 'base', report: fakeReport() }])).toEqual([]);
  });

  it('lists every target the base profile misses', () => {
    const universe = fakeReport().universes[0];
    const failures = checkTargets([
      {
        name: 'base',
        report: fakeReport({ crunches: 1, universes: [{ ...universe, endedAt: 3 * 3600 }] }),
      },
    ]);
    expect(failures).toHaveLength(2);
    expect(failures).toContain('base: first real crunch at 3.00 h (target 1–1.5)');
  });

  it('flags profiles that never reach the end or drift too far from the base', () => {
    const failures = checkTargets([
      { name: 'base', report: fakeReport() },
      { name: 'gravity+3', report: fakeReport({ finalAt: null }) },
      { name: 'gravity-3', report: fakeReport({ finalAt: 20 * 3600 }) },
    ]);
    expect(failures).toHaveLength(2);
  });

  it('flags the Earth out of time and a long stretch without anything new', () => {
    const late = fakeReport({
      milestoneAt: { firstWorld: 7 * 3600 },
      noveltyAt: [0, 2 * 3600],
      finalAt: 2.2 * 3600,
    });
    const failures = checkTargets([{ name: 'base', report: late }]);
    expect(failures).toContain('base: the Earth at 7.00 h (target 3.5–6)');
    expect(failures).toContain(
      'base: 120 min without anything new from 0.00 h (target at most 30)',
    );
  });

  it('flags the end out of time', () => {
    const failures = checkTargets([{ name: 'base', report: fakeReport({ finalAt: 9 * 3600 }) }]);
    expect(failures).toContain('base: end at 9.00 h (target 5–8)');
  });

  it('explains a stalled base profile instead of a missing end time', () => {
    const failures = checkTargets([{ name: 'base', report: stalledReport(1.4, 3) }]);
    const end = failures.find((f) => f.includes('end'));
    expect(end).toBe('base: stalls at 1.40 h after 3 crunches, end never reached');
  });

  it('explains a stalled profile other than the base', () => {
    const failures = checkTargets([
      { name: 'base', report: fakeReport() },
      { name: 'darkEnergy+3', report: stalledReport(2.5, 4) },
    ]);
    expect(failures).toEqual([
      'darkEnergy+3: stalls at 2.50 h after 4 crunches, end never reached',
    ]);
  });

  it('says when a profile ran out of time without stalling', () => {
    const failures = checkTargets([
      { name: 'base', report: fakeReport() },
      { name: 'gravity+3', report: fakeReport({ finalAt: null, totalSeconds: 30 * 3600 }) },
    ]);
    expect(failures).toEqual(['gravity+3: end not reached in 30.00 h']);
  });

  it('accepts values exactly on the target edges', () => {
    const base = fakeReport({
      universes: [{ ...fakeReport().universes[0], endedAt: 1.0 * 3600 }],
    });
    expect(
      checkTargets([
        { name: 'base', report: base },
        { name: 'gravity-3', report: fakeReport({ finalAt: 0.6 * FINAL_AT }) },
        { name: 'gravity+3', report: fakeReport({ finalAt: 1.6 * FINAL_AT }) },
      ]),
    ).toEqual([]);
  });

  it('says the profile ratios were not checked when the base never reaches the end', () => {
    const failures = checkTargets([
      { name: 'base', report: stalledReport(1.4, 5) },
      { name: 'gravity+3', report: fakeReport() },
    ]);
    expect(failures).toEqual([
      'base: stalls at 1.40 h after 5 crunches, end never reached',
      'profile ratios not checked: the base profile never reached the end',
    ]);
  });
});

/** Un universo que abre las eras dadas (minutos desde su inicio) y arranca en `startedAt` segundos. */
const universeOf = (startedAt: number, opens: Partial<Record<EraId, number>>) => ({
  startedAt,
  eraReachedAt: Object.fromEntries(
    Object.entries(opens).map(([era, min]) => [era, startedAt + (min as number) * MIN]),
  ),
  crunchAvailableAt: null,
  endedAt: null,
  gain: null,
});

describe('eraWindows and eraMinutes', () => {
  it('go from the first opening of an era to the first of the next, across universes', () => {
    const report = fakeReport({
      universes: [
        {
          ...universeOf(0, { quantum: 0, nucleosynthesis: 5, stellar: 14, galactic: 30 }),
          endedAt: 3000,
        },
        universeOf(3000, { quantum: 0, nucleosynthesis: 3, stellar: 8, galactic: 20, solar: 60 }),
      ],
      finalAt: null,
    });
    // La galáctica se abrió en el primer universo (1800 s) y la solar en el segundo (3000 + 3600 s).
    expect(eraWindows(report).galactic).toEqual({ from: 1800, to: 6600 });
    expect(eraMinutes(report)).toEqual({
      quantum: 5,
      nucleosynthesis: 9,
      stellar: 16,
      galactic: 80,
    });
  });

  it('measures the last era up to the end and leaves out eras without both ends', () => {
    const last = ERA_IDS[ERA_IDS.length - 1];
    const report = fakeReport({
      universes: [universeOf(0, { planet: 10, livingEarth: 100 })],
      finalAt: 160 * MIN,
    });
    expect(eraMinutes(report)).toEqual({ planet: 90, [last]: 60 });
    expect(eraMinutes(fakeReport({ finalAt: null })).livingEarth).toBeUndefined();
  });
});

describe('tapShareProfile', () => {
  const sample = (t: number, era: EraId, share: number) => ({ t, universe: 0, era, share });

  it('averages only the samples of the first visit, at mid and at the end', () => {
    const report = fakeReport({
      universes: [universeOf(0, { quantum: 0, nucleosynthesis: 10 })],
      tapShare: [
        sample(0, 'quantum', 0.9),
        sample(290, 'quantum', 0.4),
        sample(310, 'quantum', 0.2),
        sample(320, 'nucleosynthesis', 0.99),
        sample(580, 'quantum', 0.1),
        sample(595, 'quantum', 0.05),
        sample(600, 'quantum', 0.05),
      ],
    });
    // La visita va de 0 a 600 s: mid = 290, 310; end = 580, 595, 600.
    const quantum = tapShareProfile(report).quantum!;
    expect(quantum.mid).toBeCloseTo(0.3);
    expect(quantum.end).toBeCloseTo(0.0667, 3);
  });

  it('ignores the samples of an era revisited in a later universe', () => {
    const later = (t: number, share: number) => ({
      t,
      universe: 1,
      era: 'quantum' as EraId,
      share,
    });
    const report = fakeReport({
      universes: [
        { ...universeOf(0, { quantum: 0, nucleosynthesis: 10 }), endedAt: 1000 },
        universeOf(1000, { quantum: 0, nucleosynthesis: 5 }),
      ],
      tapShare: [
        sample(0, 'quantum', 0.5),
        sample(300, 'quantum', 0.3),
        sample(600, 'quantum', 0.1),
        later(1000, 0.99),
        later(1150, 0.99),
        later(1300, 0.99),
      ],
    });
    const quantum = tapShareProfile(report).quantum!;
    expect(quantum.mid).toBeCloseTo(0.3);
    expect(quantum.end).toBeCloseTo(0.1);
    expect(firstVisitTapSamples(report, 'quantum')).toHaveLength(3);
  });

  it('gives null where there are no samples', () => {
    const report = fakeReport({ universes: [universeOf(0, { quantum: 0, nucleosynthesis: 10 })] });
    expect(tapShareProfile(report).quantum).toEqual({ mid: null, end: null });
  });
});

describe('autobuyFraction', () => {
  const autobuy = (era: EraId) => ladderOf(era)[ladderOf(era).length - 1];

  it('is the share of the era window that passed before the autobuy was bought', () => {
    const report = fakeReport({
      universes: [universeOf(0, { quantum: 0, nucleosynthesis: 10 })],
      upgradeFirstAt: { [autobuy('quantum')]: 300 },
    });
    expect(autobuyFraction(report, 'quantum')).toBeCloseTo(0.5);
  });

  it('is null when the autobuy was never bought', () => {
    const report = fakeReport({
      universes: [universeOf(0, { quantum: 0, nucleosynthesis: 10 })],
      upgradeFirstAt: {},
    });
    expect(autobuyFraction(report, 'quantum')).toBeNull();
  });
});

describe('prestigeAccelerates', () => {
  it('is empty when each universe gets as far, as fast, as the one before', () => {
    const report = fakeReport({
      universes: [
        universeOf(0, { quantum: 0, nucleosynthesis: 5, stellar: 14 }),
        universeOf(3000, { quantum: 0, nucleosynthesis: 4, stellar: 10 }),
      ],
    });
    expect(prestigeAccelerates(report)).toEqual([]);
  });

  it('flags a universe that takes longer to reach the previous farthest era', () => {
    const report = fakeReport({
      universes: [
        universeOf(0, { quantum: 0, nucleosynthesis: 5, stellar: 14 }),
        universeOf(3000, { quantum: 0, nucleosynthesis: 6, stellar: 20 }),
      ],
    });
    const lines = prestigeAccelerates(report);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('universe 2');
    expect(lines[0]).toContain('stellar');
  });
});

describe('prestigeAccelerates: universes that do not get there', () => {
  it('flags an ended universe that never reached the previous farthest era', () => {
    const report = fakeReport({
      universes: [
        universeOf(0, { quantum: 0, nucleosynthesis: 5, stellar: 14 }),
        { ...universeOf(3000, { quantum: 0, nucleosynthesis: 4 }), endedAt: 4000 },
      ],
    });
    expect(prestigeAccelerates(report)).toEqual(['universo 2 nunca llegó a stellar']);
  });

  it('skips the last universe while it is still running', () => {
    const report = fakeReport({
      universes: [
        universeOf(0, { quantum: 0, nucleosynthesis: 5, stellar: 14 }),
        universeOf(3000, { quantum: 0, nucleosynthesis: 4 }),
      ],
    });
    expect(prestigeAccelerates(report)).toEqual([]);
  });
});

describe('checkTargets: tap weight not measured', () => {
  it('says so instead of passing when the run had no tap share samples', () => {
    const failures = checkTargets([{ name: 'base', report: fakeReport({ tapShare: undefined }) }]);
    expect(failures).toContain('peso del toque no medido: correr con trackTapShare');
  });

  it('does not say it when the samples exist', () => {
    const failures = checkTargets([{ name: 'base', report: fakeReport({ tapShare: [] }) }]);
    expect(failures.join('\n')).not.toContain('no medido');
  });
});

describe('checkTargets: pacing per era', () => {
  it('flags an era outside the tolerance and names it', () => {
    const base = fakeReport({
      universes: [
        {
          ...fakeReport().universes[0],
          eraReachedAt: { ...ERA_OPENS, nucleosynthesis: 9 * MIN, stellar: 17 * MIN },
        },
      ],
    });
    const failures = checkTargets([{ name: 'base', report: base }]);
    expect(failures.some((f) => f.includes('quantum') && f.includes('min'))).toBe(true);
  });

  it('passes an era within the tolerance', () => {
    const base = fakeReport({
      universes: [
        {
          ...fakeReport().universes[0],
          eraReachedAt: { ...ERA_OPENS, nucleosynthesis: 4.5 * MIN * 1.1 },
        },
      ],
    });
    expect(checkTargets([{ name: 'base', report: base }]).join('\n')).not.toContain('quantum');
  });

  it('flags the tap weighing too much and the autobuy arriving too late', () => {
    const base = fakeReport({
      tapShare: [
        { t: 135, universe: 0, era: 'quantum', share: 0.6 },
        { t: 265, universe: 0, era: 'quantum', share: 0.4 },
      ],
      upgradeFirstAt: { ...autobuyAt30(), [ladderOf('quantum').slice(-1)[0]]: 0.9 * 4.5 * MIN },
    });
    const failures = checkTargets([{ name: 'base', report: base }]);
    expect(failures.some((f) => f.includes('quantum') && f.includes('tap'))).toBe(true);
    expect(failures.some((f) => f.includes('quantum') && f.includes('autobuy'))).toBe(true);
  });
});

describe('checkAttentive', () => {
  it('passes when the attentive player ends at 0.75 of the base time or more', () => {
    const base = fakeReport();
    expect(checkAttentive(base, fakeReport({ finalAt: 0.8 * FINAL_AT }))).toEqual([]);
  });

  it('flags an attentive player slower than the base', () => {
    const failures = checkAttentive(fakeReport(), fakeReport({ finalAt: 1.1 * FINAL_AT }));
    expect(failures).toHaveLength(1);
    expect(failures[0]).toContain('1.10');
  });

  it('flags an attentive player that ends too fast, or never', () => {
    const base = fakeReport();
    expect(checkAttentive(base, fakeReport({ finalAt: 0.5 * FINAL_AT }))).toHaveLength(1);
    expect(checkAttentive(base, fakeReport({ finalAt: null }))).toHaveLength(1);
  });
});

describe('checkSessionTargets', () => {
  const at = (name: string, hours: number | null) => ({
    name,
    report: fakeReport({ finalActiveSeconds: hours === null ? null : hours * 3600 }),
  });

  it('passes when every profile is within the ratio of the base active time', () => {
    expect(checkSessionTargets([at('base', 8), at('darkEnergy+3', 6)])).toEqual([]);
  });

  it('flags a profile outside the ratio', () => {
    const failures = checkSessionTargets([at('base', 8), at('darkEnergy-3', 16)]);
    expect(failures).toHaveLength(1);
    expect(failures[0]).toContain('sessions darkEnergy-3');
  });

  it('flags a profile that never reaches the end', () => {
    expect(checkSessionTargets([at('base', 8), at('gravity+3', null)])[0]).toContain(
      'sessions gravity+3',
    );
  });

  it('needs the base profile', () => {
    expect(checkSessionTargets([at('gravity+3', 8)])).toEqual(['sessions: missing base profile']);
  });
});

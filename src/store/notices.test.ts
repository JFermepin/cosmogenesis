import { D, type OfflineSummary } from '@/engine';
import {
  OFFLINE_NOTICE_MIN_SECONDS,
  enqueueNotices,
  isModalNotice,
  mergeOfflineSummaries,
  noticesFromPendingEvents,
  offlineNotices,
  pendingEventsOf,
  withoutHandled,
  modalShowing,
  type Notice,
} from './notices';

const summary = (patch: Partial<OfflineSummary> = {}): OfflineSummary => ({
  seconds: 3600,
  absentSeconds: 3600,
  efficiency: D(0.5),
  gains: { energy: D(10) },
  generatorsBought: {},
  eras: ['nucleosynthesis'],
  milestones: ['firstThreeMinutes', 'lastScattering'],
  ...patch,
});

describe('offlineNotices', () => {
  it('nothing when no time was credited', () => {
    expect(offlineNotices(summary({ seconds: 0, eras: [], milestones: [] }))).toEqual([]);
  });

  it('short absences become plain notices', () => {
    const notices = offlineNotices(summary({ seconds: OFFLINE_NOTICE_MIN_SECONDS - 1 }));
    expect(notices).toEqual([
      { kind: 'era', id: 'nucleosynthesis' },
      { kind: 'milestone', id: 'firstThreeMinutes' },
      { kind: 'milestone', id: 'lastScattering' },
    ]);
  });

  it('long absences show the summary and then only the event milestones', () => {
    const s = summary();
    expect(offlineNotices(s)).toEqual([
      { kind: 'offline', summary: s },
      { kind: 'milestone', id: 'lastScattering' },
    ]);
  });
});

describe('isModalNotice', () => {
  it.each<[Notice, boolean]>([
    [{ kind: 'offline', summary: summary() }, true],
    [{ kind: 'saveCorrupted' }, true],
    [{ kind: 'saveBlocked' }, true],
    [{ kind: 'milestone', id: 'lastScattering' }, true],
    [{ kind: 'milestone', id: 'firstQuark' }, false],
    [{ kind: 'era', id: 'stellar' }, false],
    [{ kind: 'crunch', gain: D(3), crunch: 1 }, false],
  ])('%p → %p', (notice, expected) => {
    expect(isModalNotice(notice)).toBe(expected);
  });
});

describe('pending events', () => {
  it('keeps only milestone notices with an event, in order', () => {
    const notices: Notice[] = [
      { kind: 'milestone', id: 'firstQuark' },
      { kind: 'milestone', id: 'firstWorld' },
      { kind: 'offline', summary: summary() },
      { kind: 'milestone', id: 'lastScattering' },
    ];
    expect(pendingEventsOf(notices)).toEqual(['firstWorld', 'lastScattering']);
  });

  it('restores them as milestone notices', () => {
    expect(noticesFromPendingEvents(['lastScattering'])).toEqual([
      { kind: 'milestone', id: 'lastScattering' },
    ]);
  });
});

describe('mergeOfflineSummaries', () => {
  const first = summary({
    seconds: 100,
    absentSeconds: 150,
    efficiency: D(0.5),
    gains: { energy: D(10), quark: D(2) },
    generatorsBought: { fluctuation: D(4) },
    eras: ['nucleosynthesis'],
    milestones: ['firstThreeMinutes'],
  });
  const second = summary({
    seconds: 200,
    absentSeconds: 200,
    efficiency: D(0.75),
    gains: { energy: D(5), hadron: D(1) },
    generatorsBought: { fluctuation: D(1), confinement: D(2) },
    eras: ['nucleosynthesis', 'stellar'],
    milestones: ['firstThreeMinutes', 'lastScattering'],
  });
  const merged = mergeOfflineSummaries(first, second);

  it('adds the credited and the absent time', () => {
    expect(merged).toMatchObject({ seconds: 300, absentSeconds: 350 });
  });

  it('adds the gains of both, resource by resource', () => {
    expect(Object.keys(merged.gains).sort()).toEqual(['energy', 'hadron', 'quark']);
    expect(merged.gains.energy!.eq(15)).toBe(true);
    expect(merged.gains.quark!.eq(2)).toBe(true);
    expect(merged.gains.hadron!.eq(1)).toBe(true);
  });

  it('adds the generators bought by autobuy', () => {
    expect(merged.generatorsBought.fluctuation!.eq(5)).toBe(true);
    expect(merged.generatorsBought.confinement!.eq(2)).toBe(true);
  });

  it('keeps the efficiency of the latest absence', () => {
    expect(merged.efficiency.eq(0.75)).toBe(true);
  });

  it('lists each era and milestone once, in order', () => {
    expect(merged.eras).toEqual(['nucleosynthesis', 'stellar']);
    expect(merged.milestones).toEqual(['firstThreeMinutes', 'lastScattering']);
  });

  it('does not mutate its inputs', () => {
    expect(first.gains.energy!.eq(10)).toBe(true);
    expect(first.eras).toEqual(['nucleosynthesis']);
  });
});

describe('enqueueNotices', () => {
  it('merges a new summary into the queued one, in place', () => {
    const queue: Notice[] = [
      { kind: 'saveCorrupted' },
      { kind: 'offline', summary: summary({ seconds: 100 }) },
    ];
    const result = enqueueNotices(queue, [{ kind: 'offline', summary: summary({ seconds: 70 }) }]);
    expect(result).toHaveLength(2);
    expect(result[1]).toMatchObject({ kind: 'offline', summary: { seconds: 170 } });
  });
});

describe('withoutHandled', () => {
  it('removes the handled eras and milestones', () => {
    expect(
      withoutHandled(
        { eras: ['nucleosynthesis'], milestones: ['firstHadron', 'lastScattering'] },
        { eras: ['nucleosynthesis'], milestones: ['lastScattering'] },
      ),
    ).toEqual({ eras: [], milestones: ['firstHadron'] });
  });
});

describe('modalShowing', () => {
  it('is true only when the first notice is a modal', () => {
    expect(modalShowing([])).toBe(false);
    expect(modalShowing([{ kind: 'era', id: 'nucleosynthesis' }])).toBe(false);
    expect(modalShowing([{ kind: 'saveCorrupted' }])).toBe(true);
    expect(modalShowing([{ kind: 'era', id: 'nucleosynthesis' }, { kind: 'saveCorrupted' }])).toBe(
      false,
    );
  });
});

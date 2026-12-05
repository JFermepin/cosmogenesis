import { D, type OfflineSummary } from '@/engine';
import {
  OFFLINE_NOTICE_MIN_SECONDS,
  isModalNotice,
  noticesFromPendingEvents,
  offlineNotices,
  pendingEventsOf,
  type Notice,
} from './notices';

const summary = (patch: Partial<OfflineSummary> = {}): OfflineSummary => ({
  seconds: 3600,
  absentSeconds: 3600,
  efficiency: D(0.5),
  gains: { energy: D(10) },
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

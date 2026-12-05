import { OFFLINE_CAP_SECONDS } from '@/engine';
import { makeState } from '@/engine/testing';
import { SLOT_KEYS, createMemoryStorage, saveGame } from '@/persistence';
import { bootstrap } from './bootstrap';

const producing = () => makeState({ generators: { fluctuation: 10 } });

function storageWith(state = producing(), savedAt = 0, pendingEvents: any[] = []) {
  const storage = createMemoryStorage();
  saveGame(storage, { state, pendingEvents }, savedAt);
  return storage;
}

describe('bootstrap', () => {
  it('starts a new game with no notices on first launch', () => {
    const r = bootstrap(createMemoryStorage(), 123);
    expect(r.notices).toEqual([]);
    expect(r.game.resources.energy.eq(0)).toBe(true);
    expect(r.corruptSlots).toEqual([]);
  });

  it('credits the time since the save and shows the summary', () => {
    const r = bootstrap(storageWith(producing(), 0), 3600_000);
    expect(r.game.resources.energy.gt(0)).toBe(true);
    expect(r.notices[0]).toMatchObject({ kind: 'offline', summary: { seconds: 3600 } });
  });

  it('caps the credited time', () => {
    const r = bootstrap(storageWith(producing(), 0), 20 * 3600_000);
    expect(r.notices[0]).toMatchObject({ summary: { seconds: OFFLINE_CAP_SECONDS } });
  });

  it('credits nothing when the clock went backwards', () => {
    const state = producing();
    const r = bootstrap(storageWith(state, 10_000), 5_000);
    expect(r.game.resources.energy.eq(state.resources.energy)).toBe(true);
    expect(r.notices).toEqual([]);
  });

  it('short absences do not show the summary', () => {
    const r = bootstrap(storageWith(producing(), 0), 30_000);
    expect(r.notices.some((n) => n.kind === 'offline')).toBe(false);
  });

  it('orders notices: corrupted, summary, restored events, offline events', () => {
    const storage = createMemoryStorage({ [SLOT_KEYS.a]: 'garbage', [SLOT_KEYS.b]: 'garbage' });
    const r = bootstrap(storage, 1);
    expect(r.notices).toEqual([{ kind: 'saveCorrupted' }]);
    expect(r.corruptSlots).toEqual(['a', 'b']);

    const reached = makeState({ generators: { confinement: 1e9 } });
    const withEvent = {
      ...reached,
      milestones: [...reached.milestones, 'lastScattering' as const],
    };
    const r2 = bootstrap(storageWith(withEvent, 0, ['lastScattering']), 3600_000);
    expect(r2.notices[0].kind).toBe('offline');
    expect(r2.notices[1]).toEqual({ kind: 'milestone', id: 'lastScattering' });
  });
});

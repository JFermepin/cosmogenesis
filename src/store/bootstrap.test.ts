import { OFFLINE_CAP_SECONDS, simulateOffline } from '@/engine';
import { makeState } from '@/engine/testing';
import { SLOT_KEYS, createMemoryStorage, saveGame } from '@/persistence';
import { bootstrap } from './bootstrap';

jest.mock('@/engine', () => {
  const actual = jest.requireActual('@/engine');
  return { ...actual, simulateOffline: jest.fn(actual.simulateOffline) };
});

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

    // Un hito con evento restaurado (firstWorld) y otro que el offline cruza (lastScattering).
    const reached = makeState({ projects: ['rockyPlanet'], generators: { recombination: 1e6 } });
    expect(reached.milestones).not.toContain('lastScattering');
    const r2 = bootstrap(storageWith(reached, 0, ['firstWorld']), 3600_000);
    expect(r2.notices.map((n) => n.kind)).toEqual(['offline', 'milestone', 'milestone']);
    expect(r2.notices[1]).toEqual({ kind: 'milestone', id: 'firstWorld' });
    expect(r2.notices[2]).toEqual({ kind: 'milestone', id: 'lastScattering' });
  });

  it('propagates futureSave and loadGame errors to the result', () => {
    const src = createMemoryStorage();
    saveGame(src, { state: producing(), pendingEvents: [] }, 0);
    const raw = JSON.parse(src.getString(SLOT_KEYS.a)!);
    const future = JSON.stringify({ ...raw, saveVersion: 999 });
    const r = bootstrap(createMemoryStorage({ [SLOT_KEYS.a]: future }), 1);
    expect(r.futureSave).toBe(true);
    expect(r.errors).toEqual([]);

    const boom = new Error('boom');
    const failing = {
      getString: (key: string) => {
        if (key === SLOT_KEYS.a) throw boom;
        return undefined;
      },
      set: () => {},
    };
    const r2 = bootstrap(failing, 1);
    expect(r2.errors).toEqual([boom]);
    expect(r2.futureSave).toBe(false);
  });

  it('flags a discarded offline tick and keeps the game unchanged', () => {
    const state = producing();
    const storage = storageWith(state, 0);
    // decodeSave rechaza un estado con NaN, así que se simula el descarte del engine.
    jest.mocked(simulateOffline).mockImplementationOnce((s) => ({
      state: s,
      discarded: true,
      summary: {
        seconds: 0,
        absentSeconds: 100,
        efficiency: s.resources.energy,
        gains: {},
        generatorsBought: {},
        eras: [],
        milestones: [],
      },
    }));
    const r = bootstrap(storage, 100_000);
    expect(r.offlineDiscarded).toBe(true);
    expect(r.game.resources.energy.eq(state.resources.energy)).toBe(true);
    expect(r.notices).toEqual([]);
  });
});

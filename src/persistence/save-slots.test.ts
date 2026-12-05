import { D, createInitialState } from '@/engine';
import { makeState } from '@/engine/testing';
import { createMemoryStorage } from './storage';
import { CORRUPT_KEY, SLOT_KEYS, loadGame, saveGame } from './save-slots';

const withEnergy = (energy: number) => makeState({ resources: { energy } });
const save = (storage: ReturnType<typeof createMemoryStorage>, energy: number, now = 1000) =>
  saveGame(storage, { state: withEnergy(energy), pendingEvents: [] }, now);

describe('saveGame / loadGame', () => {
  it('starts a new game when nothing was saved', () => {
    const r = loadGame(createMemoryStorage());
    expect(r.source).toBe('new');
    expect(r.corrupted).toBe(false);
    expect(r.corruptSlots).toEqual([]);
    expect(r.state.resources.energy.eq(0)).toBe(true);
  });

  it('alternates slots and loads the newest', () => {
    const storage = createMemoryStorage();
    expect(save(storage, 1)).toBe('a');
    expect(save(storage, 2)).toBe('b');
    expect(save(storage, 3)).toBe('a');
    const r = loadGame(storage);
    expect(r.source).toBe('a');
    expect(r.state.resources.energy.eq(3)).toBe(true);
    expect(r.sequence).toBe(3);
  });

  it('orders by sequence, not by the clock', () => {
    const storage = createMemoryStorage();
    save(storage, 1, 5000);
    save(storage, 2, 1000); // el reloj se atrasó
    expect(loadGame(storage).state.resources.energy.eq(2)).toBe(true);
  });

  it('keeps the savedAt and the pending events', () => {
    const storage = createMemoryStorage();
    const state = { ...withEnergy(1), milestones: ['lastScattering' as const] };
    saveGame(storage, { state, pendingEvents: ['lastScattering'] }, 4242);
    const r = loadGame(storage);
    expect(r.savedAt).toBe(4242);
    expect(r.pendingEvents).toEqual(['lastScattering']);
  });

  it('falls back to the other slot when the newest is corrupt', () => {
    const storage = createMemoryStorage();
    save(storage, 1);
    save(storage, 2);
    storage.set(SLOT_KEYS.b, '{"broken');
    const r = loadGame(storage);
    expect(r.source).toBe('a');
    expect(r.state.resources.energy.eq(1)).toBe(true);
    expect(r.corrupted).toBe(false);
    expect(r.corruptSlots).toEqual(['b']);
  });

  it('writes over a corrupt slot first', () => {
    const storage = createMemoryStorage();
    save(storage, 1);
    save(storage, 2);
    storage.set(SLOT_KEYS.a, 'garbage');
    expect(save(storage, 3)).toBe('a');
    expect(loadGame(storage).state.resources.energy.eq(3)).toBe(true);
  });

  it('treats a slot with corrupt numbers as corrupt', () => {
    const storage = createMemoryStorage();
    save(storage, 1);
    const raw = JSON.parse(storage.getString(SLOT_KEYS.a)!);
    raw.state.resources.energy = 'NaN';
    storage.set(SLOT_KEYS.a, JSON.stringify(raw));
    expect(loadGame(storage).corruptSlots).toEqual(['a']);
  });

  it('starts over when both slots are corrupt and keeps a copy of the first one', () => {
    const storage = createMemoryStorage({ [SLOT_KEYS.a]: 'bad-a', [SLOT_KEYS.b]: 'bad-b' });
    const r = loadGame(storage);
    expect(r.source).toBe('new');
    expect(r.corrupted).toBe(true);
    expect(r.corruptSlots).toEqual(['a', 'b']);
    expect(storage.getString(CORRUPT_KEY)).toBe('bad-a');
  });

  it('never overwrites an earlier corrupt copy', () => {
    const storage = createMemoryStorage({
      [SLOT_KEYS.a]: 'bad-a',
      [CORRUPT_KEY]: 'first-loss',
    });
    loadGame(storage);
    expect(storage.getString(CORRUPT_KEY)).toBe('first-loss');
  });

  it('rejects a save from a future version', () => {
    const storage = createMemoryStorage();
    save(storage, 1);
    const raw = JSON.parse(storage.getString(SLOT_KEYS.a)!);
    raw.saveVersion = 999;
    storage.set(SLOT_KEYS.a, JSON.stringify(raw));
    expect(loadGame(storage).corrupted).toBe(true);
  });

  it('round-trips a whole game through the storage', () => {
    const storage = createMemoryStorage();
    const state = makeState({ resources: { energy: D('1e500') }, generators: { fluctuation: 3 } });
    saveGame(storage, { state, pendingEvents: [] }, 1);
    const loaded = loadGame(storage).state;
    expect(loaded.resources.energy.eq(D('1e500'))).toBe(true);
    expect(loaded.generators.fluctuation.eq(3)).toBe(true);
    expect(loaded.unlocked).toEqual(state.unlocked);
    expect(createInitialState().resources.energy.eq(0)).toBe(true);
  });
});

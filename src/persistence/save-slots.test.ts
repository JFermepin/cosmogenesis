import { D } from '@/engine';
import { makeState } from '@/engine/testing';
import * as serialize from './serialize';
import { createMemoryStorage } from './storage';
import { CORRUPT_KEY, FUTURE_KEY, SLOT_KEYS, loadGame, saveGame } from './save-slots';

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
    storage.set(SLOT_KEYS.b, 'garbage'); // el más nuevo, ilegible
    expect(save(storage, 3)).toBe('b');
    expect(loadGame(storage).state.resources.energy.eq(3)).toBe(true);
  });

  it('overwrites a rejected slot even if its raw sequence is the highest, and stays monotonic', () => {
    const storage = createMemoryStorage();
    save(storage, 1);
    const raw = JSON.parse(storage.getString(SLOT_KEYS.a)!);
    storage.set(SLOT_KEYS.a, JSON.stringify({ ...raw, sequence: 10 }));
    storage.set(SLOT_KEYS.b, JSON.stringify({ sequence: 11, state: 'nope' }));
    expect(save(storage, 2)).toBe('b');
    const r = loadGame(storage);
    expect(r.sequence).toBe(12);
    expect(r.state.resources.energy.eq(2)).toBe(true);
  });

  it('treats a sequence beyond the safe integers as invalid', () => {
    const storage = createMemoryStorage();
    save(storage, 1);
    const raw = JSON.parse(storage.getString(SLOT_KEYS.a)!);
    storage.set(SLOT_KEYS.a, JSON.stringify({ ...raw, sequence: 2 ** 53 }));
    const r = loadGame(storage);
    expect(r.corrupted).toBe(true);
    expect(r.corruptSlots).toEqual(['a']);
  });

  it('never throws when the storage does', () => {
    const base = createMemoryStorage({ [SLOT_KEYS.a]: 'x' });
    const badGet = {
      getString: () => {
        throw new Error('boom');
      },
      set: base.set,
    };
    expect(loadGame(badGet).source).toBe('new');
    const badSet = {
      getString: base.getString,
      set: () => {
        throw new Error('boom');
      },
    };
    expect(loadGame(badSet).corrupted).toBe(true);
  });

  it('refuses to write a state with corrupt numbers and leaves the slots intact', () => {
    const storage = createMemoryStorage();
    save(storage, 1);
    const before = storage.getString(SLOT_KEYS.a);
    const bad = makeState({ resources: { energy: D(NaN) } });
    expect(saveGame(storage, { state: bad, pendingEvents: [] }, 1)).toBe('invalid');
    expect(storage.getString(SLOT_KEYS.a)).toBe(before);
    expect(storage.getString(SLOT_KEYS.b)).toBeUndefined();
  });

  it('treats a slot with corrupt numbers as corrupt', () => {
    const storage = createMemoryStorage();
    save(storage, 1);
    const raw = JSON.parse(storage.getString(SLOT_KEYS.a)!);
    raw.state.resources.energy = 'NaN';
    storage.set(SLOT_KEYS.a, JSON.stringify(raw));
    expect(loadGame(storage).corruptSlots).toEqual(['a']);
  });

  it('starts over when both slots are corrupt and keeps a copy of both', () => {
    const storage = createMemoryStorage({ [SLOT_KEYS.a]: 'bad-a', [SLOT_KEYS.b]: 'bad-b' });
    const r = loadGame(storage);
    expect(r.source).toBe('new');
    expect(r.corrupted).toBe(true);
    expect(r.futureSave).toBe(false);
    expect(r.corruptSlots).toEqual(['a', 'b']);
    expect(JSON.parse(storage.getString(CORRUPT_KEY)!)).toEqual({ a: 'bad-a', b: 'bad-b' });
  });

  it('never overwrites an earlier corrupt copy', () => {
    const storage = createMemoryStorage({
      [SLOT_KEYS.a]: 'bad-a',
      [CORRUPT_KEY]: 'first-loss',
    });
    loadGame(storage);
    expect(storage.getString(CORRUPT_KEY)).toBe('first-loss');
  });

  it('keeps a copy of a rejected slot newer than the one that loaded', () => {
    const storage = createMemoryStorage();
    save(storage, 1);
    save(storage, 2);
    const bad = JSON.stringify({ sequence: 2, saveVersion: 1, state: 'nope' });
    storage.set(SLOT_KEYS.b, bad);
    const r = loadGame(storage);
    expect(r.source).toBe('a');
    expect(r.corrupted).toBe(false);
    expect(JSON.parse(storage.getString(CORRUPT_KEY)!)).toEqual({ b: bad });
  });

  it('does not keep a copy of an unreadable slot older than the loaded one', () => {
    const storage = createMemoryStorage();
    save(storage, 1);
    storage.set(SLOT_KEYS.b, 'garbage');
    loadGame(storage);
    expect(storage.getString(CORRUPT_KEY)).toBeUndefined();
  });

  describe('future versions', () => {
    const futureRaw = (energy: number, sequence: number) => {
      const s = createMemoryStorage();
      save(s, energy);
      const raw = JSON.parse(s.getString(SLOT_KEYS.a)!);
      return JSON.stringify({ ...raw, saveVersion: 999, sequence });
    };

    it('is not corrupt: starts new, flags futureSave and keeps a copy', () => {
      const raw = futureRaw(1, 5);
      const storage = createMemoryStorage({ [SLOT_KEYS.a]: raw });
      const r = loadGame(storage);
      expect(r.source).toBe('new');
      expect(r.corrupted).toBe(false);
      expect(r.futureSave).toBe(true);
      expect(storage.getString(FUTURE_KEY)).toBe(raw);
      expect(storage.getString(CORRUPT_KEY)).toBeUndefined();
    });

    it('keeps the copy of the newest future slot and replaces only with a newer one', () => {
      const old = futureRaw(1, 5);
      const newer = futureRaw(2, 9);
      const storage = createMemoryStorage({ [SLOT_KEYS.a]: newer, [SLOT_KEYS.b]: old });
      loadGame(storage);
      expect(storage.getString(FUTURE_KEY)).toBe(newer);
      const storage2 = createMemoryStorage({ [SLOT_KEYS.a]: old, [FUTURE_KEY]: newer });
      loadGame(storage2);
      expect(storage2.getString(FUTURE_KEY)).toBe(newer);
      const storage3 = createMemoryStorage({ [SLOT_KEYS.a]: newer, [FUTURE_KEY]: old });
      loadGame(storage3);
      expect(storage3.getString(FUTURE_KEY)).toBe(newer);
    });

    it('still loads the valid slot next to a future one', () => {
      const other = createMemoryStorage();
      save(other, 7);
      save(other, 8); // slot b válido
      const storage = createMemoryStorage({
        [SLOT_KEYS.a]: futureRaw(1, 5),
        [SLOT_KEYS.b]: other.getString(SLOT_KEYS.b)!,
      });
      const r = loadGame(storage);
      expect(r.source).toBe('b');
      expect(r.futureSave).toBe(true);
    });

    it('saveGame rotates over a future slot once it is copied to FUTURE_KEY', () => {
      const raw = futureRaw(1, 50);
      const other = createMemoryStorage();
      save(other, 1);
      save(other, 2); // slot b válido con sequence 2
      const storage = createMemoryStorage({
        [SLOT_KEYS.a]: raw,
        [SLOT_KEYS.b]: other.getString(SLOT_KEYS.b)!,
      });
      expect(save(storage, 3)).toBe('a');
      expect(storage.getString(FUTURE_KEY)).toBe(raw);
      expect(save(storage, 4)).toBe('b');
      expect(save(storage, 5)).toBe('a');
      expect(storage.getString(FUTURE_KEY)).toBe(raw);
      expect(loadGame(storage).state.resources.energy.eq(5)).toBe(true);
    });

    it('saveGame never overwrites a future slot that could not be copied', () => {
      const raw = futureRaw(1, 5);
      const base = createMemoryStorage({ [SLOT_KEYS.a]: raw });
      const noCopy = {
        getString: base.getString,
        set: (k: string, v: string) => {
          if (k === FUTURE_KEY) throw new Error('boom');
          base.set(k, v);
        },
      };
      expect(save(noCopy as never, 2)).toBe('b');
      expect(save(noCopy as never, 3)).toBe('b');
      expect(base.getString(SLOT_KEYS.a)).toBe(raw);
      base.set(SLOT_KEYS.b, futureRaw(1, 6));
      expect(save(noCopy as never, 4)).toBe('future');
    });
  });

  it('reports unexpected exceptions in errors but not plain rejections', () => {
    const storage = createMemoryStorage();
    save(storage, 1);
    storage.set(SLOT_KEYS.b, '{"broken');
    expect(loadGame(storage).errors).toEqual([]);
    const spy = jest.spyOn(serialize, 'decodeSave').mockImplementation(() => {
      throw new Error('engine blew up');
    });
    try {
      const r = loadGame(storage);
      expect(r.corruptSlots).toEqual(['a', 'b']);
      expect(r.errors).toHaveLength(1);
      expect(String(r.errors[0])).toContain('engine blew up');
    } finally {
      spy.mockRestore();
    }
    const badGet = {
      getString: () => {
        throw new Error('io');
      },
      set: () => {},
    };
    expect(loadGame(badGet).errors).toHaveLength(2);
  });

  it('ignores unsafe raw sequences so the next sequence stays a safe integer', () => {
    const storage = createMemoryStorage();
    save(storage, 1);
    storage.set(SLOT_KEYS.b, JSON.stringify({ sequence: Number.MAX_SAFE_INTEGER, state: 'x' }));
    expect(save(storage, 2)).toBe('b');
    expect(Number.isSafeInteger(loadGame(storage).sequence)).toBe(true);
    const raw = JSON.parse(storage.getString(SLOT_KEYS.b)!);
    storage.set(SLOT_KEYS.a, JSON.stringify({ ...raw, sequence: Number.MAX_SAFE_INTEGER }));
    expect(loadGame(storage).corruptSlots).toEqual(['a']);
  });

  it('round-trips a whole game through the storage', () => {
    const storage = createMemoryStorage();
    const state = makeState({ resources: { energy: D('1e500') }, generators: { fluctuation: 3 } });
    saveGame(storage, { state, pendingEvents: [] }, 1);
    const loaded = loadGame(storage).state;
    expect(loaded.resources.energy.eq(D('1e500'))).toBe(true);
    expect(loaded.generators.fluctuation.eq(3)).toBe(true);
    expect(loaded.unlocked).toEqual(state.unlocked);
  });
});

describe('unreadableSlots', () => {
  it('lists only the slots whose read threw, not the empty or rejected ones', () => {
    const base = createMemoryStorage({ [SLOT_KEYS.b]: 'not json' });
    const flaky = {
      getString: (key: string) => {
        if (key === SLOT_KEYS.a) throw new Error('io');
        return base.getString(key);
      },
      set: base.set,
    };
    expect(loadGame(flaky).unreadableSlots).toEqual(['a']);
    expect(loadGame(base).unreadableSlots).toEqual([]);
    expect(loadGame(createMemoryStorage()).unreadableSlots).toEqual([]);
  });
});

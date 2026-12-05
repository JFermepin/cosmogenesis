import { makeState } from '@/engine/testing';
import { SLOT_KEYS, SETTINGS_KEY, createMemoryStorage, saveGame } from '@/persistence';
import type { KeyValueStorage } from '@/persistence';

const mockSetLanguage = jest.fn(() => Promise.resolve());
const mockReportError = jest.fn();
let mockStorage: KeyValueStorage;

jest.mock('./app-storage', () => ({ appStorage: () => mockStorage }));
jest.mock('./report', () => ({ reportError: (...args: unknown[]) => mockReportError(...args) }));
jest.mock('@/i18n', () => ({
  setLanguage: (...args: unknown[]) => mockSetLanguage(...(args as [])),
}));

/** Módulo fresco por test: `reported` (reportOnce) es estado de módulo. */
function load() {
  let mod!: typeof import('./persistence');
  let store!: typeof import('./game-store');
  jest.isolateModules(() => {
    mod = require('./persistence');
    store = require('./game-store');
  });
  return { ...mod, ...store };
}

beforeEach(() => {
  mockStorage = createMemoryStorage();
  mockSetLanguage.mockClear();
  mockReportError.mockClear();
});

const producing = () => makeState({ generators: { fluctuation: 10 } });

function failingSet(base: KeyValueStorage): KeyValueStorage {
  return {
    getString: base.getString,
    set: () => {
      throw new Error('disk full');
    },
  };
}

describe('saveNow', () => {
  it('writes the current game to a slot', () => {
    const { saveNow, resetGameStore } = load();
    resetGameStore(producing());
    saveNow(1000);
    expect(mockStorage.getString(SLOT_KEYS.a) ?? mockStorage.getString(SLOT_KEYS.b)).toBeDefined();
  });

  it('never throws and reports a storage failure only once', () => {
    mockStorage = failingSet(mockStorage);
    const { saveNow } = load();
    expect(() => saveNow(1)).not.toThrow();
    saveNow(2);
    saveNow(3);
    expect(mockReportError).toHaveBeenCalledTimes(1);
    expect(mockReportError).toHaveBeenCalledWith('Save failed', expect.anything());
  });

  it('does not report when both slots are from a future version', () => {
    const future = JSON.stringify({ saveVersion: 9999, sequence: 5 });
    mockStorage = createMemoryStorage({ [SLOT_KEYS.a]: future, [SLOT_KEYS.b]: future });
    const { saveNow } = load();
    saveNow(1);
    saveNow(2);
    expect(mockReportError).not.toHaveBeenCalled();
  });
});

describe('startGame', () => {
  it('starts a new game and saves right away', () => {
    const { startGame, useGameStore } = load();
    startGame(5000);
    expect(useGameStore.getState().game.resources.energy.eq(0)).toBe(true);
    expect(mockStorage.getString(SLOT_KEYS.a) ?? mockStorage.getString(SLOT_KEYS.b)).toBeDefined();
    expect(mockReportError).not.toHaveBeenCalled();
  });

  it('loads the saved game, credits the offline time and queues the summary', () => {
    saveGame(mockStorage, { state: producing(), pendingEvents: [] }, 0);
    const { startGame, useGameStore } = load();
    startGame(3600_000);
    const s = useGameStore.getState();
    expect(s.game.resources.energy.gt(0)).toBe(true);
    expect(s.notices[0]).toMatchObject({ kind: 'offline' });
  });

  it('applies the saved language', () => {
    mockStorage.set(SETTINGS_KEY, JSON.stringify({ language: 'en' }));
    const { startGame } = load();
    startGame(1);
    expect(mockSetLanguage).toHaveBeenCalledWith('en');
  });

  it('reports a corrupt slot and still starts', () => {
    mockStorage.set(SLOT_KEYS.a, 'not json');
    const { startGame, useGameStore } = load();
    startGame(1);
    expect(mockReportError).toHaveBeenCalledWith('Corrupt save slot', { slot: 'a' });
    expect(useGameStore.getState().notices[0]).toMatchObject({ kind: 'saveCorrupted' });
  });

  it('never throws if the storage is broken', () => {
    mockStorage = {
      getString: () => {
        throw new Error('boom');
      },
      set: () => {
        throw new Error('boom');
      },
    };
    const { startGame } = load();
    expect(() => startGame(1)).not.toThrow();
    expect(mockReportError).toHaveBeenCalledWith('Startup failed', expect.anything());
  });
});

describe('persistLanguage', () => {
  it('changes the language and stores it, keeping other settings', () => {
    const { persistLanguage } = load();
    persistLanguage('en');
    expect(mockSetLanguage).toHaveBeenCalledWith('en');
    expect(JSON.parse(mockStorage.getString(SETTINGS_KEY)!)).toEqual({ language: 'en' });
  });

  it('does not throw when saving fails and reports it only once', () => {
    mockStorage = failingSet(mockStorage);
    const { persistLanguage } = load();
    expect(() => persistLanguage('en')).not.toThrow();
    persistLanguage('es');
    expect(mockSetLanguage).toHaveBeenCalledTimes(2);
    expect(mockReportError).toHaveBeenCalledTimes(1);
  });
});

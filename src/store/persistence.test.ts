import { makeState } from '@/engine/testing';
import {
  DEFAULT_TOGGLES,
  SLOT_KEYS,
  SETTINGS_KEY,
  createMemoryStorage,
  loadSettings,
  saveGame,
} from '@/persistence';
import type { KeyValueStorage } from '@/persistence';
import { DEFAULT_SETTINGS_STATE } from './settings-store';

const mockSetLanguage = jest.fn(() => Promise.resolve());
const mockReportError = jest.fn();
let mockStorage: KeyValueStorage;
let mockBootstrapFails = false;

jest.mock('./app-storage', () => ({ appStorage: () => mockStorage }));
jest.mock('./bootstrap', () => {
  const actual = jest.requireActual('./bootstrap');
  return {
    bootstrap: (...args: unknown[]) => {
      if (mockBootstrapFails) throw new Error('bootstrap boom');
      return actual.bootstrap(...args);
    },
  };
});
jest.mock('./report', () => ({ reportError: (...args: unknown[]) => mockReportError(...args) }));
jest.mock('@/i18n', () => ({
  setLanguage: (...args: unknown[]) => mockSetLanguage(...(args as [])),
}));

/** Módulo fresco por test: `reported` (reportOnce) es estado de módulo. */
function load() {
  let mod!: typeof import('./persistence');
  let store!: typeof import('./game-store');
  let settings!: typeof import('./settings-store');
  let tutorial!: typeof import('@/tutorial/tutorial-store');
  jest.isolateModules(() => {
    mod = require('./persistence');
    store = require('./game-store');
    settings = require('./settings-store');
    tutorial = require('@/tutorial/tutorial-store');
  });
  return { ...mod, ...store, ...settings, ...tutorial };
}

beforeEach(() => {
  mockStorage = createMemoryStorage();
  mockBootstrapFails = false;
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
    const { saveNow, startGame, resetGameStore } = load();
    startGame(500);
    resetGameStore(producing());
    saveNow(1000);
    expect(mockStorage.getString(SLOT_KEYS.a) ?? mockStorage.getString(SLOT_KEYS.b)).toBeDefined();
  });

  it('never throws and reports a storage failure only once', () => {
    mockStorage = failingSet(mockStorage);
    const { saveNow, startGame } = load();
    startGame(0);
    expect(() => saveNow(1)).not.toThrow();
    saveNow(2);
    saveNow(3);
    expect(mockReportError).toHaveBeenCalledTimes(1);
    expect(mockReportError).toHaveBeenCalledWith('Save failed', expect.anything());
  });

  it('does not report when both slots are from a future version', () => {
    const future = JSON.stringify({ saveVersion: 9999, sequence: 5 });
    mockStorage = createMemoryStorage({ [SLOT_KEYS.a]: future, [SLOT_KEYS.b]: future });
    const { saveNow, startGame } = load();
    startGame(0);
    saveNow(1);
    saveNow(2);
    expect(mockReportError).not.toHaveBeenCalled();
  });
});

describe('saveNow before the game is loaded', () => {
  const real = () => saveGame(mockStorage, { state: producing(), pendingEvents: [] }, 0);

  it('does not write anything if startGame failed', () => {
    real();
    const before = [mockStorage.getString(SLOT_KEYS.a), mockStorage.getString(SLOT_KEYS.b)];
    mockBootstrapFails = true;
    const { startGame, saveNow } = load();
    startGame(1);
    saveNow(2);
    expect([mockStorage.getString(SLOT_KEYS.a), mockStorage.getString(SLOT_KEYS.b)]).toEqual(
      before,
    );
    expect(mockReportError).toHaveBeenCalledTimes(1); // solo 'Startup failed'
  });

  it('does not write before startGame is called at all', () => {
    const { saveNow } = load();
    saveNow(1);
    expect(mockStorage.getString(SLOT_KEYS.a)).toBeUndefined();
    expect(mockStorage.getString(SLOT_KEYS.b)).toBeUndefined();
  });

  it('writes after a successful startGame', () => {
    const { startGame, saveNow, resetGameStore } = load();
    startGame(1);
    mockStorage.set(SLOT_KEYS.a, 'x');
    mockStorage.set(SLOT_KEYS.b, 'x');
    resetGameStore(producing());
    saveNow(2);
    expect(
      mockStorage.getString(SLOT_KEYS.a) === 'x' && mockStorage.getString(SLOT_KEYS.b) === 'x',
    ).toBe(false);
  });

  it('a later successful startGame enables saving', () => {
    mockBootstrapFails = true;
    const { startGame, saveNow } = load();
    startGame(1);
    saveNow(2);
    expect(mockStorage.getString(SLOT_KEYS.a)).toBeUndefined();
    mockBootstrapFails = false;
    startGame(3);
    expect(mockStorage.getString(SLOT_KEYS.a) ?? mockStorage.getString(SLOT_KEYS.b)).toBeDefined();
  });
});

describe('transient read errors at startup', () => {
  /** getString lanza la primera vez por cada slot y después funciona. */
  function flakyOnce(base: KeyValueStorage): KeyValueStorage {
    const failed = new Set<string>();
    return {
      getString: (key) => {
        if ((key === SLOT_KEYS.a || key === SLOT_KEYS.b) && !failed.has(key)) {
          failed.add(key);
          throw new Error('transient read error');
        }
        return base.getString(key);
      },
      set: base.set,
    };
  }

  /** La lectura del slot dado lanza siempre; el resto del storage funciona. */
  function unreadable(base: KeyValueStorage, slotKey: string): KeyValueStorage {
    return {
      getString: (key) => {
        if (key === slotKey) throw new Error('read error');
        return base.getString(key);
      },
      set: base.set,
    };
  }

  it('blocks saving with one unreadable slot and one rejected, and tells the player', () => {
    mockStorage.set(SLOT_KEYS.a, 'untouched a');
    mockStorage.set(SLOT_KEYS.b, 'not json');
    const base = mockStorage;
    mockStorage = unreadable(base, SLOT_KEYS.a);
    const { startGame, saveNow, resetGameStore, useGameStore } = load();
    startGame(10);
    // Un solo aviso: el de "dañado" mentiría, la partida puede seguir ahí.
    expect(useGameStore.getState().notices).toEqual([{ kind: 'saveBlocked' }]);
    resetGameStore(producing());
    saveNow(11);
    expect([base.getString(SLOT_KEYS.a), base.getString(SLOT_KEYS.b)]).toEqual([
      'untouched a',
      'not json',
    ]);
  });

  it('keeps saving, without the notice, when the other slot is readable', () => {
    saveGame(mockStorage, { state: producing(), pendingEvents: [] }, 0);
    const base = mockStorage;
    mockStorage = unreadable(base, SLOT_KEYS.b);
    const { startGame, useGameStore } = load();
    const before = base.getString(SLOT_KEYS.a);
    startGame(10);
    expect([base.getString(SLOT_KEYS.a), base.getString(SLOT_KEYS.b)]).not.toEqual([
      before,
      undefined,
    ]);
    expect(useGameStore.getState().notices.map((n) => n.kind)).not.toContain('saveBlocked');
  });

  it('does not show the notice on a normal load', () => {
    saveGame(mockStorage, { state: producing(), pendingEvents: [] }, 0);
    const { startGame, useGameStore } = load();
    startGame(10);
    expect(useGameStore.getState().notices.map((n) => n.kind)).not.toContain('saveBlocked');
  });

  it('does not overwrite the real save with an empty game', () => {
    saveGame(mockStorage, { state: producing(), pendingEvents: [] }, 0);
    saveGame(mockStorage, { state: producing(), pendingEvents: [] }, 1);
    const before = [mockStorage.getString(SLOT_KEYS.a), mockStorage.getString(SLOT_KEYS.b)];
    mockStorage = flakyOnce(mockStorage);
    const { startGame, saveNow } = load();
    startGame(10);
    saveNow(11);
    expect([mockStorage.getString(SLOT_KEYS.a), mockStorage.getString(SLOT_KEYS.b)]).toEqual(
      before,
    );
    expect(mockReportError).toHaveBeenCalledWith('Save slot read error', expect.anything());
    expect(mockReportError).toHaveBeenCalledWith('Saving disabled: save slots unreadable', {
      slots: ['a', 'b'],
    });
  });

  it('still saves after a content-rejected slot (not a read error)', () => {
    mockStorage.set(SLOT_KEYS.a, 'not json');
    mockStorage.set(SLOT_KEYS.b, 'not json');
    const { startGame } = load();
    startGame(1);
    expect(
      mockStorage.getString(SLOT_KEYS.a) !== 'not json' ||
        mockStorage.getString(SLOT_KEYS.b) !== 'not json',
    ).toBe(true);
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

  it('loads the saved toggles into the settings store', () => {
    mockStorage.set(SETTINGS_KEY, JSON.stringify({ music: true, shake: false }));
    const { startGame, useSettingsStore } = load();
    startGame(1);
    expect(useSettingsStore.getState()).toEqual({
      ...DEFAULT_SETTINGS_STATE,
      music: true,
      shake: false,
    });
  });

  it('loads the saved tutorial step into the tutorial store, not into the toggles', () => {
    mockStorage.set(SETTINGS_KEY, JSON.stringify({ tutorialStep: 4 }));
    const { startGame, useTutorialStore, useSettingsStore } = load();
    startGame(1);
    expect(useTutorialStore.getState().step).toBe(4);
    expect(useSettingsStore.getState()).toEqual(DEFAULT_SETTINGS_STATE);
  });

  it('marks the tutorial done for a save with an upgrade or a crunch, and persists it', () => {
    saveGame(
      mockStorage,
      { state: makeState({ upgrades: ['strongerFluctuations'] }), pendingEvents: [] },
      0,
    );
    const { startGame, useTutorialStore } = load();
    startGame(10);
    expect(useTutorialStore.getState().step).toBe(6);
    expect(loadSettings(mockStorage).tutorialStep).toBe(6);
  });

  it('marks it done for an old save with generators and no saved step', () => {
    saveGame(mockStorage, { state: producing(), pendingEvents: [] }, 0);
    const { startGame, useTutorialStore } = load();
    startGame(10);
    expect(useTutorialStore.getState().step).toBe(6);
  });

  it('respects the saved step when the save has no progress to skip, and in a new game', () => {
    saveGame(mockStorage, { state: makeState(), pendingEvents: [] }, 0);
    mockStorage.set(SETTINGS_KEY, JSON.stringify({ tutorialStep: 1 }));
    const first = load();
    first.startGame(10);
    expect(first.useTutorialStore.getState().step).toBe(1);
  });

  it('keeps a mid-tutorial step (2+) even with generators', () => {
    saveGame(mockStorage, { state: producing(), pendingEvents: [] }, 0);
    mockStorage.set(SETTINGS_KEY, JSON.stringify({ tutorialStep: 3 }));
    const { startGame, useTutorialStore } = load();
    startGame(10);
    expect(useTutorialStore.getState().step).toBe(3);
  });

  it('starts the tutorial at step 0 when nothing was saved', () => {
    const { startGame, useTutorialStore } = load();
    startGame(1);
    expect(useTutorialStore.getState().step).toBe(0);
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
    mockBootstrapFails = true;
    expect(() => startGame(1)).not.toThrow();
    expect(mockReportError).toHaveBeenCalledWith('Startup failed', expect.anything());
  });
});

describe('persistTutorialStep', () => {
  it('stores the step keeping the other settings', () => {
    mockStorage.set(SETTINGS_KEY, JSON.stringify({ language: 'en', music: true }));
    const { persistTutorialStep } = load();
    persistTutorialStep(2);
    expect(loadSettings(mockStorage)).toMatchObject({
      language: 'en',
      music: true,
      tutorialStep: 2,
    });
  });
});

describe('persistLanguage', () => {
  it('changes the language and stores it, keeping other settings', () => {
    const { persistLanguage } = load();
    persistLanguage('en');
    expect(mockSetLanguage).toHaveBeenCalledWith('en');
    expect(loadSettings(mockStorage).language).toBe('en');
  });

  it('does not erase the toggles', () => {
    const { persistLanguage, persistToggle } = load();
    persistToggle('music', true);
    persistToggle('shake', false);
    persistLanguage('en');
    expect(loadSettings(mockStorage)).toEqual({
      ...DEFAULT_TOGGLES,
      language: 'en',
      music: true,
      shake: false,
    });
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

describe('persistToggle', () => {
  it('updates the store and storage without erasing the language or other toggles', () => {
    mockStorage.set(SETTINGS_KEY, JSON.stringify({ language: 'en', haptics: false }));
    const { persistToggle, useSettingsStore } = load();
    persistToggle('sfx', false);
    expect(useSettingsStore.getState().sfx).toBe(false);
    expect(loadSettings(mockStorage)).toEqual({
      ...DEFAULT_TOGGLES,
      language: 'en',
      haptics: false,
      sfx: false,
    });
  });

  it('applies the change even if saving fails, and reports it', () => {
    mockStorage = failingSet(mockStorage);
    const { persistToggle, useSettingsStore } = load();
    expect(() => persistToggle('music', true)).not.toThrow();
    expect(useSettingsStore.getState().music).toBe(true);
    expect(mockReportError).toHaveBeenCalledTimes(1);
  });
});

describe('graphics quality', () => {
  it('loads the chosen quality and the last good automatic level', () => {
    mockStorage.set(SETTINGS_KEY, JSON.stringify({ quality: 'medium', autoQuality: 'low' }));
    const { startGame, useSettingsStore } = load();
    startGame(1);
    expect(useSettingsStore.getState()).toMatchObject({ quality: 'medium', autoQuality: 'low' });
  });

  it('starts on automatic and high on a device that never measured', () => {
    const { startGame, useSettingsStore } = load();
    startGame(1);
    expect(useSettingsStore.getState()).toMatchObject({ quality: 'auto', autoQuality: 'high' });
  });

  it('stores the chosen quality with the settings, keeping the rest', () => {
    mockStorage.set(SETTINGS_KEY, JSON.stringify({ music: true, tutorialStep: 2 }));
    const { persistQuality, useSettingsStore } = load();
    persistQuality('low');
    expect(useSettingsStore.getState().quality).toBe('low');
    expect(loadSettings(mockStorage)).toMatchObject({ quality: 'low', music: true, tutorialStep: 2 });
  });

  it('going back to automatic forgets the level the automatic had lowered to', () => {
    mockStorage.set(SETTINGS_KEY, JSON.stringify({ autoQuality: 'low' }));
    const { startGame, persistQuality, useSettingsStore } = load();
    startGame(1);
    persistQuality('high');
    persistQuality('auto');
    expect(useSettingsStore.getState()).toMatchObject({ quality: 'auto', autoQuality: 'high' });
    expect(loadSettings(mockStorage)).toMatchObject({ quality: 'auto', autoQuality: 'high' });
  });

  it('choosing automatic while already on automatic changes and saves nothing', () => {
    mockStorage.set(SETTINGS_KEY, JSON.stringify({ autoQuality: 'low' }));
    const { startGame, persistQuality, useSettingsStore } = load();
    startGame(1);
    const before = loadSettings(mockStorage);
    persistQuality('auto');
    expect(useSettingsStore.getState()).toMatchObject({ autoQuality: 'low', autoRestart: 0 });
    expect(loadSettings(mockStorage)).toEqual(before);
  });

  it('going from a fixed level to automatic restarts the measurement', () => {
    mockStorage.set(SETTINGS_KEY, JSON.stringify({ quality: 'high', autoQuality: 'low' }));
    const { startGame, persistQuality, useSettingsStore } = load();
    startGame(1);
    expect(useSettingsStore.getState().autoRestart).toBe(0);
    persistQuality('auto');
    expect(useSettingsStore.getState()).toMatchObject({ autoQuality: 'high', autoRestart: 1 });
  });

  it('a slow measurement on automatic lowers one level and remembers it', () => {
    const { applyAutoMeasure, useSettingsStore } = load();
    applyAutoMeasure(25);
    expect(useSettingsStore.getState().autoQuality).toBe('medium');
    expect(loadSettings(mockStorage).autoQuality).toBe('medium');
    applyAutoMeasure(25);
    applyAutoMeasure(25);
    expect(useSettingsStore.getState().autoQuality).toBe('low');
  });

  it('a smooth measurement never raises the level', () => {
    mockStorage.set(SETTINGS_KEY, JSON.stringify({ autoQuality: 'low' }));
    const { startGame, applyAutoMeasure, useSettingsStore } = load();
    startGame(1);
    applyAutoMeasure(8);
    expect(useSettingsStore.getState().autoQuality).toBe('low');
  });

  it('a measurement does nothing with a level chosen by hand', () => {
    const { persistQuality, applyAutoMeasure, useSettingsStore } = load();
    persistQuality('high');
    applyAutoMeasure(40);
    expect(useSettingsStore.getState().autoQuality).toBe('high');
    expect(loadSettings(mockStorage).autoQuality).toBeUndefined();
  });
});

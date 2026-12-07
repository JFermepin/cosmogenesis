import { createMemoryStorage } from './storage';
import { DEFAULT_TOGGLES, SETTINGS_KEY, loadSettings, saveSettings } from './settings';

const stored = (raw: string) => createMemoryStorage({ [SETTINGS_KEY]: raw });

describe('settings', () => {
  it('has sound, haptics and shake on and music off by default', () => {
    expect(DEFAULT_TOGGLES).toEqual({ sfx: true, music: false, haptics: true, shake: true });
    expect(loadSettings(createMemoryStorage())).toEqual(DEFAULT_TOGGLES);
  });

  it('round-trips every field', () => {
    const storage = createMemoryStorage();
    const settings = {
      language: 'es',
      sfx: false,
      music: true,
      haptics: false,
      shake: false,
    } as const;
    saveSettings(storage, settings);
    expect(loadSettings(storage)).toEqual(settings);
  });

  it('gives the defaults if the storage throws while reading', () => {
    const storage = {
      getString: () => {
        throw new Error('boom');
      },
      set: () => {},
    };
    expect(loadSettings(storage)).toEqual(DEFAULT_TOGGLES);
  });

  it.each(['{broken', '[]', '"es"', '{"language":"fr"}', '{"language":3}'])(
    'ignores invalid content %p',
    (raw) => {
      expect(loadSettings(stored(raw))).toEqual(DEFAULT_TOGGLES);
    },
  );

  it('fills in the fields missing from an older save', () => {
    expect(loadSettings(stored('{"language":"en"}'))).toEqual({
      language: 'en',
      ...DEFAULT_TOGGLES,
    });
  });

  it('replaces only the wrong-typed fields with their default', () => {
    const raw = '{"sfx":"false","music":1,"haptics":null,"shake":false}';
    expect(loadSettings(stored(raw))).toEqual({ ...DEFAULT_TOGGLES, shake: false });
  });
});

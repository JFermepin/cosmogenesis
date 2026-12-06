import { createMemoryStorage } from './storage';
import { SETTINGS_KEY, loadSettings, saveSettings } from './settings';

describe('settings', () => {
  it('is empty when nothing was saved', () => {
    expect(loadSettings(createMemoryStorage())).toEqual({});
  });

  it('round-trips the language', () => {
    const storage = createMemoryStorage();
    saveSettings(storage, { language: 'es' });
    expect(loadSettings(storage)).toEqual({ language: 'es' });
  });

  it('is empty if the storage throws while reading', () => {
    const storage = {
      getString: () => {
        throw new Error('boom');
      },
      set: () => {},
    };
    expect(loadSettings(storage)).toEqual({});
  });

  it.each(['{broken', '[]', '"es"', '{"language":"fr"}', '{"language":3}'])(
    'ignores invalid content %p',
    (raw) => {
      expect(loadSettings(createMemoryStorage({ [SETTINGS_KEY]: raw }))).toEqual({});
    },
  );
});

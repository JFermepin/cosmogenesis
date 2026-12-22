import { createMemoryStorage } from './storage';
import {
  DEFAULT_TOGGLES,
  MAX_TUTORIAL_STEP,
  SEEN_ANIMATIONS,
  SETTINGS_KEY,
  loadSettings,
  saveSettings,
} from './settings';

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

  it('round-trips the tutorial step and accepts the done value', () => {
    const storage = createMemoryStorage();
    saveSettings(storage, { ...DEFAULT_TOGGLES, tutorialStep: 3 });
    expect(loadSettings(storage).tutorialStep).toBe(3);
    saveSettings(storage, { ...DEFAULT_TOGGLES, tutorialStep: MAX_TUTORIAL_STEP });
    expect(loadSettings(storage).tutorialStep).toBe(MAX_TUTORIAL_STEP);
    saveSettings(storage, { ...DEFAULT_TOGGLES, tutorialStep: 0 });
    expect(loadSettings(storage).tutorialStep).toBe(0);
  });

  it.each([-1, 99, 'x', 1.5, null])('drops an invalid tutorial step %p', (value) => {
    const raw = JSON.stringify({ tutorialStep: value });
    expect(loadSettings(stored(raw))).toEqual(DEFAULT_TOGGLES);
  });
});

describe('seenAnimations', () => {
  it('cuenta la transición de acercamiento como una animación que se ve una vez', () => {
    expect(SEEN_ANIMATIONS).toContain('approach');
  });

  it('cuenta el final como una animación que se ve una vez', () => {
    expect(SEEN_ANIMATIONS).toContain('finale');
  });

  it('guarda las animaciones vistas y descarta ids desconocidos o un valor que no es lista', () => {
    const storage = createMemoryStorage();
    saveSettings(storage, { ...DEFAULT_TOGGLES, seenAnimations: ['reveal', 'cooling', 'galaxy'] });
    expect(loadSettings(storage).seenAnimations).toEqual(['reveal', 'cooling', 'galaxy']);
    storage.set(
      SETTINGS_KEY,
      JSON.stringify({ ...DEFAULT_TOGGLES, seenAnimations: ['reveal', 'nope', 3] }),
    );
    expect(loadSettings(storage).seenAnimations).toEqual(['reveal']);
    storage.set(SETTINGS_KEY, JSON.stringify({ ...DEFAULT_TOGGLES, seenAnimations: 'reveal' }));
    expect(loadSettings(storage).seenAnimations).toBeUndefined();
  });
});

describe('graphics quality settings', () => {
  it('round-trips the chosen quality and the automatic level', () => {
    const storage = createMemoryStorage();
    saveSettings(storage, { ...DEFAULT_TOGGLES, quality: 'medium', autoQuality: 'low' });
    expect(loadSettings(storage)).toMatchObject({ quality: 'medium', autoQuality: 'low' });
  });

  it.each([
    ['{"quality":"ultra"}'],
    ['{"quality":2}'],
    ['{"autoQuality":"auto"}'],
    ['{"autoQuality":null}'],
  ])('drops an invalid quality value %p and keeps the defaults', (raw) => {
    expect(loadSettings(stored(raw))).toEqual(DEFAULT_TOGGLES);
  });
});

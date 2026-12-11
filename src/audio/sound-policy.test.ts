import {
  ALL_SOUND_IDS,
  DEFAULT_SOUND_SETTINGS,
  TAP_MIN_INTERVAL_MS,
  hapticFor,
  musicFor,
  soundFor,
  tapAllowed,
  tapStep,
  type SoundSettings,
} from '@/audio/sound-policy';

const ON: SoundSettings = { sfx: true, music: true, haptics: true };
const OFF: SoundSettings = { sfx: false, music: false, haptics: false };

describe('sound policy', () => {
  it('has effects and haptics on and music off by default', () => {
    expect(DEFAULT_SOUND_SETTINGS).toEqual({ sfx: true, music: false, haptics: true });
  });

  it('raises the tap pitch step with the heat streak, clamped to 0..1', () => {
    expect(tapStep(0)).toBe(0);
    expect(tapStep(0.5)).toBe(3);
    expect(tapStep(1)).toBe(6);
    expect(tapStep(-1)).toBe(0);
    expect(tapStep(7)).toBe(6);
    expect(tapStep(Number.NaN)).toBe(0);
  });

  it('picks the era variant of each effect', () => {
    expect(soundFor({ type: 'tap', heat: 1 }, 'stellar', ON)).toBe('tap-stellar-6');
    expect(soundFor({ type: 'buy' }, 'quantum', ON)).toBe('buy-quantum');
    expect(soundFor({ type: 'land' }, 'planet', ON)).toBe('land-planet');
    expect(soundFor({ type: 'newEra' }, 'nucleosynthesis', ON)).toBe('era-nucleosynthesis');
    expect(soundFor({ type: 'threshold', threshold: 50 }, 'planet', ON)).toBe(
      'threshold-planet-50',
    );
  });

  it('uses one sound in every era for failed buy, red hot and Big Crunch', () => {
    expect(soundFor({ type: 'nope' }, 'planet', ON)).toBe('nope');
    expect(soundFor({ type: 'hot' }, 'planet', ON)).toBe('hot');
    expect(soundFor({ type: 'crunch' }, 'planet', ON)).toBe('crunch');
  });

  it('gives the fusion hits one sound and a haptic that grows with the level', () => {
    expect(soundFor({ type: 'fusionHit', level: 1 }, 'quantum', ON)).toBe('fusion-hit');
    expect(soundFor({ type: 'fusionHit', level: 2 }, 'quantum', ON)).toBe('fusion-hit');
    expect(ALL_SOUND_IDS).toContain('fusion-hit');
    expect(hapticFor({ type: 'fusionHit', level: 1 }, ON)).toBe('medium');
    expect(hapticFor({ type: 'fusionHit', level: 2 }, ON)).toBe('heavy');
    expect(hapticFor({ type: 'fusionHit', level: 1 }, { ...ON, haptics: false })).toBeNull();
  });

  it('gives each star that ignites one short sound and a light haptic', () => {
    expect(soundFor({ type: 'ignite' }, 'nucleosynthesis', ON)).toBe('ignite');
    expect(ALL_SOUND_IDS).toContain('ignite');
    expect(hapticFor({ type: 'ignite' }, ON)).toBe('light');
    expect(hapticFor({ type: 'ignite' }, { ...ON, haptics: false })).toBeNull();
  });

  it('gives the prologue and the detonation their own sounds', () => {
    expect(soundFor({ type: 'prologueTap' }, 'quantum', ON)).toBe('prologue-tap');
    expect(soundFor({ type: 'bigBang' }, 'quantum', ON)).toBe('big-bang');
    expect(ALL_SOUND_IDS).toEqual(expect.arrayContaining(['prologue-tap', 'big-bang']));
  });

  it('vibrates the tension of the detonation by level, with no sound at all', () => {
    for (const level of [1, 2, 3] as const) {
      expect(soundFor({ type: 'rumble', level }, 'quantum', ON)).toBeNull();
    }
    expect(hapticFor({ type: 'rumble', level: 1 }, ON)).toBe('light');
    expect(hapticFor({ type: 'rumble', level: 2 }, ON)).toBe('medium');
    expect(hapticFor({ type: 'rumble', level: 3 }, ON)).toBe('heavy');
    expect(hapticFor({ type: 'rumble', level: 3 }, { ...ON, haptics: false })).toBeNull();
  });

  it('gives the supernova its own sound whatever the current era is', () => {
    expect(soundFor({ type: 'milestone', supernova: false }, 'stellar', ON)).toBe(
      'milestone-stellar',
    );
    expect(soundFor({ type: 'milestone', supernova: true }, 'planet', ON)).toBe('supernova');
  });

  it('stays silent with effects off', () => {
    expect(soundFor({ type: 'buy' }, 'quantum', { ...ON, sfx: false })).toBeNull();
  });

  it('chooses the music loop of the era only with music on', () => {
    expect(musicFor('stellar', ON)).toBe('music-stellar');
    expect(musicFor('stellar', OFF)).toBeNull();
  });

  it('maps events to haptics, and none with haptics off', () => {
    expect(hapticFor({ type: 'tap', heat: 0 }, ON)).toBe('light');
    expect(hapticFor({ type: 'buy' }, ON)).toBe('medium');
    expect(hapticFor({ type: 'nope' }, ON)).toBe('reject');
    expect(hapticFor({ type: 'crunch' }, ON)).toBe('heavy');
    expect(hapticFor({ type: 'prologueTap' }, ON)).toBe('light');
    expect(hapticFor({ type: 'bigBang' }, ON)).toBe('heavy');
    expect(hapticFor({ type: 'buy' }, { ...ON, haptics: false })).toBeNull();
  });

  it('limits how often the tap reacts', () => {
    expect(tapAllowed(null, 0)).toBe(true);
    expect(tapAllowed(1000, 1000 + TAP_MIN_INTERVAL_MS - 1)).toBe(false);
    expect(tapAllowed(1000, 1000 + TAP_MIN_INTERVAL_MS)).toBe(true);
  });

  it('does not get stuck if the clock goes backwards', () => {
    expect(tapAllowed(5000, 1000)).toBe(true);
  });

  it('lists every sound once', () => {
    expect(new Set(ALL_SOUND_IDS).size).toBe(ALL_SOUND_IDS.length);
    // 28 toques + 4×(compra, impacto, era, hito, música) + 16 umbrales + 8 compartidos.
    expect(ALL_SOUND_IDS).toHaveLength(72);
  });
});

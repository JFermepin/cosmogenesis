import type { AudioPlayer, HapticsPlayer } from '@/audio/audio-player';
import { createFeedback } from '@/audio/feedback';
import { TAP_MIN_INTERVAL_MS, type SoundSettings } from '@/audio/sound-policy';

const ALL_ON: SoundSettings = { sfx: true, music: true, haptics: true };

function setup(settings: SoundSettings = ALL_ON) {
  const calls: string[] = [];
  const effects: string[] = [];
  const preloaded: string[][] = [];
  const haptics: string[] = [];
  const stopped: boolean[] = [];
  const player: AudioPlayer = {
    playEffect: (id) => void effects.push(id),
    preload: (ids) => void preloaded.push([...ids]),
    playMusic: (id) => void calls.push(`play ${id}`),
    pauseMusic: () => void calls.push('pause'),
    resumeMusic: () => void calls.push('resume'),
    stopMusic: () => void calls.push('stop'),
    stopEffects: () => void stopped.push(true),
    stopEffect: (id) => void calls.push(`stopEffect ${id}`),
  };
  const hapticsPlayer: HapticsPlayer = { play: (kind) => void haptics.push(kind) };
  const clock = { now: 1000 };
  const feedback = createFeedback({ player, haptics: hapticsPlayer, now: () => clock.now });
  feedback.setSettings(settings);
  return { feedback, calls, effects, preloaded, haptics, stopped, clock };
}

describe('feedback effects', () => {
  it('plays the sound and the haptic of each event', () => {
    const { feedback, effects, haptics } = setup();
    feedback.tap(0);
    feedback.buy();
    feedback.land();
    feedback.buyFailed();
    feedback.redHot();
    feedback.milestone('firstHadron');
    feedback.threshold(25);
    feedback.bigCrunch();
    feedback.prologueTap();
    feedback.bigBang();
    expect(effects).toEqual([
      'tap-quantum-0',
      'buy-quantum',
      'land-quantum',
      'nope',
      'hot',
      'milestone-quantum',
      'threshold-quantum-25',
      'crunch',
      'prologue-tap',
      'big-bang',
    ]);
    expect(haptics).toEqual([
      'light',
      'medium',
      'light',
      'reject',
      'heavy',
      'heavy',
      'heavy',
      'heavy',
      'light',
      'heavy',
    ]);
  });

  it('rumbles with haptics only: no effect plays', () => {
    const { feedback, effects, haptics } = setup();
    feedback.rumble(1);
    feedback.rumble(2);
    feedback.rumble(3);
    expect(effects).toEqual([]);
    expect(haptics).toEqual(['light', 'medium', 'heavy']);
  });

  it('plays the fusion hit with a haptic by level', () => {
    const { feedback, effects, haptics } = setup();
    feedback.fusionHit(1);
    feedback.fusionHit(2);
    expect(effects).toEqual(['fusion-hit', 'fusion-hit']);
    expect(haptics).toEqual(['medium', 'heavy']);
  });

  it('plays the ignite sound with a light haptic', () => {
    const { feedback, effects, haptics } = setup();
    feedback.ignite();
    expect(effects).toEqual(['ignite']);
    expect(haptics).toEqual(['light']);
  });

  it('follows the current era', () => {
    const { feedback, effects } = setup();
    feedback.setEra('stellar');
    feedback.buy();
    feedback.newEra('planet');
    feedback.tap(1);
    expect(effects).toEqual(['buy-stellar', 'era-planet', 'tap-planet-6']);
  });

  it('an era mechanic sounds like a milestone of its era', () => {
    const { feedback, effects } = setup();
    feedback.mechanic();
    expect(effects).toEqual(['milestone-quantum']);
  });

  it('plays the supernova for the stardust milestone', () => {
    const { feedback, effects } = setup();
    feedback.setEra('planet');
    feedback.milestone('stardust');
    expect(effects).toEqual(['supernova']);
  });

  it('respects the settings separately', () => {
    const muted = setup({ sfx: false, music: false, haptics: true });
    muted.feedback.buy();
    expect(muted.effects).toEqual([]);
    expect(muted.haptics).toEqual(['medium']);

    const still = setup({ sfx: true, music: false, haptics: false });
    still.feedback.buy();
    expect(still.effects).toEqual(['buy-quantum']);
    expect(still.haptics).toEqual([]);
  });

  it('limits repeated taps, and only taps', () => {
    const { feedback, effects, haptics, clock } = setup();
    feedback.tap(0);
    clock.now += TAP_MIN_INTERVAL_MS - 1;
    feedback.tap(0);
    feedback.buy();
    feedback.buy();
    clock.now += 1;
    feedback.tap(0);
    expect(effects).toEqual(['tap-quantum-0', 'buy-quantum', 'buy-quantum', 'tap-quantum-0']);
    expect(haptics).toHaveLength(4);
  });

  it('preloads the frequent effects of the era, unless effects are off', () => {
    const { feedback, preloaded } = setup();
    feedback.setEra('stellar');
    expect(preloaded.at(-1)).toContain('tap-stellar-6');
    expect(preloaded.at(-1)).toContain('buy-stellar');
    // Los golpes de las secuencias también, para que el primer impacto no llegue tarde.
    expect(preloaded.at(-1)).toEqual(
      expect.arrayContaining(['prologue-tap', 'big-bang', 'fusion-hit']),
    );
    expect(setup({ ...ALL_ON, sfx: false }).preloaded).toEqual([]);
  });

  it('cuts the effects still sounding when the app is paused', () => {
    const { feedback, stopped } = setup();
    feedback.bigCrunch();
    feedback.pause();
    expect(stopped).toHaveLength(1);
  });

  it('stopCrunch cuts only the crunch sweep', () => {
    const { feedback, calls, stopped } = setup();
    feedback.stopCrunch();
    expect(calls).toContain('stopEffect crunch');
    expect(stopped).toHaveLength(0);
  });

  it('drops effects and haptics while paused', () => {
    const { feedback, effects, haptics } = setup();
    feedback.pause();
    feedback.milestone('firstHadron');
    expect(effects).toEqual([]);
    expect(haptics).toEqual([]);
    feedback.resume();
    feedback.buy();
    expect(effects).toEqual(['buy-quantum']);
  });
});

describe('feedback music', () => {
  it('does not play until started', () => {
    const { feedback, calls } = setup();
    feedback.setEra('stellar');
    expect(calls).toEqual([]);
    feedback.startMusic();
    expect(calls).toEqual(['play music-stellar']);
  });

  it('switches loop with the era without restarting the same one', () => {
    const { feedback, calls } = setup();
    feedback.startMusic();
    feedback.startMusic();
    feedback.setEra('quantum');
    feedback.setEra('nucleosynthesis');
    expect(calls).toEqual(['play music-quantum', 'play music-nucleosynthesis']);
  });

  it('follows the music setting', () => {
    const { feedback, calls } = setup({ ...ALL_ON, music: false });
    feedback.startMusic();
    expect(calls).toEqual([]);
    feedback.setSettings(ALL_ON);
    feedback.setSettings({ ...ALL_ON, music: false });
    expect(calls).toEqual(['play music-quantum', 'stop']);
  });

  it('stops', () => {
    const { feedback, calls } = setup();
    feedback.startMusic();
    feedback.stopMusic();
    feedback.setEra('planet');
    expect(calls).toEqual(['play music-quantum', 'stop']);
  });

  it('pauses in the background and resumes the same loop', () => {
    const { feedback, calls } = setup();
    feedback.startMusic();
    feedback.pause();
    feedback.resume();
    expect(calls).toEqual(['play music-quantum', 'pause', 'resume']);
  });

  it('applies changes made while paused when it resumes', () => {
    const { feedback, calls } = setup();
    feedback.startMusic();
    feedback.pause();
    feedback.setEra('planet');
    expect(calls).toEqual(['play music-quantum', 'pause']);
    feedback.resume();
    expect(calls.at(-1)).toBe('play music-planet');
  });
});

describe('feedback failures', () => {
  it('never throws if the player or the haptics fail', () => {
    const boom = () => {
      throw new Error('native');
    };
    const onError = jest.fn();
    const feedback = createFeedback({
      player: {
        playEffect: boom,
        preload: boom,
        playMusic: boom,
        pauseMusic: boom,
        resumeMusic: boom,
        stopMusic: boom,
        stopEffects: boom,
        stopEffect: boom,
      },
      haptics: { play: boom },
      onError,
    });
    expect(() => {
      feedback.setSettings(ALL_ON);
      feedback.setEra('stellar');
      feedback.buy();
      feedback.startMusic();
      feedback.pause();
      feedback.resume();
      feedback.stopMusic();
    }).not.toThrow();
    expect(onError).toHaveBeenCalledTimes(1);
  });
});

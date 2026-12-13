import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';

import { MAX_EFFECT_PLAYERS, createExpoAudioPlayer } from '@/audio/expo-audio-player';
import { ALL_SOUND_IDS, type SfxId } from '@/audio/sound-policy';

jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(),
  setAudioModeAsync: jest.fn(),
}));

function fakeNative() {
  return {
    loop: false,
    playing: false,
    volume: 1,
    play: jest.fn(),
    pause: jest.fn(),
    seekTo: jest.fn(() => Promise.resolve()),
    release: jest.fn(),
  };
}

let created: ReturnType<typeof fakeNative>[] = [];
const create = createAudioPlayer as unknown as jest.Mock;
const setMode = setAudioModeAsync as unknown as jest.Mock;
const flush = () => new Promise((resolve) => setImmediate(resolve));
const alive = () => created.filter((p) => p.release.mock.calls.length === 0);

beforeEach(() => {
  created = [];
  create.mockReset().mockImplementation(() => {
    const native = fakeNative();
    created.push(native);
    return native;
  });
  setMode.mockReset().mockResolvedValue(undefined);
});

async function ready(onError = jest.fn()) {
  const player = createExpoAudioPlayer(onError);
  await flush();
  return player;
}

describe('expo audio player', () => {
  it('mixes with other apps and does not play in the background', async () => {
    await ready();
    expect(setMode).toHaveBeenCalledWith(
      expect.objectContaining({
        interruptionMode: 'mixWithOthers',
        shouldPlayInBackground: false,
        allowsRecording: false,
      }),
    );
  });

  it('plays nothing until the audio mode is set, to not take the audio focus', async () => {
    const player = createExpoAudioPlayer(jest.fn());
    player.playEffect('buy-quantum');
    player.playMusic('music-quantum');
    expect(created.flatMap((p) => p.play.mock.calls)).toHaveLength(0);
    await flush();
    // El efecto atrasado se descarta; la música arranca.
    expect(created.flatMap((p) => p.play.mock.calls)).toHaveLength(1);
    expect(alive().find((p) => p.loop)?.play).toHaveBeenCalled();
  });

  it('reuses one native player per effect, rewinding it', async () => {
    const player = await ready();
    for (let i = 0; i < 50; i++) player.playEffect('tap-quantum-0');
    expect(created).toHaveLength(1);
    expect(created[0].volume).toBe(0.6);
    expect(created[0].seekTo).toHaveBeenLastCalledWith(0);
    expect(created[0].play).toHaveBeenCalledTimes(50);
  });

  it('keeps a bounded number of players, releasing the least recently used', async () => {
    const player = await ready();
    const effects = ALL_SOUND_IDS.filter((id): id is SfxId => !id.startsWith('music-'));
    for (const id of effects) player.playEffect(id);
    expect(alive()).toHaveLength(MAX_EFFECT_PLAYERS);
    expect(created[0].release).toHaveBeenCalledTimes(1);
    expect(created.at(-1)?.release).not.toHaveBeenCalled();
  });

  it('never releases a player that is still sounding', async () => {
    const player = await ready();
    player.playEffect('crunch');
    created[0].playing = true;
    const effects = ALL_SOUND_IDS.filter((id): id is SfxId => id.startsWith('tap-'));
    for (const id of effects) player.playEffect(id);
    expect(created[0].release).not.toHaveBeenCalled();
    expect(created[1].release).toHaveBeenCalled();
    expect(alive()).toHaveLength(MAX_EFFECT_PLAYERS);
  });

  it('goes over the cap rather than cut a sound, and shrinks back later', async () => {
    const player = await ready();
    const effects = ALL_SOUND_IDS.filter((id): id is SfxId => id.startsWith('tap-'));
    for (const id of effects.slice(0, MAX_EFFECT_PLAYERS)) player.playEffect(id);
    for (const native of created) native.playing = true;
    player.playEffect('hot');
    expect(alive()).toHaveLength(MAX_EFFECT_PLAYERS + 1);
    for (const native of created) native.playing = false;
    player.playEffect('nope');
    expect(alive()).toHaveLength(MAX_EFFECT_PLAYERS);
  });

  it('pauses every effect, even those the system already paused', async () => {
    const player = await ready();
    player.playEffect('crunch');
    player.preload(['nope']);
    player.stopEffects();
    // En segundo plano `playing` ya es false: solo `pause()` evita que Android lo retome.
    expect(created[0].pause).toHaveBeenCalled();
    expect(created[1].pause).toHaveBeenCalled();
  });

  it('stops only the requested effect', async () => {
    const player = await ready();
    player.playEffect('crunch');
    player.playEffect('nope');
    player.stopEffect('crunch');
    expect(created[0].pause).toHaveBeenCalled();
    expect(created[1].pause).not.toHaveBeenCalled();
    expect(() => player.stopEffect('hot')).not.toThrow();
  });

  it('releases everything and stays inert', async () => {
    const player = createExpoAudioPlayer(jest.fn());
    player.playMusic('music-quantum');
    player.preload(['nope']);
    player.release();
    await flush();
    expect(alive()).toHaveLength(0);
    player.playEffect('nope');
    player.preload(['hot']);
    player.playMusic('music-planet');
    expect(created).toHaveLength(2);
    expect(created.flatMap((p) => p.play.mock.calls)).toHaveLength(0);
  });

  it('preloads without playing', async () => {
    const player = await ready();
    player.preload(['buy-quantum', 'nope']);
    player.preload(['buy-quantum']);
    expect(created).toHaveLength(2);
    expect(created.flatMap((p) => p.play.mock.calls)).toHaveLength(0);
  });

  it('loops the music at its own volume and releases the previous loop', async () => {
    const player = await ready();
    player.playMusic('music-quantum');
    player.playMusic('music-planet');
    expect(created).toHaveLength(2);
    expect(created[0].release).toHaveBeenCalled();
    expect(created[1]).toMatchObject({ loop: true, volume: 0.25 });
    expect(created[1].play).toHaveBeenCalled();
  });

  it('pauses, resumes and stops the music', async () => {
    const player = await ready();
    player.playMusic('music-quantum');
    player.pauseMusic();
    expect(created[0].pause).toHaveBeenCalled();
    player.resumeMusic();
    expect(created[0].play).toHaveBeenCalledTimes(2);
    player.stopMusic();
    expect(created[0].release).toHaveBeenCalled();
    player.resumeMusic();
    expect(created[0].play).toHaveBeenCalledTimes(2);
  });

  it('does not start music that was paused before the mode was ready', async () => {
    const player = createExpoAudioPlayer(jest.fn());
    player.playMusic('music-quantum');
    player.pauseMusic();
    await flush();
    expect(created[0].play).not.toHaveBeenCalled();
  });

  it('stays silent, without crashing, if the audio mode cannot be set', async () => {
    setMode.mockRejectedValue(new Error('no mode'));
    const onError = jest.fn();
    const player = await ready(onError);
    player.playEffect('nope');
    player.playMusic('music-quantum');
    expect(created.flatMap((p) => p.play.mock.calls)).toHaveLength(0);
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('swallows native failures and reports only the first', async () => {
    create.mockImplementation(() => {
      throw new Error('no player');
    });
    const onError = jest.fn();
    const player = await ready(onError);
    expect(() => {
      player.playEffect('nope');
      player.preload(['hot']);
      player.playMusic('music-quantum');
      player.pauseMusic();
      player.stopMusic();
    }).not.toThrow();
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('swallows a rejected seek', async () => {
    const onError = jest.fn();
    const player = await ready(onError);
    player.preload(['nope']);
    created[0].seekTo.mockImplementation(() => Promise.reject(new Error('seek')));
    player.playEffect('nope');
    await flush();
    expect(onError).toHaveBeenCalledTimes(1);
  });
});

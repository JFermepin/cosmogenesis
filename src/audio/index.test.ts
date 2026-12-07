jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => ({
    play: jest.fn(),
    pause: jest.fn(),
    seekTo: jest.fn(() => Promise.resolve()),
    release: jest.fn(),
  })),
  setAudioModeAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-haptics', () => ({}));

it('releases the previous audio when Fast Refresh evaluates the module again', () => {
  const load = () => {
    let audio!: typeof import('@/audio');
    let create!: jest.Mock;
    jest.isolateModules(() => {
      audio = require('@/audio');
      create = require('expo-audio').createAudioPlayer;
    });
    return { audio, create };
  };

  const first = load();
  first.audio.feedback.setSettings({ sfx: false, music: true, haptics: false });
  first.audio.feedback.startMusic();
  const music = first.create.mock.results[0].value;
  expect(music.release).not.toHaveBeenCalled();

  load();
  expect(music.release).toHaveBeenCalled();
});

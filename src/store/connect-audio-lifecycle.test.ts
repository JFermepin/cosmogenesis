import { connectAudioLifecycle } from './connect-audio-lifecycle';

function fakeAppState(current: string) {
  let listener: ((state: string) => void) | null = null;
  return {
    currentState: current,
    addEventListener: jest.fn((_: 'change', fn: (state: string) => void) => {
      listener = fn;
      return { remove: jest.fn(() => (listener = null)) };
    }),
    emit: (state: string) => listener?.(state),
  };
}

describe('connectAudioLifecycle', () => {
  it('starts the music and pauses in the background', () => {
    const feedback = {
      startMusic: jest.fn(),
      stopMusic: jest.fn(),
      pause: jest.fn(),
      resume: jest.fn(),
    };
    const appState = fakeAppState('active');
    const disconnect = connectAudioLifecycle(feedback, appState);
    expect(feedback.startMusic).toHaveBeenCalledTimes(1);
    expect(feedback.pause).not.toHaveBeenCalled();
    appState.emit('background');
    expect(feedback.pause).toHaveBeenCalledTimes(1);
    appState.emit('active');
    expect(feedback.resume).toHaveBeenCalledTimes(1);
    disconnect();
  });

  it('starts paused if the app is not active', () => {
    const feedback = {
      startMusic: jest.fn(),
      stopMusic: jest.fn(),
      pause: jest.fn(),
      resume: jest.fn(),
    };
    connectAudioLifecycle(feedback, fakeAppState('background'));
    expect(feedback.pause).toHaveBeenCalledTimes(1);
  });

  it('stops the music and the listener on disconnect', () => {
    const feedback = {
      startMusic: jest.fn(),
      stopMusic: jest.fn(),
      pause: jest.fn(),
      resume: jest.fn(),
    };
    const appState = fakeAppState('active');
    connectAudioLifecycle(feedback, appState)();
    expect(feedback.stopMusic).toHaveBeenCalledTimes(1);
    appState.emit('background');
    expect(feedback.pause).not.toHaveBeenCalled();
  });
});

import { createInitialState } from '@/engine';
import { connectAudioEra } from './connect-audio-era';
import { resetGameStore, useGameStore } from './game-store';

describe('connectAudioEra', () => {
  it('sends the newest era now and only when it changes', () => {
    resetGameStore(createInitialState());
    const feedback = { setEra: jest.fn() };
    const disconnect = connectAudioEra(feedback);
    expect(feedback.setEra).toHaveBeenCalledWith('quantum');
    useGameStore.getState().advance(1);
    expect(feedback.setEra).toHaveBeenCalledTimes(1);
    const state = createInitialState();
    useGameStore.setState({
      game: { ...state, unlocked: { ...state.unlocked, eras: ['quantum', 'nucleosynthesis'] } },
    });
    expect(feedback.setEra).toHaveBeenLastCalledWith('nucleosynthesis');
    disconnect();
  });
});

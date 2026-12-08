import type { Feedback } from '@/audio/feedback';
import { newestEra } from '@/visuals/cosmos-stage';
import { useGameStore } from './game-store';

/** El timbre de los efectos y el loop siguen a la era más nueva (también tras un Big Crunch). */
export function connectAudioEra(feedback: Pick<Feedback, 'setEra'>): () => void {
  let era = newestEra(useGameStore.getState().game);
  feedback.setEra(era);
  return useGameStore.subscribe((state) => {
    const next = newestEra(state.game);
    if (next === era) return;
    era = next;
    feedback.setEra(next);
  });
}

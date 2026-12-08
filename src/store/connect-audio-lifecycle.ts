import { AppState } from 'react-native';
import type { Feedback } from '@/audio/feedback';

interface AppStateLike {
  currentState: string | null | undefined;
  addEventListener: (type: 'change', listener: (state: string) => void) => { remove: () => void };
}

/** La música arranca con la app y se pausa en segundo plano (y los efectos se descartan); al desmontar se corta. */
export function connectAudioLifecycle(
  feedback: Pick<Feedback, 'startMusic' | 'stopMusic' | 'pause' | 'resume'>,
  appState: AppStateLike = AppState,
): () => void {
  feedback.startMusic();
  if (appState.currentState !== 'active') feedback.pause();
  const subscription = appState.addEventListener('change', (state) => {
    if (state === 'active') feedback.resume();
    else feedback.pause();
  });
  return () => {
    subscription.remove();
    feedback.stopMusic();
  };
}

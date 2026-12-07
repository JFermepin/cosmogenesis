import { createExpoAudioPlayer } from '@/audio/expo-audio-player';
import { expoHapticsPlayer } from '@/audio/expo-haptics-player';
import { createFeedback } from '@/audio/feedback';
import { reportError } from '@/store/report';

export type { Feedback } from '@/audio/feedback';
export { DEFAULT_SOUND_SETTINGS, type SoundSettings } from '@/audio/sound-policy';

const report = (error: unknown) => reportError('audio failed', { error: String(error) });

// En desarrollo, Fast Refresh vuelve a evaluar este módulo sin descartar los reproductores
// nativos del anterior: sin esto, el loop viejo sigue sonando.
const dev = globalThis as { releaseCosmogenesisAudio?: () => void };
if (__DEV__) dev.releaseCosmogenesisAudio?.();
const player = createExpoAudioPlayer(report);
if (__DEV__) dev.releaseCosmogenesisAudio = player.release;

/** La instancia de la app. Los tests usan `createFeedback` con falsos. */
export const feedback = createFeedback({
  player,
  haptics: expoHapticsPlayer,
  onError: report,
});

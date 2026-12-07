import { createExpoAudioPlayer } from '@/audio/expo-audio-player';
import { expoHapticsPlayer } from '@/audio/expo-haptics-player';
import { createFeedback } from '@/audio/feedback';
import { reportError } from '@/store/report';

export type { Feedback } from '@/audio/feedback';
export { DEFAULT_SOUND_SETTINGS, type SoundSettings } from '@/audio/sound-policy';

const report = (error: unknown) => reportError('audio failed', { error: String(error) });

/** La instancia de la app. Los tests usan `createFeedback` con falsos. */
export const feedback = createFeedback({
  player: createExpoAudioPlayer(report),
  haptics: expoHapticsPlayer,
  onError: report,
});

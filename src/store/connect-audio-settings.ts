import type { Feedback } from '@/audio/feedback';
import { useSettingsStore } from './settings-store';

/**
 * Le pasa a la facade de audio los ajustes actuales y cada cambio. Devuelve cómo desconectar.
 * Recibe `feedback` para no importar módulos nativos desde el store.
 */
export function connectAudioSettings(feedback: Pick<Feedback, 'setSettings'>): () => void {
  const send = () => {
    const { sfx, music, haptics } = useSettingsStore.getState();
    feedback.setSettings({ sfx, music, haptics });
  };
  send();
  return useSettingsStore.subscribe((next, prev) => {
    if (next.sfx !== prev.sfx || next.music !== prev.music || next.haptics !== prev.haptics) send();
  });
}

import { useEffect } from 'react';
import { feedback } from '@/audio';
import { connectAudioEra } from '@/store/connect-audio-era';
import { connectAudioLifecycle } from '@/store/connect-audio-lifecycle';
import { connectAudioSettings } from '@/store/connect-audio-settings';
import { useGameLoop } from '@/store/use-game-loop';
import { usePersistence } from '@/store/use-persistence';

/**
 * Lo que mantiene vivo el juego, sin dibujar nada. Va dentro del error boundary: si la
 * interfaz se cae, el loop y el guardado paran en vez de seguir avanzando a ciegas (queda el
 * último autoguardado); al reintentar se montan de nuevo.
 */
export function GameRuntime() {
  useGameLoop();
  usePersistence();
  useEffect(() => connectAudioSettings(feedback), []);
  useEffect(() => connectAudioEra(feedback), []);
  useEffect(() => connectAudioLifecycle(feedback), []);
  return null;
}

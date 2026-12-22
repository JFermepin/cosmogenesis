import { useMemo, type ReactNode } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { PERF_ENABLED } from '@/visuals/perf/enabled';
import { sampleGame } from './sample-game';
import { UniverseSource } from './source';

/**
 * Con `?sample=1` las pantallas leen la partida de muestra. Solo en desarrollo y en el APK `perf` (donde
 * se mide el rendimiento); en el de la tienda el parámetro se ignora.
 */
export function SampleSource({ children }: { children: ReactNode }) {
  const { sample } = useLocalSearchParams<{ sample?: string }>();
  const enabled = sample === '1' && (__DEV__ || PERF_ENABLED);
  const game = useMemo(() => (enabled ? sampleGame() : null), [enabled]);
  return <UniverseSource.Provider value={game}>{children}</UniverseSource.Provider>;
}

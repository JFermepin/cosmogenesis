import { Redirect } from 'expo-router';
import { Stack } from 'expo-router/stack';

import { PERF_ENABLED } from '@/visuals/perf/enabled';

export default function PerfRoute() {
  if (!PERF_ENABLED) return <Redirect href="/" />;
  // Se carga recién acá: sin la variable, esta ruta ni siquiera inicializa Skia.
  const { PerfScene } =
    require('@/visuals/perf/perf-scene') as typeof import('@/visuals/perf/perf-scene');
  return (
    <>
      <Stack.Screen options={{ headerShown: false, animation: 'none' }} />
      <PerfScene />
    </>
  );
}

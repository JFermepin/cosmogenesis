import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAnimatedReaction, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { SLOW_FRAME_MS } from './frame-stats';
import type { SceneConfig } from './perf-renderer';
import { EMPTY_REPORT, type PerfReport } from './use-perf-loop';

const formatTime = (ms: number) => {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

/** Se vuelve a renderizar solo, una vez por segundo: el resto de la pantalla no se entera. */
export function PerfHud({
  report,
  config,
}: {
  report: SharedValue<PerfReport>;
  config: SceneConfig;
}) {
  const { t } = useTranslation();
  const [data, setData] = useState(EMPTY_REPORT);

  useAnimatedReaction(
    () => report.get(),
    (next) => scheduleOnRN(setData, next),
  );

  return (
    <View style={styles.box}>
      <Text style={styles.text}>
        {t('perf.percentiles', {
          p50: data.p50.toFixed(1),
          p95: data.p95.toFixed(1),
          p99: data.p99.toFixed(1),
        })}
        {data.frames > 0 && (
          <Text style={data.passed ? styles.pass : styles.error}>
            {' '}
            {t(data.passed ? 'perf.pass' : 'perf.fail')}
          </Text>
        )}
      </Text>
      <Text style={styles.text}>
        {t('perf.slow', {
          percent: data.slowPercent.toFixed(2),
          slow: data.slow,
          frames: data.frames,
          threshold: SLOW_FRAME_MS.toFixed(1),
        })}
      </Text>
      <Text style={styles.text}>
        {t('perf.ui', { p95: data.uiP95.toFixed(1), percent: data.uiSlowPercent.toFixed(2) })}
      </Text>
      <Text style={styles.text}>
        {t('perf.elapsed', {
          hz: data.displayHz,
          time: formatTime(data.totalMs),
          pauses: data.pauses,
        })}
      </Text>
      <Text style={styles.text}>
        {t('perf.config', {
          surface: t(`perf.surface.${config.surface}`),
          pixel: config.pixelDp,
          fps: config.bgFps,
          particles: config.particles,
          width: data.lowWidth,
          height: data.lowHeight,
        })}
      </Text>
      {data.error !== null && (
        <Text style={styles.error}>{t('perf.error', { message: data.error })}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#000000b3', borderRadius: 6, padding: 8 },
  text: { color: '#ffffff', fontSize: 12, fontVariant: ['tabular-nums'] },
  pass: { color: '#7dff9b', fontWeight: '700' },
  error: { color: '#ff7a7a', fontSize: 12 },
});

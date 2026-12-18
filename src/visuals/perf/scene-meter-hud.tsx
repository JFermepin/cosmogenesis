import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChipGroup } from '@/components/chip-group';
import { QUALITY_LEVELS, type QualityLevel } from '../quality';
import { METER_ERAS, type MeterEra } from './scene-meter';
import {
  chooseMeterEra,
  chooseMeterQuality,
  stopSceneMeter,
  useSceneMeter,
} from './scene-meter-store';

/**
 * El medidor de escenas sobre el cosmos (build `perf`): elegir la escena y la calidad, y leer el p95 y
 * los cuadros lentos acumulados desde la última elección.
 */
export function SceneMeterHud() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { active, era, quality, report } = useSceneMeter();
  if (!active) return null;
  return (
    <View style={[styles.box, { top: insets.top + 8 }]}>
      <ChipGroup<MeterEra>
        options={METER_ERAS.map((id) => ({ key: id, label: t(`era.${id}.name`) }))}
        selected={era}
        accessibilityLabel={t('perf.meter.eraA11y')}
        onSelect={chooseMeterEra}
      />
      <ChipGroup<QualityLevel>
        options={QUALITY_LEVELS.map((id) => ({
          key: id,
          label: t(`settings.qualityOptions.${id}`),
        }))}
        selected={quality}
        accessibilityLabel={t('perf.meter.qualityA11y')}
        onSelect={chooseMeterQuality}
      />
      <Text style={styles.text}>
        {report.frames === 0
          ? t('perf.meter.waiting')
          : t('perf.meter.result', {
              p95: report.p95.toFixed(1),
              percent: report.slowPercent.toFixed(2),
              frames: report.frames,
            })}
      </Text>
      {report.frames > 0 && (
        <Text style={styles.text}>
          {t(report.deep ? 'perf.meter.program.deep' : 'perf.meter.program.classic')}
        </Text>
      )}
      <Pressable accessibilityRole="button" onPress={stopSceneMeter} style={styles.close}>
        <Text style={styles.closeText}>{t('perf.meter.close')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    position: 'absolute',
    left: 8,
    right: 8,
    gap: 6,
    padding: 8,
    borderRadius: 6,
    backgroundColor: '#000000b3',
  },
  text: { color: '#ffffff', fontSize: 12, fontVariant: ['tabular-nums'] },
  close: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
    backgroundColor: '#4f2a6e',
  },
  closeText: { color: '#ffffff', fontWeight: '700' },
});

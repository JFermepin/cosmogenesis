import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { router } from 'expo-router';
import { ChipGroup } from '@/components/chip-group';
import { SUPPORTED_LANGUAGES, currentLanguage } from '@/i18n';
import type { ToggleKey } from '@/persistence';
import { isSentryEnabled, sendTestError } from '@/services/sentry';
import { persistLanguage, persistToggle } from '@/store/persistence';
import { useSettingsStore } from '@/store/settings-store';
import { DEV_SPEEDS, useUiStore, type DevSpeed } from '@/store/ui-store';
import { colors, radius, spacing } from '@/theme';
import { PERF_ENABLED } from '@/visuals/perf/enabled';

const TOGGLES: readonly ToggleKey[] = ['sfx', 'music', 'haptics', 'shake'];

export function SettingsScreen() {
  const { t } = useTranslation();
  const current = currentLanguage();

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.section}>{t('settings.language')}</Text>
      <ChipGroup
        options={SUPPORTED_LANGUAGES.map((lang) => ({
          key: lang,
          label: t(`settings.languages.${lang}`),
        }))}
        selected={current}
        onSelect={(lang) => persistLanguage(lang)}
      />
      <Text style={styles.section}>{t('settings.feedback')}</Text>
      {TOGGLES.map((key) => (
        <ToggleRow key={key} setting={key} />
      ))}
      {PERF_ENABLED && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/perf')}
          style={styles.testButton}
        >
          <Text style={styles.testButtonText}>{t('settings.perfTest')}</Text>
        </Pressable>
      )}
      {__DEV__ && <DevSpeedSetting />}
    </ScrollView>
  );
}

function ToggleRow({ setting }: { setting: ToggleKey }) {
  const { t } = useTranslation();
  const value = useSettingsStore((s) => s[setting]);
  const label = t(`settings.toggles.${setting}`);
  return (
    <View style={styles.toggleRow}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={(next) => persistToggle(setting, next)}
        trackColor={{ false: colors.accentDisabled, true: colors.accent }}
        thumbColor={colors.text}
      />
    </View>
  );
}

function DevSpeedSetting() {
  const { t } = useTranslation();
  const devSpeed = useUiStore((s) => s.devSpeed);
  const setDevSpeed = useUiStore((s) => s.setDevSpeed);
  return (
    <>
      <Text style={styles.section}>{t('settings.devSpeed')}</Text>
      <ChipGroup
        options={DEV_SPEEDS.map((speed) => ({
          key: String(speed),
          label: t('settings.devSpeedValue', { value: speed }),
        }))}
        selected={String(devSpeed)}
        onSelect={(key) => setDevSpeed(Number(key) as DevSpeed)}
      />
      <Text style={styles.hint}>{t('settings.devSpeedHint')}</Text>
      <SentryTest />
    </>
  );
}

function SentryTest() {
  const { t } = useTranslation();
  const [sent, setSent] = useState(false);
  if (!isSentryEnabled()) return <Text style={styles.hint}>{t('settings.sentryDisabled')}</Text>;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          sendTestError();
          setSent(true);
        }}
        style={styles.testButton}
      >
        <Text style={styles.testButtonText}>{t('settings.sentryTest')}</Text>
      </Pressable>
      {sent && <Text style={styles.hint}>{t('settings.sentryTestSent')}</Text>}
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg },
  section: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: 48,
  },
  toggleLabel: { color: colors.text, fontSize: 15, flexShrink: 1 },
  hint: { color: colors.textMuted, fontSize: 13, marginTop: spacing.sm },
  testButton: {
    marginTop: spacing.lg,
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  testButtonText: { color: colors.accent, fontWeight: '600' },
});

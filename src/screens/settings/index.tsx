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
import { DEV_SPEEDS, useUiStore, type DevSpeed, type JournalFont } from '@/store/ui-store';
import { colors, radius, spacing, type } from '@/theme';
import { PERF_ENABLED } from '@/visuals/perf/enabled';

const TOGGLES: readonly ToggleKey[] = ['sfx', 'music', 'haptics', 'shake'];

export function SettingsScreen() {
  const { t } = useTranslation();
  const current = currentLanguage();

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={[type.heading, styles.section]}>{t('settings.language')}</Text>
      <ChipGroup
        options={SUPPORTED_LANGUAGES.map((lang) => ({
          key: lang,
          label: t(`settings.languages.${lang}`),
        }))}
        selected={current}
        accessibilityLabel={t('settings.language')}
        onSelect={(lang) => persistLanguage(lang)}
      />
      <Text style={[type.heading, styles.section]}>{t('settings.feedback')}</Text>
      {TOGGLES.map((key) => (
        <ToggleRow key={key} setting={key} />
      ))}
      {PERF_ENABLED && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/perf')}
          style={styles.testButton}
        >
          <Text style={[type.body, styles.testButtonText]}>{t('settings.perfTest')}</Text>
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
      <Text style={[type.body, styles.toggleLabel]}>{label}</Text>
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
      <Text style={[type.heading, styles.section]}>{t('settings.devSpeed')}</Text>
      <ChipGroup
        options={DEV_SPEEDS.map((speed) => ({
          key: String(speed),
          label: t('settings.devSpeedValue', { value: speed }),
        }))}
        selected={String(devSpeed)}
        accessibilityLabel={t('settings.devSpeed')}
        onSelect={(key) => setDevSpeed(Number(key) as DevSpeed)}
      />
      <Text style={[type.muted, styles.hint]}>{t('settings.devSpeedHint')}</Text>
      <JournalFontSetting />
      <SentryTest />
    </>
  );
}

const JOURNAL_FONTS: readonly JournalFont[] = ['system', 'pixelify'];

function JournalFontSetting() {
  const { t } = useTranslation();
  const journalFont = useUiStore((s) => s.journalFont);
  const setJournalFont = useUiStore((s) => s.setJournalFont);
  return (
    <>
      <Text style={[type.heading, styles.section]}>{t('settings.journalFont')}</Text>
      <ChipGroup
        options={JOURNAL_FONTS.map((font) => ({
          key: font,
          label: t(font === 'system' ? 'settings.journalFontSystem' : 'settings.journalFontPixel'),
        }))}
        selected={journalFont}
        onSelect={setJournalFont}
        accessibilityLabel={t('settings.journalFont')}
      />
    </>
  );
}

function SentryTest() {
  const { t } = useTranslation();
  const [sent, setSent] = useState(false);
  if (!isSentryEnabled())
    return <Text style={[type.muted, styles.hint]}>{t('settings.sentryDisabled')}</Text>;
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
        <Text style={[type.body, styles.testButtonText]}>{t('settings.sentryTest')}</Text>
      </Pressable>
      {sent && <Text style={[type.muted, styles.hint]}>{t('settings.sentryTestSent')}</Text>}
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg },
  section: {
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
  toggleLabel: { flexShrink: 1 },
  hint: { marginTop: spacing.sm },
  testButton: {
    marginTop: spacing.lg,
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  testButtonText: { color: colors.accent },
});

import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { router } from 'expo-router';
import { ChipGroup } from '@/components/chip-group';
import { SUPPORTED_LANGUAGES, currentLanguage } from '@/i18n';
import type { ToggleKey } from '@/persistence';
import { isSentryEnabled, sendTestError } from '@/services/sentry';
import { resetProgress } from '@/store/dev-reset';
import { persistLanguage, persistQuality, persistToggle } from '@/store/persistence';
import { useSettingsStore } from '@/store/settings-store';
import { DEV_SPEEDS, useUiStore, type DevSpeed } from '@/store/ui-store';
import { colors, radius, spacing, type } from '@/theme';
import { restartTutorial } from '@/tutorial/use-tutorial';
import { DEV_PREVIEWS } from '@/visuals/dev-previews';
import { IDENTITY_UPGRADE_IDS } from '@/visuals/identity-preview';
import { PHENOMENON_ERAS } from '@/visuals/phenomenon-spot';
import { PERF_ENABLED } from '@/visuals/perf/enabled';
import { startSceneMeter } from '@/visuals/perf/scene-meter-store';
import { QUALITY_SETTINGS } from '@/visuals/quality';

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
      <QualitySetting />
      {PERF_ENABLED && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/perf')}
          style={styles.testButton}
        >
          <Text style={[type.body, styles.testButtonText]}>{t('settings.perfTest')}</Text>
        </Pressable>
      )}
      {PERF_ENABLED && (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            startSceneMeter();
            router.back();
          }}
          style={styles.testButton}
        >
          <Text style={[type.body, styles.testButtonText]}>{t('settings.sceneMeter')}</Text>
        </Pressable>
      )}
      {__DEV__ && <DevSpeedSetting />}
    </ScrollView>
  );
}

function QualitySetting() {
  const { t } = useTranslation();
  const quality = useSettingsStore((s) => s.quality);
  return (
    <>
      <Text style={[type.heading, styles.section]}>{t('settings.quality')}</Text>
      <ChipGroup
        options={QUALITY_SETTINGS.map((key) => ({
          key,
          label: t(`settings.qualityOptions.${key}`),
        }))}
        selected={quality}
        accessibilityLabel={t('settings.quality')}
        onSelect={persistQuality}
      />
      <Text style={[type.muted, styles.hint]}>{t('settings.qualityHint')}</Text>
    </>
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
      <DevTools />
      <SentryTest />
    </>
  );
}

function DevTools() {
  const { t } = useTranslation();
  const requestDevPreview = useUiStore((s) => s.requestDevPreview);
  const requestPhenomenonPreview = useUiStore((s) => s.requestPhenomenonPreview);
  const requestIdentityPreview = useUiStore((s) => s.requestIdentityPreview);
  const setLogoPreview = useUiStore((s) => s.setLogoPreview);
  const confirmReset = () =>
    Alert.alert(t('settings.devReset'), t('settings.devResetConfirm'), [
      { text: t('settings.devResetCancel'), style: 'cancel' },
      {
        text: t('settings.devResetAction'),
        style: 'destructive',
        onPress: () => {
          resetProgress();
          router.back();
        },
      },
    ]);
  return (
    <>
      <Text style={[type.heading, styles.section]}>{t('settings.devPreviews')}</Text>
      {DEV_PREVIEWS.map(({ kind }) => (
        <Pressable
          key={kind}
          accessibilityRole="button"
          onPress={() => {
            requestDevPreview(kind);
            router.back();
          }}
          style={styles.testButton}
        >
          <Text style={[type.body, styles.testButtonText]}>{t(`settings.devPreview.${kind}`)}</Text>
        </Pressable>
      ))}
      {PHENOMENON_ERAS.map((era) => (
        <Pressable
          key={`phenomenon:${era}`}
          accessibilityRole="button"
          onPress={() => {
            requestPhenomenonPreview(era);
            router.back();
          }}
          style={styles.testButton}
        >
          <Text style={[type.body, styles.testButtonText]}>
            {t(`settings.devPreview.phenomenon.${era}`)}
          </Text>
        </Pressable>
      ))}
      <Pressable
        key="phenomenon:several"
        accessibilityRole="button"
        onPress={() => {
          requestPhenomenonPreview('several');
          router.back();
        }}
        style={styles.testButton}
      >
        <Text style={[type.body, styles.testButtonText]}>
          {t('settings.devPreview.phenomenonSeveral')}
        </Text>
      </Pressable>
      {IDENTITY_UPGRADE_IDS.map((id) => (
        <Pressable
          key={`upgrade:${id}`}
          accessibilityRole="button"
          onPress={() => {
            requestIdentityPreview(id);
            router.back();
          }}
          style={styles.testButton}
        >
          <Text style={[type.body, styles.testButtonText]}>
            {t('settings.devPreview.upgrade', { name: t(`upgrade.${id}.name`) })}
          </Text>
        </Pressable>
      ))}
      <Pressable
        key="lens"
        accessibilityRole="button"
        onPress={() => {
          requestIdentityPreview('lens');
          router.back();
        }}
        style={styles.testButton}
      >
        <Text style={[type.body, styles.testButtonText]}>{t('settings.devPreview.lens')}</Text>
      </Pressable>
      <Text style={[type.muted, styles.hint]}>{t('settings.devPreviewsHint')}</Text>
      {(['prologue', 'resume'] as const).map((profile) => (
        <Pressable
          key={profile}
          accessibilityRole="button"
          onPress={() => {
            setLogoPreview(profile);
            router.back();
          }}
          style={styles.testButton}
        >
          <Text style={[type.body, styles.testButtonText]}>
            {t(`settings.devIntro.${profile}`)}
          </Text>
        </Pressable>
      ))}
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          restartTutorial();
          router.back();
        }}
        style={styles.testButton}
      >
        <Text style={[type.body, styles.testButtonText]}>{t('settings.devTutorial')}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={confirmReset} style={styles.testButton}>
        <Text style={[type.body, styles.testButtonText]}>{t('settings.devReset')}</Text>
      </Pressable>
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

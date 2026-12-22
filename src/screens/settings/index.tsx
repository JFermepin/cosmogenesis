import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { router } from 'expo-router';
import { ChipGroup } from '@/components/chip-group';
import { PixelButton } from '@/components/pixel-button';
import { SUPPORTED_LANGUAGES, currentLanguage } from '@/i18n';
import type { ToggleKey } from '@/persistence';
import { isSentryEnabled, sendTestError } from '@/services/sentry';
import { resetProgress } from '@/store/dev-reset';
import { useGameStore } from '@/store/game-store';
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
import { SettingsFold } from './settings-fold';

/** Botón compacto de 32 dp + 8 dp de hitSlop arriba y abajo = 48 dp de área táctil. */
export const SMALL_BUTTON_MIN_HEIGHT = 32;
export const SMALL_BUTTON_HIT_SLOP = { top: 8, bottom: 8, left: 4, right: 4 };
const TOGGLES: readonly ToggleKey[] = ['sfx', 'music', 'haptics', 'shake'];

export function SettingsScreen() {
  const { t } = useTranslation();
  const current = currentLanguage();
  const showTools = PERF_ENABLED || __DEV__;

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
      <StorySection />
      {showTools && (
        <View style={styles.tools}>
          <Text style={[type.heading, styles.toolsTitle]}>{t('settings.tools')}</Text>
          {PERF_ENABLED && <MeasureFold />}
          {__DEV__ && <PreviewsFold />}
          {__DEV__ && <GameFold />}
          {__DEV__ && (
            <SettingsFold title={t('settings.sectionDiagnostics')} tag="dev">
              <SentryTest />
            </SettingsFold>
          )}
        </View>
      )}
    </ScrollView>
  );
}

function MeasureFold() {
  const { t } = useTranslation();
  return (
    <SettingsFold title={t('settings.sectionMeasure')} tag="perf">
      <View style={styles.buttons}>
        <ToolButton label={t('settings.perfTest')} onPress={() => router.push('/perf')} />
        <ToolButton
          label={t('settings.sceneMeter')}
          onPress={() => {
            startSceneMeter();
            router.back();
          }}
        />
        <SampleUniverseButton />
      </View>
    </SettingsFold>
  );
}

/** "Mi universo" con una partida de muestra avanzada, sin tocar la real. */
function SampleUniverseButton() {
  const { t } = useTranslation();
  return (
    <ToolButton
      label={t('myUniverse.devOpen')}
      onPress={() => router.push('/my-universe?sample=1')}
    />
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

/** Volver a ver el final. En el prólogo de un universo nuevo no hay escena que reemplazar. */
function StorySection() {
  const { t } = useTranslation();
  const available = useGameStore(
    (s) => s.game.bigBangDone && s.game.milestones.includes('firstLife'),
  );
  const requestDevPreview = useUiStore((s) => s.requestDevPreview);
  if (!available) return null;
  return (
    <>
      <Text style={[type.heading, styles.section]}>{t('settings.story')}</Text>
      <PixelButton
        ready
        label={t('settings.watchFinale')}
        onPress={() => {
          requestDevPreview('finale');
          router.back();
        }}
      />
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

function ToolButton({
  label,
  onPress,
  danger = false,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={SMALL_BUTTON_HIT_SLOP}
      onPress={onPress}
      style={[styles.smallButton, danger && styles.dangerButton]}
    >
      <Text style={[type.muted, styles.smallButtonText, danger && styles.dangerText]}>{label}</Text>
    </Pressable>
  );
}

function PreviewsFold() {
  const { t } = useTranslation();
  const requestDevPreview = useUiStore((s) => s.requestDevPreview);
  const requestPhenomenonPreview = useUiStore((s) => s.requestPhenomenonPreview);
  const requestIdentityPreview = useUiStore((s) => s.requestIdentityPreview);
  const setLogoPreview = useUiStore((s) => s.setLogoPreview);
  const play = (request: () => void) => () => {
    request();
    router.back();
  };
  return (
    <SettingsFold title={t('settings.devPreviews')} tag="dev">
      {/* En el build `perf` ya está en Medición. */}
      {!PERF_ENABLED && (
        <View style={styles.buttons}>
          <SampleUniverseButton />
        </View>
      )}
      <Text style={[type.muted, styles.group]}>{t('settings.groupTransitions')}</Text>
      <View style={styles.buttons}>
        {DEV_PREVIEWS.map(({ kind }) => (
          <ToolButton
            key={kind}
            label={t(`settings.devPreview.${kind}`)}
            onPress={play(() => requestDevPreview(kind))}
          />
        ))}
      </View>
      <Text style={[type.muted, styles.group]}>{t('settings.groupPhenomena')}</Text>
      <View style={styles.buttons}>
        {PHENOMENON_ERAS.map((era) => (
          <ToolButton
            key={`phenomenon:${era}`}
            label={t(`settings.devPreview.phenomenon.${era}`)}
            onPress={play(() => requestPhenomenonPreview(era))}
          />
        ))}
        <ToolButton
          label={t('settings.devPreview.phenomenonSeveral')}
          onPress={play(() => requestPhenomenonPreview('several'))}
        />
      </View>
      <Text style={[type.muted, styles.group]}>{t('settings.groupUpgrades')}</Text>
      <View style={styles.buttons}>
        {IDENTITY_UPGRADE_IDS.map((id) => (
          <ToolButton
            key={`upgrade:${id}`}
            label={t('settings.devPreview.upgrade', { name: t(`upgrade.${id}.name`) })}
            onPress={play(() => requestIdentityPreview(id))}
          />
        ))}
        <ToolButton
          label={t('settings.devPreview.lens')}
          onPress={play(() => requestIdentityPreview('lens'))}
        />
      </View>
      <Text style={[type.muted, styles.group]}>{t('settings.groupIntro')}</Text>
      <View style={styles.buttons}>
        {(['prologue', 'resume'] as const).map((profile) => (
          <ToolButton
            key={profile}
            label={t(`settings.devIntro.${profile}`)}
            onPress={play(() => setLogoPreview(profile))}
          />
        ))}
      </View>
      <Text style={[type.muted, styles.hint]}>{t('settings.devPreviewsHint')}</Text>
    </SettingsFold>
  );
}

function GameFold() {
  const { t } = useTranslation();
  const devSpeed = useUiStore((s) => s.devSpeed);
  const setDevSpeed = useUiStore((s) => s.setDevSpeed);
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
    <SettingsFold title={t('settings.sectionGame')} tag="dev">
      <Text style={[type.muted, styles.group]}>{t('settings.devSpeed')}</Text>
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
      <View style={[styles.buttons, styles.groupGap]}>
        <ToolButton
          label={t('settings.devTutorial')}
          onPress={() => {
            restartTutorial();
            router.back();
          }}
        />
        <ToolButton label={t('settings.devReset')} onPress={confirmReset} danger />
      </View>
    </SettingsFold>
  );
}

function SentryTest() {
  const { t } = useTranslation();
  const [sent, setSent] = useState(false);
  if (!isSentryEnabled())
    return <Text style={[type.muted, styles.hint]}>{t('settings.sentryDisabled')}</Text>;
  return (
    <>
      <View style={styles.buttons}>
        <ToolButton
          label={t('settings.sentryTest')}
          onPress={() => {
            sendTestError();
            setSent(true);
          }}
        />
      </View>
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
  tools: {
    marginTop: spacing.xl,
    paddingTop: spacing.md,
    borderTopWidth: 2,
    borderTopColor: colors.border,
  },
  toolsTitle: { marginBottom: spacing.sm },
  group: { marginTop: spacing.md, marginBottom: spacing.xs },
  groupGap: { marginTop: spacing.md },
  // rowGap 16 = 2 x 8 dp de hitSlop vertical: las áreas táctiles de filas vecinas no se pisan.
  buttons: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.sm, rowGap: spacing.lg },
  smallButton: {
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.accent,
    paddingHorizontal: spacing.sm,
    minHeight: SMALL_BUTTON_MIN_HEIGHT,
    justifyContent: 'center',
  },
  smallButtonText: { color: colors.accent },
  dangerButton: { borderColor: colors.bad },
  dangerText: { color: colors.bad },
});

import { ScrollView, StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ChipGroup } from '@/components/chip-group';
import { SUPPORTED_LANGUAGES, setLanguage, type Language } from '@/i18n';
import { DEV_SPEEDS, useUiStore, type DevSpeed } from '@/store/ui-store';
import { colors, spacing } from '@/theme';

export function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const current: Language = i18n.language.startsWith('es') ? 'es' : 'en';

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.section}>{t('settings.language')}</Text>
      <ChipGroup
        options={SUPPORTED_LANGUAGES.map((lang) => ({
          key: lang,
          label: t(`settings.languages.${lang}`),
        }))}
        selected={current}
        onSelect={(lang) => void setLanguage(lang)}
      />
      {__DEV__ && <DevSpeedSetting />}
    </ScrollView>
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
  hint: { color: colors.textMuted, fontSize: 13, marginTop: spacing.sm },
});

import { ScrollView, StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CONSTANT_IDS, PERMANENT_UPGRADE_IDS } from '@/engine';
import { colors, spacing } from '@/theme';
import { ConstantRow } from './constant-row';
import { CrunchCard } from './crunch-card';
import { PermanentRow } from './permanent-row';

export function ConstantsScreen() {
  const { t } = useTranslation();
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <CrunchCard />
      <Text style={styles.section} accessibilityRole="header">
        {t('constants.sectionConstants')}
      </Text>
      <Text style={styles.hint}>{t('constants.nextUniverseHint')}</Text>
      {CONSTANT_IDS.map((id) => (
        <ConstantRow key={id} id={id} />
      ))}
      <Text style={styles.section} accessibilityRole="header">
        {t('constants.sectionPermanents')}
      </Text>
      {PERMANENT_UPGRADE_IDS.map((id) => (
        <PermanentRow key={id} id={id} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md },
  section: { color: colors.text, fontSize: 18, fontWeight: '700', marginBottom: spacing.xs },
  hint: { color: colors.textMuted, fontSize: 13, marginBottom: spacing.md },
});

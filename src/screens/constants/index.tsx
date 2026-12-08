import { ScrollView, StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CONSTANT_IDS, PERMANENT_UPGRADE_IDS } from '@/engine';
import { spacing, type } from '@/theme';
import { ConstantRow } from './constant-row';
import { CrunchCard } from './crunch-card';
import { PermanentRow } from './permanent-row';

export function ConstantsScreen() {
  const { t } = useTranslation();
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <CrunchCard />
      <Text style={[type.heading, styles.section]} accessibilityRole="header">
        {t('constants.sectionConstants')}
      </Text>
      <Text style={[type.muted, styles.hint]}>{t('constants.nextUniverseHint')}</Text>
      {CONSTANT_IDS.map((id, i) => (
        <ConstantRow key={id} id={id} index={i} />
      ))}
      <Text style={[type.heading, styles.section]} accessibilityRole="header">
        {t('constants.sectionPermanents')}
      </Text>
      {PERMANENT_UPGRADE_IDS.map((id, i) => (
        <PermanentRow key={id} id={id} index={i} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md },
  section: { marginBottom: spacing.xs },
  hint: { marginBottom: spacing.md },
});

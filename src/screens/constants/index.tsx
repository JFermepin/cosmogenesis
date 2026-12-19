import { ScrollView, StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CONSTANT_IDS, PERMANENT_UPGRADE_IDS } from '@/engine';
import { constantsUnlocked } from '@/components/sheet/sheet-locks';
import { useGameStore } from '@/store/game-store';
import { spacing, type } from '@/theme';
import { ArchetypeList } from './archetype-list';
import { ArchetypePreview } from './archetype-preview';
import { ConstantRow } from './constant-row';
import { ConstantsLocked } from './constants-locked';
import { CrunchCard } from './crunch-card';
import { ForgeRow } from './forge-row';
import { FrequencyRow } from './frequency-row';
import { PermanentRow } from './permanent-row';

export function ConstantsScreen() {
  const { t } = useTranslation();
  const unlocked = useGameStore((s) => constantsUnlocked(s.game));
  if (!unlocked) return <ConstantsLocked />;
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
      <ArchetypePreview index={CONSTANT_IDS.length} />
      <ArchetypeList index={CONSTANT_IDS.length + 1} />
      <Text style={[type.heading, styles.section]} accessibilityRole="header">
        {t('constants.sectionPermanents')}
      </Text>
      <ForgeRow index={CONSTANT_IDS.length + 2} />
      <FrequencyRow index={CONSTANT_IDS.length + 3} />
      {PERMANENT_UPGRADE_IDS.map((id, i) => (
        <PermanentRow key={id} id={id} index={CONSTANT_IDS.length + 4 + i} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md },
  section: { marginBottom: spacing.xs },
  hint: { marginBottom: spacing.md },
});

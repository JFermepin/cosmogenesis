import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/react/shallow';
import { ARCHETYPE_IDS, MILESTONE_IDS } from '@/engine';
import { useGameStore } from '@/store/game-store';
import { colors, spacing, type } from '@/theme';
import { ArchetypeJournalEntry } from './archetype-journal-entry';
import { JournalEntry } from './journal-entry';

export function JournalScreen() {
  const { t } = useTranslation();
  const reached = useGameStore((s) => s.game.milestones.length);
  const archetypes = useGameStore(
    useShallow((s) =>
      ARCHETYPE_IDS.filter((id) => s.game.prestige.discoveredArchetypes.includes(id)),
    ),
  );

  return (
    // Capa oscura detrás del texto (el canvas llega en la tarea 6b).
    <View style={styles.layer}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[type.body, styles.progress]} accessibilityRole="header">
          {t('journalScreen.progress', { value: reached, total: MILESTONE_IDS.length })}
        </Text>
        {MILESTONE_IDS.map((id, i) => (
          <JournalEntry key={id} id={id} index={i} />
        ))}
        {archetypes.length > 0 && (
          <Text style={[type.body, styles.section]} accessibilityRole="header">
            {t('journalScreen.archetypes')}
          </Text>
        )}
        {archetypes.map((id, i) => (
          <ArchetypeJournalEntry key={id} id={id} index={MILESTONE_IDS.length + i} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { flex: 1, backgroundColor: colors.scrim },
  content: { padding: spacing.md },
  progress: { textAlign: 'center', marginBottom: spacing.md },
  section: { textAlign: 'center', marginVertical: spacing.md },
});

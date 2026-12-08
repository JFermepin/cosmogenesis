import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MILESTONE_IDS } from '@/engine';
import { useGameStore } from '@/store/game-store';
import { spacing, type } from '@/theme';
import { JournalEntry } from './journal-entry';

export function JournalScreen() {
  const { t } = useTranslation();
  const reached = useGameStore((s) => s.game.milestones.length);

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
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { flex: 1, backgroundColor: 'rgba(7, 2, 15, 0.55)' },
  content: { padding: spacing.md },
  progress: { textAlign: 'center', marginBottom: spacing.md },
});

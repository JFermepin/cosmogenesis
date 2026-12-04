import { ScrollView, StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MILESTONE_IDS } from '@/engine';
import { useGameStore } from '@/store/game-store';
import { colors, spacing } from '@/theme';
import { JournalEntry } from './journal-entry';

export function JournalScreen() {
  const { t } = useTranslation();
  const reached = useGameStore((s) => s.game.milestones.length);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.progress} accessibilityRole="header">
        {t('journalScreen.progress', { value: reached, total: MILESTONE_IDS.length })}
      </Text>
      {MILESTONE_IDS.map((id) => (
        <JournalEntry key={id} id={id} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md },
  progress: { color: colors.textMuted, textAlign: 'center', marginBottom: spacing.md },
});

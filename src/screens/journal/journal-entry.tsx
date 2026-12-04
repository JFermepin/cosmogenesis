import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MILESTONES, type MilestoneId } from '@/engine';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing } from '@/theme';

export function JournalEntry({ id }: { id: MilestoneId }) {
  const { t } = useTranslation();
  const reached = useGameStore((s) => s.game.milestones.includes(id));
  const [expanded, setExpanded] = useState(false);

  if (!reached) {
    return (
      // Un solo nodo para el lector de pantalla: "???" leído en voz alta no dice nada.
      <View
        style={[styles.card, styles.locked]}
        accessible
        accessibilityLabel={t('journalScreen.lockedA11y')}
        accessibilityHint={t('journalScreen.lockedHint')}
      >
        <Text style={styles.lockedTitle}>{t('journalScreen.locked')}</Text>
        <Text style={styles.hint}>{t('journalScreen.lockedHint')}</Text>
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      accessibilityHint={expanded ? undefined : t('journalScreen.expandHint')}
      onPress={() => setExpanded((value) => !value)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <Text style={styles.era}>{t(`era.${MILESTONES[id].era}.name`)}</Text>
      <Text style={styles.title}>{t(`journal.${id}.title`)}</Text>
      <Text style={styles.body} numberOfLines={expanded ? undefined : 2}>
        {t(`journal.${id}.body`)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  pressed: { opacity: 0.8 },
  locked: { opacity: 0.6 },
  lockedTitle: { color: colors.textMuted, fontSize: 16, fontWeight: '700' },
  hint: { color: colors.textMuted, fontSize: 13, marginTop: spacing.xs },
  era: { color: colors.accent, fontSize: 12, fontWeight: '600' },
  title: { color: colors.text, fontSize: 16, fontWeight: '700', marginTop: spacing.xs },
  body: { color: colors.textMuted, fontSize: 14, lineHeight: 20, marginTop: spacing.sm },
});

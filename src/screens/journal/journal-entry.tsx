import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MILESTONES, type MilestoneId } from '@/engine';
import { Card } from '@/components/card';
import { useGameStore } from '@/store/game-store';
import { colors, spacing, type } from '@/theme';

export function JournalEntry({ id, index }: { id: MilestoneId; index: number }) {
  const { t } = useTranslation();
  const reached = useGameStore((s) => s.game.milestones.includes(id));
  const [expanded, setExpanded] = useState(false);

  if (!reached) {
    return (
      // Un solo nodo para el lector de pantalla: "???" leído en voz alta no dice nada.
      <View
        style={styles.locked}
        accessible
        accessibilityLabel={t('journalScreen.lockedA11y')}
        accessibilityHint={t('journalScreen.lockedHint')}
      >
        <Card index={index}>
          <Text style={[type.heading, styles.lockedTitle]}>{t('journalScreen.locked')}</Text>
          <Text style={[type.muted, styles.hint]}>{t('journalScreen.lockedHint')}</Text>
        </Card>
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      accessibilityHint={expanded ? undefined : t('journalScreen.expandHint')}
      onPress={() => setExpanded((value) => !value)}
    >
      <Card index={index}>
        <Text style={[type.amount, styles.era]}>{t(`era.${MILESTONES[id].era}.name`)}</Text>
        <Text style={[type.heading, styles.title]}>{t(`journal.${id}.title`)}</Text>
        {/* El cuerpo queda con la fuente del sistema (lo decide la tarea 5b). */}
        <Text style={styles.body} numberOfLines={expanded ? undefined : 2}>
          {t(`journal.${id}.body`)}
        </Text>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  locked: { opacity: 0.6 },
  lockedTitle: { color: colors.textMuted },
  hint: { marginTop: spacing.xs },
  era: { fontSize: 15 },
  title: { marginTop: spacing.xs },
  body: { color: colors.textMuted, fontSize: 14, lineHeight: 20, marginTop: spacing.sm },
});

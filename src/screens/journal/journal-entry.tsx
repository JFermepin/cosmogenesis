import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MILESTONES, type MilestoneId } from '@/engine';
import { Card } from '@/components/card';
import { PixelIcon } from '@/components/pixel-icon';
import { CHEVRON_DOWN, CHEVRON_RIGHT } from '@/components/tab-icons';
import { useGameStore } from '@/store/game-store';
import { colors, spacing, type } from '@/theme';
import { LockedEntry } from './locked-entry';

export function JournalEntry({ id, index }: { id: MilestoneId; index: number }) {
  const { t } = useTranslation();
  const reached = useGameStore((s) => s.game.milestones.includes(id));
  const [expanded, setExpanded] = useState(false);

  if (!reached) return <LockedEntry id={id} index={index} />;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      accessibilityHint={expanded ? undefined : t('journalScreen.expandHint')}
      onPress={() => setExpanded((value) => !value)}
    >
      <Card index={index}>
        <Text style={[type.amount, styles.era]}>{t(`era.${MILESTONES[id].era}.name`)}</Text>
        <View style={styles.titleRow}>
          <Text style={[type.heading, styles.titleText]}>{t(`journal.${id}.title`)}</Text>
          <PixelIcon
            grid={expanded ? CHEVRON_DOWN : CHEVRON_RIGHT}
            color={colors.textMuted}
            size={10}
          />
        </View>
        <Text style={[type.body, styles.body]} numberOfLines={expanded ? undefined : 2}>
          {t(`journal.${id}.body`)}
        </Text>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  era: { fontSize: 15 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  titleText: { flexShrink: 1 },
  body: { color: colors.textMuted, lineHeight: 24, marginTop: spacing.sm },
});

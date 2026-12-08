import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MILESTONES, type MilestoneId } from '@/engine';
import { Card } from '@/components/card';
import { PixelIcon } from '@/components/pixel-icon';
import { CHEVRON_DOWN, CHEVRON_RIGHT } from '@/components/tab-icons';
import { useGameStore } from '@/store/game-store';
import { useUiStore } from '@/store/ui-store';
import { colors, spacing, type } from '@/theme';

export function JournalEntry({ id, index }: { id: MilestoneId; index: number }) {
  const { t } = useTranslation();
  const reached = useGameStore((s) => s.game.milestones.includes(id));
  const [expanded, setExpanded] = useState(false);
  const journalFont = useUiStore((s) => s.journalFont);
  const pixel = journalFont === 'pixelify';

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
        <View style={styles.titleRow}>
          <Text style={[type.heading, styles.titleText]}>{t(`journal.${id}.title`)}</Text>
          <PixelIcon
            grid={expanded ? CHEVRON_DOWN : CHEVRON_RIGHT}
            color={colors.textMuted}
            size={10}
          />
        </View>
        <Text
          style={[
            styles.body,
            pixel && { fontFamily: 'PixelifySans_400Regular', fontSize: 17, lineHeight: 24 },
          ]}
          numberOfLines={expanded ? undefined : 2}
        >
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  titleText: { flexShrink: 1 },
  body: { color: colors.textMuted, fontSize: 15, lineHeight: 22, marginTop: spacing.sm },
});

import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { ArchetypeId } from '@/engine';
import { Card } from '@/components/card';
import { PixelIcon } from '@/components/pixel-icon';
import { CHEVRON_DOWN, CHEVRON_RIGHT } from '@/components/tab-icons';
import { useFormat } from '@/hooks/use-format';
import { archetypeText } from '@/screens/constants/archetype-text';
import { colors, spacing, type } from '@/theme';

/** Entrada del Diario de un arquetipo descubierto: nombre, bono y un dato de física real. */
export function ArchetypeJournalEntry({ id, index }: { id: ArchetypeId; index: number }) {
  const { t } = useTranslation();
  const format = useFormat();
  const [expanded, setExpanded] = useState(false);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      accessibilityHint={expanded ? undefined : t('journalScreen.expandHint')}
      onPress={() => setExpanded((value) => !value)}
    >
      <Card index={index}>
        <View style={styles.titleRow}>
          <Text style={[type.heading, styles.titleText]}>{t(`archetype.${id}.name`)}</Text>
          <PixelIcon
            grid={expanded ? CHEVRON_DOWN : CHEVRON_RIGHT}
            color={colors.textMuted}
            size={10}
          />
        </View>
        <Text style={[type.amount, styles.bonus]}>
          {t(`archetype.${id}.bonus`, archetypeText(id, format))}
        </Text>
        <Text style={[type.body, styles.body]} numberOfLines={expanded ? undefined : 2}>
          {t(`archetype.${id}.fact`)}
        </Text>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleText: { flexShrink: 1 },
  bonus: { marginTop: spacing.xs },
  body: { color: colors.textMuted, lineHeight: 24, marginTop: spacing.sm },
});

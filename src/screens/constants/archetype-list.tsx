import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/react/shallow';
import { ARCHETYPE_IDS } from '@/engine';
import { Card } from '@/components/card';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, spacing, type } from '@/theme';
import { archetypeText } from './archetype-text';

/** Los arquetipos: los descubiertos con su bono, los demás como "???" y cuántos faltan. */
export function ArchetypeList({ index = 0 }: { index?: number }) {
  const { t } = useTranslation();
  const format = useFormat();
  const discovered = useGameStore(
    useShallow((s) =>
      ARCHETYPE_IDS.filter((id) => s.game.prestige.discoveredArchetypes.includes(id)),
    ),
  );
  const remaining = ARCHETYPE_IDS.length - discovered.length;

  return (
    <Card index={index}>
      <Text style={type.heading} accessibilityRole="header">
        {t('archetype.section')}
      </Text>
      <Text style={[type.muted, styles.hint]}>{t('archetype.sectionHint')}</Text>
      {ARCHETYPE_IDS.map((id) =>
        discovered.includes(id) ? (
          <View key={id} style={styles.item} accessible>
            <Text style={type.body}>{t(`archetype.${id}.name`)}</Text>
            <Text style={[type.muted, styles.bonus]}>
              {t(`archetype.${id}.bonus`, archetypeText(id, format))}
            </Text>
          </View>
        ) : (
          // Un solo nodo para el lector de pantalla: "???" leído en voz alta no dice nada.
          <View
            key={id}
            style={[styles.item, styles.locked]}
            accessible
            accessibilityLabel={t('archetype.lockedA11y')}
            accessibilityHint={t('archetype.lockedHint')}
          >
            <Text style={[type.body, styles.lockedText]}>{t('archetype.hidden')}</Text>
          </View>
        ),
      )}
      {remaining > 0 && (
        <Text style={[type.muted, styles.remaining]}>
          {t('archetype.remaining', { value: remaining })}
        </Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  hint: { marginBottom: spacing.sm },
  item: { paddingVertical: spacing.xs, minHeight: 32 },
  bonus: { color: colors.amount },
  locked: { opacity: 0.6 },
  lockedText: { color: colors.textMuted },
  remaining: { marginTop: spacing.sm, textAlign: 'center' },
});

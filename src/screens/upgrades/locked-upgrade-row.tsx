import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { D, UPGRADES, type Decimal, type UpgradeId } from '@/engine';
import { Card } from '@/components/card';
import { HighlightText, stripHighlight } from '@/components/highlight-text';
import { LOCK_ICON } from '@/components/lock-icon';
import { PixelIcon } from '@/components/pixel-icon';
import { effectText } from '@/screens/effect-text';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, spacing, type } from '@/theme';
import { unlockHint, type UnlockHint } from './unlock-hint';

type Format = (value: Decimal, rounding?: 'floor' | 'ceil') => string;

/** Texto de lo que falta, con el progreso. Switch exhaustivo: un tipo nuevo no compila. */
export function hintText(hint: UnlockHint, t: TFunction, format: Format): string {
  switch (hint.type) {
    case 'always':
      return t('upgrades.unlock.always');
    case 'resource':
      return t('upgrades.unlock.resource', {
        name: t(`resource.${hint.resource}`).toLocaleLowerCase(),
        current: format(hint.current, 'floor'),
        target: format(hint.target, 'ceil'),
      });
    case 'generator':
      return t('upgrades.unlock.generator', {
        name: t(`generator.${hint.generator}.name`),
        current: format(hint.current, 'floor'),
        target: format(hint.target, 'ceil'),
      });
    case 'project':
      return t('upgrades.unlock.project', { name: t(`project.${hint.project}.name`) });
    case 'permanent':
      return t('upgrades.unlock.permanent', { name: t(`permanent.${hint.upgrade}.name`) });
    case 'upgrade':
      return t('upgrades.unlock.upgrade', { name: t(`upgrade.${hint.upgrade}.name`) });
    case 'furthestEra':
      return t('upgrades.unlock.furthestEra', { era: t(`era.${hint.era}.name`) });
  }
}

/** Mejora todavía bloqueada: atenuada pero legible, con lo que falta para desbloquearla. */
export function LockedUpgradeRow({ id, index }: { id: UpgradeId; index: number }) {
  const { t } = useTranslation();
  const format = useFormat();
  const def = UPGRADES[id];
  // Selector con un string: solo vuelve a renderizar cuando cambia el texto del progreso.
  const hint = useGameStore((s) => hintText(unlockHint(s.game, def.unlock), t, format));
  const name = t(`upgrade.${id}.name`);
  const description = t(`upgrade.${id}.description`, effectText(def.effect, format));
  return (
    <Card index={index}>
      <View
        accessible
        accessibilityLabel={t('upgrades.lockedA11y', {
          name,
          description: stripHighlight(description),
          hint,
        })}
      >
        <View style={styles.title}>
          <PixelIcon grid={LOCK_ICON} color={colors.textMuted} size={18} testID={`lock-${id}`} />
          <Text style={[type.heading, styles.name, styles.dimTitle]}>{name}</Text>
        </View>
        <HighlightText text={description} style={type.muted} />
        <Text style={[type.muted, styles.hint]}>{hint}</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flexShrink: 1 },
  // Se atenúa solo el título (con el candado): una opacidad global bajaría la descripción a 3,4:1.
  dimTitle: { color: colors.textMuted },
  hint: { marginTop: spacing.sm, color: colors.text },
});

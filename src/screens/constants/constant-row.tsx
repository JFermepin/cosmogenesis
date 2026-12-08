import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import {
  CONSTANTS,
  CONSTANT_IDS,
  CONSTANT_LEVELS,
  D,
  constantEffects,
  constantUnlockStatus,
  type ConstantEffectView,
  type ConstantId,
} from '@/engine';
import { Card } from '@/components/card';
import { PixelButton } from '@/components/pixel-button';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing, type } from '@/theme';
import { signedLevel } from './level';

export function ConstantRow({ id, index = 0 }: { id: ConstantId; index?: number }) {
  const { t } = useTranslation();
  const format = useFormat();
  // La regla de orden y saldo vive en el engine; acá solo se elige qué mostrar.
  const status = useGameStore((s) => constantUnlockStatus(s.game, id));
  const active = useGameStore((s) => s.game.prestige.constants.active[id]);
  const pending = useGameStore((s) => s.game.prestige.constants.pending[id]);
  const unlock = useGameStore((s) => s.unlockConstant);
  const setPending = useGameStore((s) => s.setPendingConstant);
  const name = t(`constant.${id}.name`);

  if (status !== 'unlocked') {
    const position = CONSTANT_IDS.indexOf(id);
    const previous = position > 0 ? CONSTANT_IDS[position - 1] : undefined;
    const cost = format(D(CONSTANTS[id].unlockCost), 'ceil');
    const canUnlock = status === 'available';
    return (
      <Card index={index}>
        <Text style={type.heading}>{name}</Text>
        <Text style={type.muted}>{t(`constant.${id}.description`)}</Text>
        {status === 'needsPrevious' && previous !== undefined ? (
          <View style={[styles.lockedRow, styles.requiresPrevious]}>
            <LockIcon label={t('constants.lockedA11y')} />
            <Text style={styles.lockedHint}>
              {t('constants.requiresPrevious', { value: t(`constant.${previous}.name`) })}
            </Text>
          </View>
        ) : (
          <PixelButton
            ready={canUnlock}
            onPress={() => canUnlock && unlock(id)}
            label={t('constants.unlock', { value: cost })}
            accessibilityLabel={t('constants.unlockA11y', { name, value: cost })}
          />
        )}
      </Card>
    );
  }

  const effects = constantEffects(id, pending);
  const effectText = (e: ConstantEffectView) =>
    t(`constants.effect.${e.type}`, {
      targets: e.generators.map((g) => t(`generator.${g}.name`)).join(', '),
      // Los costos se muestran hacia arriba, como el resto de los costos de la app.
      value: format(e.factor, e.type === 'generatorCost' ? 'ceil' : 'floor'),
    });
  const atMin = pending <= CONSTANT_LEVELS.min;
  const atMax = pending >= CONSTANT_LEVELS.max;
  // En el límite no se despacha nada (tampoco desde la acción accesible).
  const step = (delta: number) => {
    if ((delta < 0 && atMin) || (delta > 0 && atMax)) return;
    setPending(id, pending + delta);
  };

  return (
    <Card index={index}>
      <View style={styles.header}>
        <Text style={[type.heading, styles.name]}>{name}</Text>
        <Text style={[type.muted, styles.active]}>
          {t('constants.activeLevel', { value: signedLevel(active) })}
        </Text>
      </View>
      <Text style={type.muted}>{t(`constant.${id}.description`)}</Text>
      <Text style={[type.muted, styles.nextLabel]}>{t('constants.nextLevel')}</Text>
      <View
        style={styles.stepper}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={t('constants.levelA11y', { name })}
        accessibilityValue={{ text: signedLevel(pending) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      >
        <StepButton
          glyph={'\u2212'}
          label={t('constants.decrease', { name })}
          disabled={atMin}
          onPress={() => step(-1)}
        />
        <Text style={[type.number, styles.level]}>{signedLevel(pending)}</Text>
        <StepButton
          glyph="+"
          label={t('constants.increase', { name })}
          disabled={atMax}
          onPress={() => step(1)}
        />
      </View>
      {effects.every((e) => e.neutral) ? (
        <Text style={[type.muted, styles.hint]}>{t('constants.neutral')}</Text>
      ) : (
        effects.map((e) => {
          const text = effectText(e);
          return (
            <Text
              key={`${e.type}:${e.generators.join(',')}`}
              style={[type.body, styles.effect, e.beneficial ? styles.good : styles.bad]}
              accessibilityLabel={t(
                e.beneficial ? 'constants.benefitA11y' : 'constants.drawbackA11y',
                { value: text },
              )}
            >
              {e.beneficial ? '\u2191 ' : '\u2193 '}
              {text}
            </Text>
          );
        })
      )}
    </Card>
  );
}

/** Candado: el mismo set de íconos que el botón de Ajustes (expo-symbols). */
function LockIcon({ label, color = colors.textMuted }: { label: string; color?: string }) {
  return (
    <SymbolView
      name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }}
      tintColor={color}
      size={16}
      accessibilityLabel={label}
    />
  );
}

/**
 * Botón − / + (glifos, no texto traducible). El `label` sirve al tocar con el dedo; con
 * TalkBack/VoiceOver el grupo `adjustable` que los contiene los cubre con increment/decrement.
 */
function StepButton({
  glyph,
  label,
  disabled,
  onPress,
}: {
  glyph: string;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.stepButton,
        disabled && styles.stepDisabled,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[type.button, styles.stepGlyph, disabled && styles.stepGlyphDisabled]}>
        {glyph}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  name: { flexShrink: 1 },
  active: { marginLeft: spacing.sm, fontVariant: ['tabular-nums'] },
  nextLabel: { marginTop: spacing.md, textAlign: 'center' },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    marginTop: spacing.xs,
  },
  stepButton: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDisabled: { opacity: 0.4 },
  stepGlyph: { fontSize: 24 },
  stepGlyphDisabled: { color: colors.textMuted },
  level: { minWidth: 40, textAlign: 'center', fontVariant: ['tabular-nums'] },
  effect: { marginTop: spacing.sm, fontVariant: ['tabular-nums'] },
  good: { color: colors.good },
  bad: { color: colors.bad },
  hint: { marginTop: spacing.md, textAlign: 'center' },
  lockedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  requiresPrevious: { marginTop: spacing.md },
  lockedHint: { ...type.muted, flexShrink: 1 },
  pressed: { opacity: 0.8 },
});

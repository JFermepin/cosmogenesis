import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { D, PHENOMENON, TIERED_UPGRADES, canBuyTier, phenomenonInterval } from '@/engine';
import { feedback } from '@/audio';
import { Card } from '@/components/card';
import { PixelButton } from '@/components/pixel-button';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, spacing, type } from '@/theme';

const FREQUENCY = TIERED_UPGRADES.phenomenonFrequency;

/** Frecuencia de fenómenos: mejora por niveles que acorta la espera entre un fenómeno y otro. */
export function FrequencyRow({ index = 0 }: { index?: number }) {
  const { t } = useTranslation();
  const format = useFormat();
  const level = useGameStore((s) => s.game.prestige.tieredLevels.phenomenonFrequency);
  const interval = useGameStore((s) => Math.round(phenomenonInterval(s.game)));
  const affordable = useGameStore((s) => canBuyTier(s.game, 'phenomenonFrequency'));
  const [kicks, setKicks] = useState({ ok: 0, nope: 0 });
  const name = t('tiered.phenomenonFrequency.name');
  const next = FREQUENCY.tiers[level];

  const onBuy = () => {
    // Se mira el estado actual: la fila puede tener un valor viejo.
    const bought = canBuyTier(useGameStore.getState().game, 'phenomenonFrequency');
    if (bought) {
      useGameStore.getState().buyTier('phenomenonFrequency');
      feedback.buy();
    } else {
      feedback.buyFailed();
    }
    setKicks((k) => (bought ? { ...k, ok: k.ok + 1 } : { ...k, nope: k.nope + 1 }));
  };

  return (
    <Card index={index} squash={kicks.ok}>
      <Text style={type.heading}>{name}</Text>
      <Text style={type.muted}>{t('tiered.phenomenonFrequency.description')}</Text>
      <Text style={[type.amount, styles.level]}>
        {t('constants.forge.level', { value: level, total: FREQUENCY.tiers.length })}
      </Text>
      <Text style={type.body}>{t('constants.frequency.interval', { value: interval })}</Text>
      {next === undefined ? (
        <Text style={[type.body, styles.max]}>{t('constants.forge.max')}</Text>
      ) : (
        <>
          <Text style={type.muted}>
            {t('constants.frequency.nextInterval', {
              value: Math.round(D(next.value).mul(PHENOMENON.intervalSeconds).toNumber()),
            })}
          </Text>
          <PixelButton
            ready={affordable}
            onPress={onBuy}
            flash={kicks.ok}
            nope={kicks.nope}
            label={t('constants.forge.buy', { value: format(D(next.cost), 'ceil') })}
            accessibilityLabel={t('constants.forge.buyA11y', {
              name,
              value: format(D(next.cost), 'ceil'),
            })}
          />
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  level: { marginTop: spacing.sm },
  max: { color: colors.accent, marginTop: spacing.md, textAlign: 'center' },
});

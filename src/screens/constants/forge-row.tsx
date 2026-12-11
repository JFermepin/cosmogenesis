import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { D, TIERED_UPGRADES, canBuyTier, tierValue } from '@/engine';
import { feedback } from '@/audio';
import { Card } from '@/components/card';
import { PixelButton } from '@/components/pixel-button';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, spacing, type } from '@/theme';

const FORGE = TIERED_UPGRADES.stellarForge;

/** La Forja estelar: mejora por niveles que sube el techo del multiplicador del toque con calor. */
export function ForgeRow({ index = 0 }: { index?: number }) {
  const { t } = useTranslation();
  const format = useFormat();
  const level = useGameStore((s) => s.game.prestige.tieredLevels.stellarForge);
  const ceiling = useGameStore((s) => format(tierValue(s.game, 'stellarForge', 1)));
  const affordable = useGameStore((s) => canBuyTier(s.game, 'stellarForge'));
  const [kicks, setKicks] = useState({ ok: 0, nope: 0 });
  const name = t('tiered.stellarForge.name');
  const next = FORGE.tiers[level];

  const onBuy = () => {
    // Se mira el estado actual: la fila puede tener un valor viejo.
    const bought = canBuyTier(useGameStore.getState().game, 'stellarForge');
    if (bought) {
      useGameStore.getState().buyTier('stellarForge');
      feedback.buy();
    } else {
      feedback.buyFailed();
    }
    setKicks((k) => (bought ? { ...k, ok: k.ok + 1 } : { ...k, nope: k.nope + 1 }));
  };

  return (
    <Card index={index} squash={kicks.ok}>
      <Text style={type.heading}>{name}</Text>
      <Text style={type.muted}>{t('tiered.stellarForge.description')}</Text>
      <Text style={[type.amount, styles.level]}>
        {t('constants.forge.level', { value: level, total: FORGE.tiers.length })}
      </Text>
      <Text style={type.body}>{t('constants.forge.ceiling', { value: ceiling })}</Text>
      {next === undefined ? (
        <Text style={[type.body, styles.max]}>{t('constants.forge.max')}</Text>
      ) : (
        <>
          <Text style={type.muted}>
            {t('constants.forge.nextCeiling', { value: format(D(next.value)) })}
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

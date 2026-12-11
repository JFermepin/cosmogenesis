import { StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { D, PERMANENT_UPGRADES, canBuyPermanentUpgrade, type PermanentUpgradeId } from '@/engine';
import { Card } from '@/components/card';
import { PixelButton } from '@/components/pixel-button';
import { useFormat } from '@/hooks/use-format';
import { effectText } from '@/screens/effect-text';
import { useGameStore } from '@/store/game-store';
import { colors, spacing, type } from '@/theme';

export function PermanentRow({ id, index = 0 }: { id: PermanentUpgradeId; index?: number }) {
  const { t } = useTranslation();
  const format = useFormat();
  const owned = useGameStore((s) => s.game.prestige.permanentUpgrades.includes(id));
  const affordable = useGameStore((s) => canBuyPermanentUpgrade(s.game, id));
  const buy = useGameStore((s) => s.buyPermanentUpgrade);
  const name = t(`permanent.${id}.name`);
  const cost = format(D(PERMANENT_UPGRADES[id].cost), 'ceil');

  return (
    <Card index={index}>
      <Text style={type.heading}>{name}</Text>
      <Text style={type.muted}>
        {t(`permanent.${id}.description`, effectText(PERMANENT_UPGRADES[id].effect, format))}
      </Text>
      {owned ? (
        <Text style={[type.body, styles.owned]}>{t('constants.permanentOwned')}</Text>
      ) : (
        <PixelButton
          ready={affordable}
          onPress={() => affordable && buy(id)}
          label={t('constants.permanentBuy', { value: cost })}
          accessibilityLabel={t('constants.permanentBuyA11y', { name, value: cost })}
        />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  owned: { color: colors.accent, marginTop: spacing.md, textAlign: 'center' },
});

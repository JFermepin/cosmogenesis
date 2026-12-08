import { Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { D, UPGRADES, canBuyUpgrade, type UpgradeId } from '@/engine';
import { Card } from '@/components/card';
import { PixelButton } from '@/components/pixel-button';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { type } from '@/theme';

export function UpgradeRow({ id, index }: { id: UpgradeId; index: number }) {
  const { t } = useTranslation();
  const format = useFormat();
  const def = UPGRADES[id];
  const affordable = useGameStore((s) => canBuyUpgrade(s.game, id));
  const buy = useGameStore((s) => s.buyUpgrade);
  const cost = format(D(def.cost.amount), 'ceil');
  const resource = t(`resource.${def.cost.resource}`);
  const name = t(`upgrade.${id}.name`);

  return (
    <Card index={index}>
      <Text style={type.heading}>{name}</Text>
      <Text style={type.muted}>{t(`upgrade.${id}.description`)}</Text>
      <PixelButton
        ready={affordable}
        onPress={() => affordable && buy(id)}
        label={t('upgrades.buy', { cost, resource })}
        accessibilityLabel={t('upgrades.buyA11y', { name, cost, resource })}
      />
    </Card>
  );
}

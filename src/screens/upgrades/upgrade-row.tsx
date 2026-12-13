import { useRef, useState, type ComponentRef } from 'react';
import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { D, UPGRADES, canBuyUpgrade, type UpgradeId } from '@/engine';
import { Card } from '@/components/card';
import { PixelButton } from '@/components/pixel-button';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { purchaseFx } from '@/visuals/fx/purchase-fx';
import { measureBuyOrigin } from '@/visuals/fx/buy-origin';
import { effectText } from '@/screens/effect-text';
import { type } from '@/theme';
import { useTutorialAnchor } from '@/tutorial/use-tutorial-anchor';

export function UpgradeRow({ id, index }: { id: UpgradeId; index: number }) {
  const { t } = useTranslation();
  const format = useFormat();
  const def = UPGRADES[id];
  const affordable = useGameStore((s) => canBuyUpgrade(s.game, id));
  const buttonRef = useRef<ComponentRef<typeof View>>(null);
  const { onLayout } = useTutorialAnchor(
    id === 'strongerFluctuations' ? 'buy:strongerFluctuations' : null,
    buttonRef,
  );
  const [kicks, setKicks] = useState({ ok: 0, nope: 0 });
  const cost = format(D(def.cost.amount), 'ceil');
  const resource = t(`resource.${def.cost.resource}`);
  const name = t(`upgrade.${id}.name`);

  const onBuy = () => {
    // `from`: centro del botón, o del cosmos si no se pudo medir.
    measureBuyOrigin(buttonRef.current, (from) => {
      const bought = purchaseFx.buyUpgrade(id, from);
      setKicks((k) => (bought ? { ...k, ok: k.ok + 1 } : { ...k, nope: k.nope + 1 }));
    });
  };

  return (
    <Card index={index} squash={kicks.ok}>
      <Text style={type.heading}>{name}</Text>
      <Text style={type.muted}>
        {t(`upgrade.${id}.description`, effectText(def.effect, format))}
      </Text>
      <View ref={buttonRef} collapsable={false} onLayout={onLayout}>
        <PixelButton
          ready={affordable}
          onPress={onBuy}
          flash={kicks.ok}
          nope={kicks.nope}
          label={t('upgrades.buy', { cost, resource })}
          accessibilityLabel={t('upgrades.buyA11y', { name, cost, resource })}
        />
      </View>
    </Card>
  );
}

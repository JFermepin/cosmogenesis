import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { D, UPGRADES, canBuyUpgrade, type UpgradeId } from '@/engine';
import { Card } from '@/components/card';
import { CHECK_ICON } from '@/components/check-icon';
import { PixelButton } from '@/components/pixel-button';
import { PixelIcon } from '@/components/pixel-icon';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { purchaseFx } from '@/visuals/fx/purchase-fx';
import { measureBuyOrigin } from '@/visuals/fx/buy-origin';
import { effectText } from '@/screens/effect-text';
import { upgradeNow } from '@/screens/upgrade-now';
import { colors, spacing, type } from '@/theme';
import { useTutorialAnchor } from '@/tutorial/use-tutorial-anchor';

/**
 * Mejora desbloqueada. Al comprarla la tarjeta queda en su lugar, marcada en verde, con
 * "Ya adquirida" donde estaba el botón y, si su efecto cambia con la partida, lo que da ahora.
 */
export function UpgradeRow({ id, index }: { id: UpgradeId; index: number }) {
  const { t } = useTranslation();
  const format = useFormat();
  const def = UPGRADES[id];
  const bought = useGameStore((s) => s.game.upgrades.includes(id));
  // Lo que da ahora, ya como texto: la tarjeta se redibuja solo si cambia lo que se lee.
  const now = useGameStore((s) => (bought ? upgradeNow(s.game, id, t, format) : ''));
  const affordable = useGameStore((s) => canBuyUpgrade(s.game, id));
  const buttonRef = useRef<ComponentRef<typeof View>>(null);
  const { onLayout } = useTutorialAnchor(
    id === 'vacuumResonance' && !bought ? 'buy:vacuumResonance' : null,
    buttonRef,
  );
  const [kicks, setKicks] = useState({ ok: 0, nope: 0 });
  const cost = format(D(def.cost.amount), 'ceil');
  const resource = t(`resource.${def.cost.resource}`);
  const name = t(`upgrade.${id}.name`);
  const description = t(`upgrade.${id}.description`, effectText(def.effect, format));

  const onBuy = () => {
    // `from`: centro del botón, o del cosmos si no se pudo medir.
    measureBuyOrigin(buttonRef.current, (from) => {
      const done = purchaseFx.buyUpgrade(id, from);
      setKicks((k) => (done ? { ...k, ok: k.ok + 1 } : { ...k, nope: k.nope + 1 }));
    });
  };

  return (
    <Card
      index={index}
      squash={kicks.ok}
      borderColor={bought ? colors.good : undefined}
      style={bought && styles.boughtCard}
    >
      <View
        accessible={bought}
        accessibilityLabel={
          !bought
            ? undefined
            : now === ''
              ? t('upgrades.boughtA11y', { name, description })
              : t('upgrades.boughtNowA11y', { name, description, now })
        }
      >
        <Text style={type.heading}>{name}</Text>
        <Text style={type.muted}>{description}</Text>
        {bought ? (
          <View style={styles.bought}>
            <PixelIcon grid={CHECK_ICON} color={colors.good} size={18} testID={`check-${id}`} />
            <View>
              <Text style={[type.heading, styles.boughtTag]}>{t('upgrades.bought')}</Text>
              {now !== '' && <Text style={[type.body, styles.boughtNow]}>{now}</Text>}
            </View>
          </View>
        ) : (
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
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  boughtCard: { boxShadow: `0px 4px 0px ${colors.good}` },
  // Mismo espacio que el botón (margen superior y 48 dp): la tarjeta no salta al comprarla.
  bought: {
    marginTop: spacing.sm,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  boughtTag: { color: colors.good },
  boughtNow: { color: colors.number, textAlign: 'center' },
});

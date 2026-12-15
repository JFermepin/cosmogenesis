import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  D,
  GENERATORS,
  bulkCost,
  canBuyGeneratorMany,
  hasAutobuy,
  maxAffordable,
  productionPerSecond,
  type GameState,
  type GeneratorId,
} from '@/engine';
import { Card } from '@/components/card';
import { PixelButton } from '@/components/pixel-button';
import { useFormat } from '@/hooks/use-format';
import { useBuyAmount } from '@/hooks/use-buy-amount';
import { useGameStore } from '@/store/game-store';
import type { BuyAmount } from '@/store/ui-store';
import { colors, spacing, type } from '@/theme';
import { useTutorialAnchor } from '@/tutorial/use-tutorial-anchor';
import { SPRINGS } from '@/visuals/fx/motion';
import { purchaseFx } from '@/visuals/fx/purchase-fx';
import { measureBuyOrigin } from '@/visuals/fx/buy-origin';
import { ThresholdProgress } from './threshold-progress';

/** Unidades que compra el botón ahora: con ×máx, las que alcancen (al menos 1, para mostrar el costo). */
function unitsFor(game: GameState, id: GeneratorId, amount: BuyAmount): number {
  return amount === 'max' ? Math.max(1, maxAffordable(game, id)) : amount;
}

export function GeneratorRow({ id, index }: { id: GeneratorId; index: number }) {
  const { t } = useTranslation();
  const format = useFormat();
  const def = GENERATORS[id];
  const owned = useGameStore((s) => format(s.game.generators[id]));
  const rate = useGameStore((s) => format(productionPerSecond(s.game, id)));
  const { amount } = useBuyAmount();
  // Selectores de valores simples: un objeto nuevo en cada lectura rompería el store. `maxAffordable`
  // corre una sola vez por cambio (en `units`); el costo y el saldo salen de ese valor, que en el
  // mismo render ya es el nuevo, así que no queda un costo desfasado en pantalla.
  const units = useGameStore((s) => unitsFor(s.game, id, amount));
  const cost = useGameStore((s) => format(bulkCost(s.game, id, units), 'ceil'));
  const affordable = useGameStore((s) => canBuyGeneratorMany(s.game, id, units));
  // Autocompra prendida en la era del generador: no hay botón, la era compra sola.
  const auto = useGameStore(
    (s) => hasAutobuy(s.game, def.era) && !s.game.prestige.autobuyOff.includes(def.era),
  );
  const buttonRef = useRef<ComponentRef<typeof View>>(null);
  const { onLayout } = useTutorialAnchor(
    id === 'fluctuation' && !auto ? 'buy:fluctuation' : null,
    buttonRef,
  );
  const [kicks, setKicks] = useState({ ok: 0, nope: 0 });
  const name = t(`generator.${id}.name`);
  const resource = t(`resource.${def.cost.resource}`);

  const onBuy = () => {
    // `from`: centro del botón, o del cosmos si no se pudo medir.
    measureBuyOrigin(buttonRef.current, (from) => {
      const bought = purchaseFx.buyGenerator(id, from, (spent) => format(spent, 'ceil'), amount);
      setKicks((k) => (bought ? { ...k, ok: k.ok + 1 } : { ...k, nope: k.nope + 1 }));
    });
  };

  return (
    <Card index={index} squash={kicks.ok}>
      <View style={styles.header}>
        <Text style={[type.heading, styles.name]}>{name}</Text>
        <OwnedCount text={t('generators.owned', { value: owned })} jump={kicks.ok} />
      </View>
      <Text style={type.muted}>{t(`generator.${id}.description`)}</Text>
      <Text style={[type.body, styles.rate]}>
        {t('generators.rate', { value: rate, resource: t(`resource.${def.produces.resource}`) })}
      </Text>
      <ThresholdProgress id={id} />
      {auto ? (
        <View
          style={styles.auto}
          accessible
          accessibilityLabel={t('generators.autoA11y', { name })}
        >
          <Text style={[type.heading, styles.autoTag]}>{t('generators.auto')}</Text>
          <Text style={[type.muted, styles.autoNote]}>{t('generators.autoNote')}</Text>
        </View>
      ) : (
        /* collapsable={false}: en Android hace falta para que measureInWindow mida la vista. */
        <View ref={buttonRef} collapsable={false} onLayout={onLayout}>
          <PixelButton
            ready={affordable}
            onPress={onBuy}
            flash={kicks.ok}
            nope={kicks.nope}
            label={
              units === 1
                ? t('generators.buy', { cost, resource })
                : t('generators.buyMany', { amount: format(D(units)), cost, resource })
            }
            accessibilityLabel={
              units === 1
                ? t('generators.buyA11y', { name, cost, resource })
                : t('generators.buyManyA11y', { amount: format(D(units)), name, cost, resource })
            }
          />
        </View>
      )}
    </Card>
  );
}

/** La cantidad ("x19") salta al comprar. */
function OwnedCount({ text, jump }: { text: string; jump: number }) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const tilt = useSharedValue(0);
  const last = useRef(jump);
  useEffect(() => {
    if (jump === last.current) return;
    last.current = jump;
    if (reduceMotion) return;
    scale.set(withSequence(withTiming(1.8, { duration: 0 }), withSpring(1, SPRINGS.bouncy)));
    tilt.set(withSequence(withTiming(-8, { duration: 0 }), withSpring(0, SPRINGS.bouncy)));
  }, [jump, reduceMotion, scale, tilt]);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }, { rotate: `${tilt.get()}deg` }],
  }));
  return <Animated.Text style={[type.amount, style]}>{text}</Animated.Text>;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  name: { flexShrink: 1, marginRight: spacing.sm },
  rate: { marginTop: spacing.xs },
  // Misma altura mínima que el botón de compra (48 dp): la tarjeta no salta al prender o apagar.
  // Mismo espacio que el botón de compra: su margen superior (spacing.sm) y su altura mínima (48 dp).
  auto: {
    marginTop: spacing.sm,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  autoTag: { color: colors.accent },
  autoNote: { flexShrink: 1 },
});

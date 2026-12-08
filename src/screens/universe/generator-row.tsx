import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  GENERATORS,
  canBuyGenerator,
  generatorCost,
  productionPerSecond,
  type GeneratorId,
} from '@/engine';
import { Card } from '@/components/card';
import { PixelButton } from '@/components/pixel-button';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { spacing, type } from '@/theme';

export function GeneratorRow({ id, index }: { id: GeneratorId; index: number }) {
  const { t } = useTranslation();
  const format = useFormat();
  const def = GENERATORS[id];
  const owned = useGameStore((s) => format(s.game.generators[id]));
  const rate = useGameStore((s) => format(productionPerSecond(s.game, id)));
  const cost = useGameStore((s) => format(generatorCost(s.game, id), 'ceil'));
  const affordable = useGameStore((s) => canBuyGenerator(s.game, id));
  const buy = useGameStore((s) => s.buyGenerator);
  const name = t(`generator.${id}.name`);
  const resource = t(`resource.${def.cost.resource}`);

  return (
    <Card index={index}>
      <View style={styles.header}>
        <Text style={[type.heading, styles.name]}>{name}</Text>
        <Text style={type.amount}>{t('generators.owned', { value: owned })}</Text>
      </View>
      <Text style={type.muted}>{t(`generator.${id}.description`)}</Text>
      <Text style={[type.body, styles.rate]}>
        {t('generators.rate', { value: rate, resource: t(`resource.${def.produces.resource}`) })}
      </Text>
      <PixelButton
        ready={affordable}
        // Sin saldo no hace nada todavía; la tarea 7 suma el temblor y el sonido.
        onPress={() => affordable && buy(id)}
        label={t('generators.buy', { cost, resource })}
        accessibilityLabel={t('generators.buyA11y', { name, cost, resource })}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  name: { flexShrink: 1, marginRight: spacing.sm },
  rate: { marginTop: spacing.xs },
});

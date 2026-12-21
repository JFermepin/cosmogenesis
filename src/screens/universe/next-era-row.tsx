import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  D,
  ERAS,
  ERA_IDS,
  canBuyEra,
  isEraLocked,
  missingGateUpgrades,
  nextEra,
  type UpgradeId,
} from '@/engine';
import { feedback } from '@/audio';
import { Card } from '@/components/card';
import { LOCK_ICON } from '@/components/lock-icon';
import { PixelButton } from '@/components/pixel-button';
import { PixelIcon } from '@/components/pixel-icon';
import { useFormat } from '@/hooks/use-format';
import { useSelectedEra } from '@/hooks/use-selected-era';
import { useGameStore } from '@/store/game-store';
import { colors, spacing, type } from '@/theme';
import { newestEra } from '@/visuals/cosmos-stage';

/** Ícono de la era siguiente: un destello (11 × 11). */
const NEXT_ERA_ICON = [
  '.....#.....',
  '.....#.....',
  '....###....',
  '..#######..',
  '...#####...',
  '#.#######.#',
  '...#####...',
  '..#######..',
  '....###....',
  '.....#.....',
  '.....#.....',
] as const;

/**
 * La card de la era siguiente, al final de la lista de la última era desbloqueada: dice cuándo
 * ocurrió en el universo real, cuánto cuesta abrirla y la compra. No se muestra sin era por
 * abrir ni mirando una era anterior. Si además pide una mejora permanente que falta, o faltan
 * mejoras obligatorias de la era de ahora, en vez del botón hay un candado y qué falta.
 */
export function NextEraRow({ index }: { index: number }) {
  const { t } = useTranslation();
  const format = useFormat();
  const selected = useSelectedEra();
  const newest = useGameStore((s) => newestEra(s.game));
  const next = useGameStore((s) => nextEra(s.game));
  const affordable = useGameStore((s) => next !== null && canBuyEra(s.game, next));
  const locked = useGameStore((s) => next !== null && isEraLocked(s.game, next));
  // Los ids unidos en un string: un array nuevo en cada render dispara renders infinitos.
  const missingIds = useGameStore((s) =>
    next === null ? '' : missingGateUpgrades(s.game, ERA_IDS[ERA_IDS.indexOf(next) - 1]).join(','),
  );
  const [kicks, setKicks] = useState({ ok: 0, nope: 0 });
  const cost = next === null ? null : ERAS[next].cost;
  if (next === null || cost === null || selected !== newest) return null;

  const name = t(`era.${next}.name`);
  const time = t(`era.${next}.time`);
  const amount = format(D(cost.amount), 'ceil');
  const resource = t(`resource.${cost.resource}`);

  const { unlock } = ERAS[next];
  const missing = missingIds === '' ? [] : missingIds.split(',');
  const need =
    locked && unlock?.type === 'permanentOwned'
      ? t('nextEra.locked', { upgrade: t(`permanent.${unlock.upgrade}.name`) })
      : missing.length > 0
        ? t('nextEra.missing', {
            list: missing.map((id) => t(`upgrade.${id as UpgradeId}.name`)).join(', '),
          })
        : null;
  if (need !== null) {
    const costText = t('nextEra.buy', { cost: amount, resource });
    return (
      <Card index={index} borderColor={colors.accent}>
        <View
          accessible
          accessibilityLabel={`${t('nextEra.lockedA11y', { name })} ${need} ${costText}`}
        >
          <View style={styles.header}>
            <PixelIcon grid={LOCK_ICON} color={colors.accent} size={18} />
            <Text style={[type.muted, styles.kicker]} numberOfLines={1}>
              {t('nextEra.kicker')}
            </Text>
          </View>
          <Text style={type.heading}>{name}</Text>
          <Text style={type.muted}>{time}</Text>
          <Text style={[type.body, styles.need]}>{need}</Text>
          <Text style={type.muted}>{costText}</Text>
        </View>
      </Card>
    );
  }

  const onBuy = () => {
    const bought = canBuyEra(useGameStore.getState().game, next);
    if (bought) {
      useGameStore.getState().buyEra(next);
      feedback.buy();
    } else {
      feedback.buyFailed();
    }
    setKicks((k) => (bought ? { ...k, ok: k.ok + 1 } : { ...k, nope: k.nope + 1 }));
  };

  return (
    <Card index={index} squash={kicks.ok} borderColor={colors.accent}>
      <View style={styles.header}>
        <PixelIcon grid={NEXT_ERA_ICON} color={colors.accent} size={22} />
        <Text style={[type.muted, styles.kicker]} numberOfLines={1}>
          {t('nextEra.kicker')}
        </Text>
      </View>
      <Text style={type.heading}>{name}</Text>
      <Text style={type.muted}>{time}</Text>
      <PixelButton
        ready={affordable}
        onPress={onBuy}
        flash={kicks.ok}
        nope={kicks.nope}
        label={t('nextEra.buy', { cost: amount, resource })}
        accessibilityLabel={t('nextEra.buyA11y', { name, time, cost: amount, resource })}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  kicker: { color: colors.accent },
  need: { marginTop: spacing.sm },
});

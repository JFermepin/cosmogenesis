import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  FINAL_PROJECT,
  PROJECTS,
  canBuyProject,
  missingGateUpgrades,
  projectCost,
  type ProjectId,
  type UpgradeId,
} from '@/engine';
import { Card } from '@/components/card';
import { LOCK_ICON } from '@/components/lock-icon';
import { PixelButton } from '@/components/pixel-button';
import { PixelIcon } from '@/components/pixel-icon';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { purchaseFx } from '@/visuals/fx/purchase-fx';
import { measureBuyOrigin } from '@/visuals/fx/buy-origin';
import { colors, spacing, type } from '@/theme';

export function ProjectRow({ id, index }: { id: ProjectId; index: number }) {
  const { t } = useTranslation();
  const format = useFormat();
  const def = PROJECTS[id];
  const owned = useGameStore((s) => s.game.projects.includes(id));
  const affordable = useGameStore((s) => canBuyProject(s.game, id));
  // Los ids unidos en un string: un array nuevo en cada render dispara renders infinitos.
  const missingIds = useGameStore((s) =>
    id === FINAL_PROJECT ? missingGateUpgrades(s.game, def.era).join(',') : '',
  );
  const buttonRef = useRef<ComponentRef<typeof View>>(null);
  const [kicks, setKicks] = useState({ ok: 0, nope: 0 });
  // El costo real: el arquetipo activo puede abaratarlo.
  const cost = useGameStore((s) => format(projectCost(s.game, id), 'ceil'));
  const name = t(`project.${id}.name`);
  const resource = t(`resource.${def.cost.resource}`);

  const missing = missingIds === '' ? [] : missingIds.split(',');

  const onBuy = () => {
    // `from`: centro del botón, o del cosmos si no se pudo medir.
    measureBuyOrigin(buttonRef.current, (from) => {
      const bought = purchaseFx.buyProject(id, from, (spent) => format(spent, 'ceil'));
      setKicks((k) => (bought ? { ...k, ok: k.ok + 1 } : { ...k, nope: k.nope + 1 }));
    });
  };

  return (
    <Card index={index} squash={kicks.ok} borderColor={colors.number}>
      <Text style={type.heading}>{name}</Text>
      <Text style={type.muted}>{t(`project.${id}.description`)}</Text>
      {owned ? (
        <Text style={[type.number, { marginTop: spacing.md, textAlign: 'center' }]}>
          {t('projects.completed')}
        </Text>
      ) : missing.length > 0 ? (
        <View style={styles.missing}>
          <PixelIcon testID="project-lock-icon" grid={LOCK_ICON} color={colors.accent} size={18} />
          <Text style={[type.body, styles.missingText]}>
            {t('projects.missing', {
              list: missing.map((m) => t(`upgrade.${m as UpgradeId}.name`)).join(', '),
            })}
          </Text>
        </View>
      ) : (
        <View ref={buttonRef} collapsable={false}>
          <PixelButton
            ready={affordable}
            onPress={onBuy}
            flash={kicks.ok}
            nope={kicks.nope}
            label={t('projects.buy', { cost, resource })}
            accessibilityLabel={t('projects.buyA11y', { name, cost, resource })}
          />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  missing: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md },
  missingText: { flex: 1 },
});

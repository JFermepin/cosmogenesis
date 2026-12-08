import { useRef, useState, type ComponentRef } from 'react';
import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { D, PROJECTS, canBuyProject, type ProjectId } from '@/engine';
import { Card } from '@/components/card';
import { PixelButton } from '@/components/pixel-button';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { purchaseFx } from '@/visuals/fx/purchase-fx';
import { windowToCanvas } from '@/visuals/layout-registry';
import { colors, spacing, type } from '@/theme';

export function ProjectRow({ id, index }: { id: ProjectId; index: number }) {
  const { t } = useTranslation();
  const format = useFormat();
  const def = PROJECTS[id];
  const owned = useGameStore((s) => s.game.projects.includes(id));
  const affordable = useGameStore((s) => canBuyProject(s.game, id));
  const buttonRef = useRef<ComponentRef<typeof View>>(null);
  const [kicks, setKicks] = useState({ ok: 0, nope: 0 });
  const name = t(`project.${id}.name`);
  const cost = format(D(def.cost.amount), 'ceil');
  const resource = t(`resource.${def.cost.resource}`);

  const onBuy = () => {
    // `from` es el centro del botón: de ahí sale el proyectil.
    buttonRef.current?.measureInWindow((x, y, w, h) => {
      const bought = purchaseFx.buyProject(id, windowToCanvas(x + w / 2, y + h / 2));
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

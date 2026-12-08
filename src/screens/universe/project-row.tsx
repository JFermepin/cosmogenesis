import { Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { D, PROJECTS, canBuyProject, type ProjectId } from '@/engine';
import { Card } from '@/components/card';
import { PixelButton } from '@/components/pixel-button';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, spacing, type } from '@/theme';

export function ProjectRow({ id, index }: { id: ProjectId; index: number }) {
  const { t } = useTranslation();
  const format = useFormat();
  const def = PROJECTS[id];
  const owned = useGameStore((s) => s.game.projects.includes(id));
  const affordable = useGameStore((s) => canBuyProject(s.game, id));
  const buy = useGameStore((s) => s.buyProject);
  const name = t(`project.${id}.name`);
  const cost = format(D(def.cost.amount), 'ceil');
  const resource = t(`resource.${def.cost.resource}`);

  return (
    <Card index={index} borderColor={colors.number}>
      <Text style={type.heading}>{name}</Text>
      <Text style={type.muted}>{t(`project.${id}.description`)}</Text>
      {owned ? (
        <Text style={[type.number, { marginTop: spacing.md, textAlign: 'center' }]}>
          {t('projects.completed')}
        </Text>
      ) : (
        <PixelButton
          ready={affordable}
          onPress={() => affordable && buy(id)}
          label={t('projects.buy', { cost, resource })}
          accessibilityLabel={t('projects.buyA11y', { name, cost, resource })}
        />
      )}
    </Card>
  );
}

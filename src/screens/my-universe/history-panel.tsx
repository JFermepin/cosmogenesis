import { memo, useCallback, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { D, type EraId, type GameState } from '@/engine';
import { useFormat } from '@/hooks/use-format';
import type { TimelineKey } from '@/screens/timeline/timeline-model';
import { colors, spacing, type } from '@/theme';
import { formatNumber } from '@/utils/format-number';
import { Box } from './facts-panel';
import { eraHistory, universeList, type UniverseGoal } from './model';
import { useUniverseData } from './source';
import { UniverseRow } from './universe-row';

/** Cuántos universos cerrados se ven sin abrir la lista. */
const RECENT = 3;
/** Un segundo toque dentro de este tiempo (ms) no abre otra lista encima. */
const PUSH_GUARD_MS = 800;

/** El avance de una meta en porcentaje, con un decimal. */
function percent(goal: Extract<UniverseGoal, { kind: 'cost' }>): number {
  const ratio = goal.current.div(goal.target).max(D(0)).min(D(1)).toNumber();
  return Math.floor(ratio * 1000) / 10;
}

/** Lo que se ve de una era, como texto: un tick que no lo cambia no vuelve a dibujar la tarjeta. */
function eraKey(game: GameState, era: EraId): string {
  const { opened, generators, upgrades, goal, caught, journal } = eraHistory(game, era);
  const goalKey =
    goal === null
      ? ''
      : goal.kind === 'cost'
        ? [
            goal.to,
            formatNumber(goal.current, '.', 'floor'),
            formatNumber(goal.target, '.', 'ceil'),
            percent(goal),
          ]
        : goal.kind === 'locked'
          ? goal.upgrade
          : goal.upgrades;
  return [
    opened,
    formatNumber(generators, '.', 'floor'),
    upgrades.got,
    goalKey,
    caught,
    journal.got,
  ].join('|');
}

/** El historial solo cambia con un crunch. */
function universesKey(game: GameState): string {
  const { crunches, history } = game.prestige;
  return `${crunches}|${history.length}|${history[history.length - 1]?.number}`;
}

function Line({ label, value }: { label: string; value: string | number }) {
  return (
    <View accessible style={styles.line}>
      <Text style={[type.muted, styles.label]}>{label}</Text>
      <Text style={[type.muted, styles.value]}>{value}</Text>
    </View>
  );
}

function Goal({ goal }: { goal: UniverseGoal }) {
  const { t } = useTranslation();
  const format = useFormat();
  let text: string;
  if (goal.kind === 'locked') {
    text = t('nextEra.locked', { upgrade: t(`permanent.${goal.upgrade}.name`) });
  } else if (goal.kind === 'missing') {
    const list = goal.upgrades.map((id) => t(`upgrade.${id}.name`)).join(', ');
    text = t('nextEra.missing', { list });
  } else {
    text = t(goal.to === 'era' ? 'timeline.next' : 'myUniverse.finalGoal', {
      target: format(goal.target, 'ceil'),
      resource: t(`resource.${goal.resource}`),
      current: format(goal.current, 'floor'),
    });
  }
  return (
    <View style={styles.goal}>
      <Text style={type.muted}>{text}</Text>
      {goal.kind === 'cost' && (
        <View style={styles.track}>
          <View
            testID="my-universe-progress"
            style={[styles.fill, { width: `${percent(goal)}%` }]}
          />
        </View>
      )}
    </View>
  );
}

function EraStory({ era }: { era: EraId }) {
  const { t } = useTranslation();
  const format = useFormat();
  const keyOf = useCallback((game: GameState) => eraKey(game, era), [era]);
  const read = useCallback((game: GameState) => eraHistory(game, era), [era]);
  const history = useUniverseData(keyOf, read);
  const ofTotal = ({ got, total }: { got: number; total: number }) =>
    t('myUniverse.ofTotal', { got, total });
  return (
    <>
      <Box title={t('myUniverse.thisUniverse')}>
        {history.opened ? (
          <>
            <Line label={t('myUniverse.generators')} value={format(history.generators, 'floor')} />
            <Line label={t('myUniverse.upgrades')} value={ofTotal(history.upgrades)} />
            {history.goal !== null && <Goal goal={history.goal} />}
          </>
        ) : (
          <Text style={type.muted}>{t('myUniverse.notReached')}</Text>
        )}
      </Box>
      <Box title={t('myUniverse.allUniverses')}>
        <Line label={t(`myUniverse.caught.${era}`)} value={history.caught} />
        <Line label={t('myUniverse.journal')} value={ofTotal(history.journal)} />
      </Box>
    </>
  );
}

function Universes() {
  const { t } = useTranslation();
  const { current, closed, unrecorded } = useUniverseData(universesKey, universeList);
  const lastPush = useRef(0);
  const seeAll = () => {
    const now = Date.now();
    if (now - lastPush.current < PUSH_GUARD_MS) return;
    lastPush.current = now;
    router.push('/my-universe/all');
  };
  const first = current.number === 1;
  return (
    <Box title={t('myUniverse.yourUniverses')}>
      {first && <Text style={type.muted}>{t('myUniverse.firstUniverse')}</Text>}
      {!first && closed.length === 0 && (
        <Text style={type.muted}>{t('myUniverse.unrecorded', { n: unrecorded })}</Text>
      )}
      {closed.slice(0, RECENT).map((item) => (
        <UniverseRow key={item.number} item={item} />
      ))}
      {!first && (
        <Pressable accessibilityRole="button" onPress={seeAll} style={styles.all}>
          <Text style={[type.body, styles.allText]}>{t('myUniverse.seeAll')}</Text>
        </Pressable>
      )}
    </Box>
  );
}

/** "Tu historia": lo del jugador en la era de la página; en el Big Bang, sus universos. */
export const HistoryPanel = memo(function HistoryPanel({ page }: { page: TimelineKey }) {
  return page === 'bigBang' ? <Universes /> : <EraStory era={page} />;
});

const styles = StyleSheet.create({
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  label: { flexShrink: 1 },
  value: { color: colors.amount },
  goal: { marginTop: spacing.xs },
  track: {
    height: 6,
    marginTop: spacing.sm,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: colors.surfaceAlt,
  },
  fill: { height: '100%', backgroundColor: colors.accent },
  all: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  allText: { color: colors.number },
});

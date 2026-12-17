import { useState, type ReactNode } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/react/shallow';
import {
  D,
  ERAS,
  UPGRADES,
  UPGRADE_IDS,
  mergeStatus,
  orbitStatus,
  pressureStatus,
  selfCopyStatus,
  type OrbitSide,
  type UpgradeEffect,
  type UpgradeId,
} from '@/engine';
import { feedback } from '@/audio';
import { Card } from '@/components/card';
import { PixelButton } from '@/components/pixel-button';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing, type } from '@/theme';

type Mechanic = 'merge' | 'orbit' | 'pressure' | 'selfCopy';
type EffectOf<T extends Mechanic> = Extract<UpgradeEffect, { type: T }>;
interface CardProps<T extends Mechanic> {
  id: UpgradeId;
  effect: EffectOf<T>;
  index: number;
}

/** Las mejoras que traen una mecánica, la era más nueva primero. */
const MECHANIC_UPGRADES = UPGRADE_IDS.filter((id) =>
  ['merge', 'orbit', 'pressure', 'selfCopy'].includes(UPGRADES[id].effect.type),
).sort((a, b) => ERAS[UPGRADES[b].era].order - ERAS[UPGRADES[a].era].order);

/**
 * Una tarjeta por mecánica comprada, arriba de los generadores y en cualquier era: son acciones de
 * todo el universo. Sus contadores no se anuncian; el resultado de cada acción, una vez.
 */
export function MechanicCards() {
  const owned = useGameStore(
    useShallow((s) => MECHANIC_UPGRADES.filter((id) => s.game.upgrades.includes(id))),
  );
  return owned.map((id, index) => {
    const { effect } = UPGRADES[id];
    switch (effect.type) {
      case 'merge':
        return <MergeCard key={id} id={id} effect={effect} index={index} />;
      case 'orbit':
        return <OrbitCard key={id} id={id} effect={effect} index={index} />;
      case 'pressure':
        return <PressureCard key={id} id={id} effect={effect} index={index} />;
      case 'selfCopy':
        return <SelfCopyCard key={id} id={id} effect={effect} index={index} />;
      default:
        return null;
    }
  });
}

/** Corre una acción del store y avisa si cambió algo. */
function acted(action: () => void): boolean {
  const before = useGameStore.getState().game;
  action();
  return useGameStore.getState().game !== before;
}

function useKicks() {
  const [kicks, setKicks] = useState({ ok: 0, nope: 0 });
  const kick = (ok: boolean) =>
    setKicks((k) => (ok ? { ...k, ok: k.ok + 1 } : { ...k, nope: k.nope + 1 }));
  return [kicks, kick] as const;
}

function Shell({
  id,
  index,
  squash,
  children,
}: {
  id: UpgradeId;
  index: number;
  squash?: number;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <Card index={index} squash={squash} borderColor={colors.amount}>
      <Text style={type.heading}>{t(`upgrade.${id}.name`)}</Text>
      {children}
    </Card>
  );
}

/** Barra de avance de 0 a 1. El número ya está escrito al lado: no se anuncia. */
function Meter({ fraction }: { fraction: number }) {
  return (
    <View
      style={styles.track}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={[styles.fill, { width: `${fraction * 100}%` }]} />
    </View>
  );
}

function MergeCard({ id, effect, index }: CardProps<'merge'>) {
  const { t } = useTranslation();
  const format = useFormat();
  const [kicks, kick] = useKicks();
  const v = useGameStore(
    useShallow((s) => {
      const m = mergeStatus(s.game);
      return (
        m && {
          ready: m.ready,
          owned: format(m.owned),
          needed: format(D(m.needed)),
          amount: format(m.sacrificed),
          now: format(D(m.multiplier)),
        }
      );
    }),
  );
  if (v === null) return null;
  const bonus = format(D(effect.bonus).mul(100));
  const missing = t('mechanic.merge.missing', { owned: v.owned, needed: v.needed });

  const onPress = () => {
    // Se mira el estado actual al tocar, no el del render.
    const before = mergeStatus(useGameStore.getState().game);
    const ok = before !== null && acted(useGameStore.getState().mergeGenerators);
    kick(ok);
    if (!ok) return feedback.buyFailed();
    feedback.mechanic();
    AccessibilityInfo.announceForAccessibility(
      t('mechanic.merge.done', {
        amount: format(before.sacrificed),
        value: format(D(before.nextMultiplier)),
      }),
    );
  };

  return (
    <Shell id={id} index={index} squash={kicks.ok}>
      <Text style={type.amount}>{t('mechanic.merge.now', { value: v.now })}</Text>
      <Text style={type.muted}>{t('mechanic.merge.hint', { value: bonus })}</Text>
      <PixelButton
        ready={v.ready}
        onPress={onPress}
        flash={kicks.ok}
        nope={kicks.nope}
        label={v.ready ? t('mechanic.merge.action', { amount: v.amount }) : missing}
        accessibilityLabel={
          v.ready
            ? t('mechanic.merge.actionA11y', { amount: v.amount, value: bonus })
            : t('mechanic.merge.missingA11y', { owned: v.owned, needed: v.needed })
        }
      />
    </Shell>
  );
}

function OrbitCard({ id, effect, index }: CardProps<'orbit'>) {
  const { t } = useTranslation();
  const format = useFormat();
  const [kicks, kick] = useKicks();
  const v = useGameStore(
    useShallow((s) => {
      const o = orbitStatus(s.game);
      return o && { side: o.side, seconds: Math.ceil(o.secondsLeft) };
    }),
  );
  if (v === null) return null;
  const texts = (side: OrbitSide) => ({
    boosted: t(`generator.${side === 'inner' ? effect.inner : effect.outer}.name`),
    reduced: t(`generator.${side === 'inner' ? effect.outer : effect.inner}.name`),
    boost: format(D(effect.boost)),
    penalty: format(D(effect.penalty)),
  });

  const onMove = (to: OrbitSide) => {
    if (orbitStatus(useGameStore.getState().game)?.side === to) return;
    const ok = acted(() => useGameStore.getState().moveOrbit(to));
    kick(ok);
    if (!ok) return feedback.buyFailed();
    feedback.buy();
    AccessibilityInfo.announceForAccessibility(t('mechanic.orbit.done', texts(to)));
  };

  return (
    <Shell id={id} index={index} squash={kicks.ok}>
      <Text style={type.amount}>{t('mechanic.orbit.now', texts(v.side))}</Text>
      <View style={styles.sides} accessibilityRole="radiogroup">
        {(['inner', 'outer'] as const).map((side) => {
          const checked = v.side === side;
          const name = t(`mechanic.orbit.${side}`);
          return (
            <Pressable
              key={side}
              accessibilityRole="radio"
              accessibilityState={{ checked, disabled: !checked && v.seconds > 0 }}
              accessibilityLabel={t('mechanic.orbit.sideA11y', { side: name, ...texts(side) })}
              onPress={() => onMove(side)}
              style={({ pressed }) => [
                styles.side,
                checked && styles.sideOn,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[type.button, !checked && styles.sideOff]}>{name}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={type.muted}>
        {v.seconds > 0
          ? t('mechanic.orbit.cooldown', { seconds: v.seconds })
          : t('mechanic.orbit.ready')}
      </Text>
    </Shell>
  );
}

function PressureCard({ id, effect, index }: CardProps<'pressure'>) {
  const { t } = useTranslation();
  const format = useFormat();
  const [kicks, kick] = useKicks();
  const v = useGameStore(
    useShallow((s) => {
      const p = pressureStatus(s.game);
      // En enteros: la tarjeta se redibuja cuando cambia lo que se lee, no en cada tick.
      return (
        p && {
          ready: p.ready,
          percent: Math.floor(p.fraction * 100),
          seconds: Math.floor(p.rewardSeconds),
        }
      );
    }),
  );
  if (v === null) return null;

  const onPress = () => {
    const before = pressureStatus(useGameStore.getState().game);
    const ok = before !== null && acted(useGameStore.getState().releasePressure);
    kick(ok);
    if (!ok) return feedback.buyFailed();
    feedback.mechanic();
    AccessibilityInfo.announceForAccessibility(
      t('mechanic.pressure.done', { seconds: Math.floor(before.rewardSeconds) }),
    );
  };

  return (
    <Shell id={id} index={index} squash={kicks.ok}>
      <Text style={type.amount}>{t('mechanic.pressure.now', { value: v.percent })}</Text>
      <Meter fraction={v.percent / 100} />
      <Text style={type.muted}>
        {t('mechanic.pressure.hint', { value: format(D(effect.minFraction).mul(100)) })}
      </Text>
      <PixelButton
        ready={v.ready}
        onPress={onPress}
        flash={kicks.ok}
        nope={kicks.nope}
        label={
          v.ready
            ? t('mechanic.pressure.action', { seconds: v.seconds })
            : t('mechanic.pressure.low')
        }
        accessibilityLabel={
          v.ready
            ? t('mechanic.pressure.actionA11y', { seconds: v.seconds })
            : t('mechanic.pressure.lowA11y')
        }
      />
    </Shell>
  );
}

/** `6:10` */
const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

function SelfCopyCard({ id, effect, index }: CardProps<'selfCopy'>) {
  const { t } = useTranslation();
  const format = useFormat();
  const v = useGameStore(
    useShallow((s) => {
      const c = selfCopyStatus(s.game);
      return c && { now: format(D(c.multiplier)), left: Math.ceil(c.secondsLeft) };
    }),
  );
  if (v === null) return null;
  return (
    <Shell id={id} index={index}>
      <Text style={type.amount}>{t('mechanic.selfCopy.now', { value: v.now })}</Text>
      <Meter fraction={1 - v.left / effect.fullSeconds} />
      <Text style={type.body}>
        {v.left > 0
          ? t('mechanic.selfCopy.left', { time: clock(v.left) })
          : t('mechanic.selfCopy.full')}
      </Text>
      {v.left > 0 && (
        <Text style={type.muted}>
          {t('mechanic.selfCopy.hint', { seconds: format(D(effect.catchSeconds)) })}
        </Text>
      )}
    </Shell>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 14,
    marginVertical: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: colors.amount },
  sides: { flexDirection: 'row', gap: spacing.sm, marginVertical: spacing.sm },
  side: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
  },
  sideOn: { backgroundColor: colors.accent, borderColor: colors.accentShadow },
  sideOff: { color: colors.textMuted },
  pressed: { opacity: 0.8 },
});

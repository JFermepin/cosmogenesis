import { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { MILESTONES, type MilestoneEvent } from '@/engine';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing } from '@/theme';

const TOAST_MS = 3500;
/** Alto aproximado del header de las tabs, para que el toast no lo tape. */
const HEADER_OFFSET = 56;

export function NoticeHost() {
  const { t } = useTranslation();
  // Referencia guardada en la cola: no cambia hasta que se descarta, así que no re-renderiza a 10 Hz.
  const notice = useGameStore((s) => s.notices[0]);
  if (!notice) return null;

  if (notice.kind === 'era') {
    return (
      <Toast
        key={`era:${notice.id}`}
        text={t('notices.era', { value: t(`era.${notice.id}.name`) })}
      />
    );
  }
  const event = MILESTONES[notice.id].event;
  if (event) return <EventModal key={notice.id} event={event} />;
  return (
    <Toast
      key={`milestone:${notice.id}`}
      text={t('notices.milestone', { value: t(`journal.${notice.id}.title`) })}
    />
  );
}

function Toast({ text }: { text: string }) {
  const dismiss = useGameStore((s) => s.dismissNotice);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    const timer = setTimeout(dismiss, TOAST_MS);
    return () => clearTimeout(timer);
  }, [dismiss]);

  return (
    <View pointerEvents="box-none" style={[styles.toastWrap, { top: insets.top + HEADER_OFFSET }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLiveRegion="polite"
        onPress={dismiss}
        style={styles.toast}
      >
        <Text style={styles.toastText}>{text}</Text>
      </Pressable>
    </View>
  );
}

function EventModal({ event }: { event: MilestoneEvent }) {
  const { t } = useTranslation();
  const dismiss = useGameStore((s) => s.dismissNotice);
  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={dismiss}>
      <View style={styles.backdrop}>
        <View style={styles.dialog} accessibilityViewIsModal>
          <Text style={styles.title}>{t(`notices.${event}.title`)}</Text>
          <Text style={styles.body}>{t(`notices.${event}.body`)}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={dismiss}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          >
            <Text style={styles.actionText}>{t(`notices.${event}.action`)}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  toastWrap: { position: 'absolute', left: spacing.md, right: spacing.md, alignItems: 'center' },
  toast: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.accent,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  toastText: { color: colors.text, fontWeight: '600', textAlign: 'center' },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  dialog: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.xl },
  title: { color: colors.text, fontSize: 20, fontWeight: '700', textAlign: 'center' },
  body: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 22,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  action: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    minHeight: 48,
    justifyContent: 'center',
    marginTop: spacing.xl,
  },
  pressed: { opacity: 0.8 },
  actionText: { color: colors.background, fontWeight: '700' },
});

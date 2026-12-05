import { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useFormat } from '@/hooks/use-format';
import { MILESTONES, type MilestoneEvent } from '@/engine';
import { useGameStore, type Notice } from '@/store/game-store';
import { colors, radius, spacing } from '@/theme';

const TOAST_MS = 3500;
/** Con lector de pantalla, más tiempo para llegar al toast (WCAG 2.2.1). */
const TOAST_SCREEN_READER_MS = 10_000;
/** Alto del header de las tabs (estándar de cada plataforma), para que el toast no lo tape. */
const HEADER_OFFSET = Platform.select({ ios: 44, default: 56 });

export function NoticeHost() {
  const { t } = useTranslation();
  const format = useFormat();
  // Referencia guardada en la cola: no cambia hasta que se descarta, así que no re-renderiza a 10 Hz.
  const notice = useGameStore((s) => s.notices[0]);
  // Con Ajustes abierto la cola espera: en iOS ese modal nativo taparía el toast (y su timer
  // lo consumiría sin que se vea), y un <Modal> de RN puede no presentarse encima.
  const pathname = usePathname();
  if (!notice || pathname === '/settings') return null;
  // Los avisos modales nuevos (offline, guardado corrupto) los muestra la Task 9.
  if (notice.kind === 'offline' || notice.kind === 'saveCorrupted') return null;

  if (notice.kind === 'era') {
    return (
      <Toast
        key={`era:${notice.id}`}
        notice={notice}
        text={t('notices.era', { value: t(`era.${notice.id}.name`) })}
      />
    );
  }
  if (notice.kind === 'crunch') {
    return (
      <Toast
        key={`crunch:${notice.crunch}`}
        notice={notice}
        text={t('notices.crunch', { value: format(notice.gain) })}
        a11yText={t('notices.crunchA11y', { value: format(notice.gain) })}
      />
    );
  }
  const event = MILESTONES[notice.id].event;
  if (event) return <EventModal key={notice.id} notice={notice} event={event} />;
  return (
    <Toast
      key={`milestone:${notice.id}`}
      notice={notice}
      text={t('notices.milestone', { value: t(`journal.${notice.id}.title`) })}
    />
  );
}

function useScreenReaderEnabled(): boolean {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isScreenReaderEnabled().then((value) => {
      if (active) setEnabled(value);
    });
    const subscription = AccessibilityInfo.addEventListener('screenReaderChanged', setEnabled);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  return enabled;
}

function Toast({
  notice,
  text,
  a11yText = text,
}: {
  notice: Notice;
  text: string;
  /** Lo que anuncia el lector de pantalla, si difiere del texto visible. */
  a11yText?: string;
}) {
  const { t } = useTranslation();
  const dismissNotice = useGameStore((s) => s.dismissNotice);
  const insets = useSafeAreaInsets();
  const screenReader = useScreenReaderEnabled();
  const duration = screenReader ? TOAST_SCREEN_READER_MS : TOAST_MS;

  // Anuncio explícito: accessibilityLiveRegion solo existe en Android y no siempre lee un nodo nuevo.
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(a11yText);
  }, [a11yText]);

  useEffect(() => {
    const timer = setTimeout(() => dismissNotice(notice), duration);
    return () => clearTimeout(timer);
  }, [dismissNotice, notice, duration]);

  return (
    <View pointerEvents="box-none" style={[styles.toastWrap, { top: insets.top + HEADER_OFFSET }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('notices.dismissHint')}
        onPress={() => dismissNotice(notice)}
        style={styles.toast}
      >
        <Text style={styles.toastText}>{text}</Text>
      </Pressable>
    </View>
  );
}

function EventModal({ notice, event }: { notice: Notice; event: MilestoneEvent }) {
  const { t } = useTranslation();
  const dismissNotice = useGameStore((s) => s.dismissNotice);
  const dismiss = () => dismissNotice(notice);
  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={dismiss}>
      <View style={styles.backdrop}>
        <View style={styles.dialog} accessibilityViewIsModal>
          <Text style={styles.title} accessibilityRole="header">
            {t(`notices.${event}.title`)}
          </Text>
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
    minHeight: 48,
    justifyContent: 'center',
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

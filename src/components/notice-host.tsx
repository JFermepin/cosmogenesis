import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FinaleClosing, type FinaleClosingHandle } from '@/components/finale-closing';
import { currentEra } from '@/components/hud-model';
import { gainsForEra } from '@/components/offline-gains';
import { PixelButton } from '@/components/pixel-button';
import { useDuration } from '@/hooks/use-duration';
import { useFormat } from '@/hooks/use-format';
import { D, MILESTONES, OFFLINE_CAP_SECONDS, type OfflineSummary } from '@/engine';
import { useGameStore, type Notice } from '@/store/game-store';
import { isModalNotice } from '@/store/notices';
import { useUiStore } from '@/store/ui-store';
import { colors, radius, spacing, type } from '@/theme';

const TOAST_MS = 3500;
/** Con lector de pantalla, más tiempo para llegar al toast (WCAG 2.2.1). */
const TOAST_SCREEN_READER_MS = 10_000;
const MODAL_FADE_OUT_MS = 200;
/** Alto del header de las tabs (estándar de cada plataforma), para que el toast no lo tape. */
const HEADER_OFFSET = Platform.select({ ios: 44, default: 56 });

/** Clave estable por aviso: al cambiar de aviso se remonta el contenido. */
function noticeKey(notice: Notice): string {
  switch (notice.kind) {
    case 'era':
    case 'milestone':
      return `${notice.kind}:${notice.id}`;
    case 'crunch':
      return `crunch:${notice.crunch}`;
    // En la cola hay un solo resumen: al fusionar otro no se remonta (no salta el scroll).
    case 'offline':
    case 'saveCorrupted':
    case 'saveBlocked':
      return notice.kind;
  }
}

export function NoticeHost({ paused = false }: { paused?: boolean }) {
  // Referencia guardada en la cola: no cambia hasta que se descarta, así que no re-renderiza a 10 Hz.
  const notice = useGameStore((s) => s.notices[0]);
  // Con Ajustes abierto la cola espera: en iOS ese modal nativo taparía al nuestro.
  // En la prueba de rendimiento también: un aviso encima falsearía la medición.
  // `paused`: el logo del arranque va primero; los avisos (el resumen de lo ganado sin conexión) entran después.
  // Durante el final no se muestra nada encima: la pantalla de cierre entra al terminar.
  const finale = useUiStore((s) => s.sequence === 'finale');
  const pathname = usePathname();
  // En "Mi universo" (y su lista) también: taparía la pantalla que se está mirando.
  const held =
    paused ||
    finale ||
    pathname === '/settings' ||
    pathname === '/perf' ||
    pathname.startsWith('/my-universe');
  const shown = held ? undefined : notice;
  const modal = shown && isModalNotice(shown) ? shown : undefined;
  const toast = shown && !isModalNotice(shown) ? shown : undefined;

  return (
    <>
      <NoticeModal notice={modal} />
      {toast && <ToastFor key={noticeKey(toast)} notice={toast} />}
    </>
  );
}

/**
 * Un solo <Modal> montado que cambia de contenido: dos <Modal> seguidos fallan en iOS.
 * El fundido de salida es propio: al pasar a `visible={false}` Android desmonta el contenido
 * en el acto, así que el modal sigue visible, con el último aviso, hasta que termina.
 */
function NoticeModal({ notice }: { notice: Notice | undefined }) {
  const dismissNotice = useGameStore((s) => s.dismissNotice);
  const [last, setLast] = useState(notice);
  if (notice && notice !== last) setLast(notice);
  const content = notice ?? last;
  const [opacity] = useState(() => new Animated.Value(1));
  const finale = useRef<FinaleClosingHandle>(null);
  // Atrás de Android. En el cierre pasa por la pantalla, para que valga una sola elección.
  const back = () => {
    if (finale.current) finale.current.stay();
    else if (notice) dismissNotice(notice);
  };

  useEffect(() => {
    if (notice) {
      opacity.setValue(1);
      return;
    }
    const fade = Animated.timing(opacity, {
      toValue: 0,
      duration: MODAL_FADE_OUT_MS,
      useNativeDriver: true,
    });
    // Termine o se interrumpa, el modal se cierra: si quedara visible en opacidad 0 bloquearía
    // todos los toques. Salvo que lo corte este efecto (llegó otro aviso o se desmonta).
    let superseded = false;
    fade.start(() => {
      if (!superseded) setLast(undefined);
    });
    return () => {
      superseded = true;
      fade.stop();
    };
  }, [notice, opacity]);

  return (
    <Modal
      transparent
      visible={content !== undefined}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={back}
    >
      {content && (
        <Animated.View style={[styles.fill, { opacity }]}>
          <ModalContent key={noticeKey(content)} notice={content} finaleRef={finale} />
        </Animated.View>
      )}
    </Modal>
  );
}

function ToastFor({ notice }: { notice: Notice }) {
  const { t } = useTranslation();
  const format = useFormat();
  if (notice.kind === 'era') {
    return <Toast notice={notice} text={t('notices.era', { value: t(`era.${notice.id}.name`) })} />;
  }
  if (notice.kind === 'crunch') {
    return (
      <Toast
        notice={notice}
        text={t('notices.crunch', { value: format(notice.gain) })}
        a11yText={t('notices.crunchA11y', { value: format(notice.gain) })}
      />
    );
  }
  if (notice.kind === 'milestone') {
    return (
      <Toast
        notice={notice}
        text={t('notices.milestone', { value: t(`journal.${notice.id}.title`) })}
      />
    );
  }
  return null;
}

function ModalContent({
  notice,
  finaleRef,
}: {
  notice: Notice;
  finaleRef: Ref<FinaleClosingHandle>;
}) {
  const { t } = useTranslation();
  const dismissNotice = useGameStore((s) => s.dismissNotice);
  const dismiss = () => dismissNotice(notice);
  if (notice.kind === 'offline') {
    return (
      <Dialog title={t('offline.title')} action={t('offline.action')} onAction={dismiss}>
        <OfflineBody summary={notice.summary} />
      </Dialog>
    );
  }
  if (notice.kind === 'saveCorrupted' || notice.kind === 'saveBlocked') {
    return (
      <Dialog
        title={t(`${notice.kind}.title`)}
        action={t(`${notice.kind}.action`)}
        onAction={dismiss}
      >
        <Text style={[type.body, styles.body]}>{t(`${notice.kind}.body`)}</Text>
      </Dialog>
    );
  }
  if (notice.kind === 'milestone') {
    const event = MILESTONES[notice.id].event;
    if (!event) return null;
    if (event === 'gameComplete') return <FinaleClosing ref={finaleRef} onStay={dismiss} />;
    return (
      <Dialog
        title={t(`notices.${event}.title`)}
        action={t(`notices.${event}.action`)}
        onAction={dismiss}
      >
        <Text style={[type.body, styles.body]}>{t(`notices.${event}.body`)}</Text>
      </Dialog>
    );
  }
  return null;
}

function OfflineBody({ summary }: { summary: OfflineSummary }) {
  const { t } = useTranslation();
  const format = useFormat();
  const duration = useDuration();
  const era = useGameStore((s) => currentEra(s.game.unlocked.eras));
  const gains = gainsForEra(summary.gains, era).map(([id, gain]) => ({
    id,
    text: t('offline.gain', { value: format(gain), resource: t(`resource.${id}`) }),
  }));
  const bought = Object.values(summary.generatorsBought).reduce((total, n) => total.add(n), D(0));
  const percent = Math.round(summary.efficiency.toNumber() * 100);
  return (
    <ScrollView testID="offline-scroll" style={styles.scroll}>
      <Text style={[type.body, styles.body]}>
        {t('offline.away', { value: duration(summary.absentSeconds) })}
      </Text>
      {summary.absentSeconds > summary.seconds && (
        <Text style={[type.body, styles.body]}>
          {t('offline.capped', { value: duration(OFFLINE_CAP_SECONDS) })}
        </Text>
      )}
      <Text style={[type.body, styles.body]}>{t('offline.efficiency', { value: percent })}</Text>
      <View style={styles.list}>
        {gains.length === 0 && bought.lte(0) ? (
          <Text style={[type.body, styles.line]}>{t('offline.nothing')}</Text>
        ) : (
          gains.map((g) => (
            <Text key={g.id} style={[type.body, styles.line]}>
              {g.text}
            </Text>
          ))
        )}
        {bought.gt(0) && (
          <Text style={[type.body, styles.line]}>
            {t('offline.autobuy', { value: format(bought) })}
          </Text>
        )}
      </View>
      {summary.eras.map((id) => (
        <Text key={id} style={[type.body, styles.line]}>
          {t('notices.era', { value: t(`era.${id}.name`) })}
        </Text>
      ))}
      {summary.milestones.map((id) => (
        <Text key={id} style={[type.body, styles.line]}>
          {t('notices.milestone', { value: t(`journal.${id}.title`) })}
        </Text>
      ))}
    </ScrollView>
  );
}

function Dialog({
  title,
  action,
  onAction,
  children,
}: {
  title: string;
  action: string;
  onAction: () => void;
  children: ReactNode;
}) {
  return (
    <View style={styles.backdrop}>
      <View style={styles.dialog} accessibilityViewIsModal>
        <Text style={[type.title, styles.title]} accessibilityRole="header">
          {title}
        </Text>
        {children}
        <PixelButton ready label={action} onPress={onAction} style={styles.action} />
      </View>
    </View>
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
  // El alto medido del header ya incluye la barra de estado.
  const headerHeight = useUiStore((s) => s.headerHeight);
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
    <View
      pointerEvents="box-none"
      style={[styles.toastWrap, { top: headerHeight ?? insets.top + HEADER_OFFSET }]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('notices.dismissHint')}
        onPress={() => dismissNotice(notice)}
        style={styles.toast}
      >
        <Text style={[type.body, styles.toastText]}>{text}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  toastWrap: { position: 'absolute', left: spacing.md, right: spacing.md, alignItems: 'center' },
  toast: {
    backgroundColor: colors.surfaceSolid,
    borderColor: colors.border,
    borderWidth: 2,
    borderRadius: radius.md,
    boxShadow: `0px 4px 0px ${colors.shadow}`,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    minHeight: 48,
    justifyContent: 'center',
  },
  toastText: { textAlign: 'center' },
  fill: { flex: 1 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  dialog: {
    backgroundColor: colors.surfaceSolid,
    borderColor: colors.border,
    borderWidth: 2,
    borderRadius: radius.md,
    boxShadow: `0px 4px 0px ${colors.shadow}`,
    padding: spacing.xl,
    maxHeight: '100%',
  },
  title: { textAlign: 'center' },
  body: { color: colors.textMuted, marginTop: spacing.md, textAlign: 'center' },
  action: { marginTop: spacing.xl },
  // Ocupa lo que pida el resumen y se achica (con scroll) si no entra en la pantalla.
  scroll: { flexGrow: 0, flexShrink: 1, marginTop: spacing.md },
  list: { marginTop: spacing.md, marginBottom: spacing.sm },
  line: { textAlign: 'center' },
});

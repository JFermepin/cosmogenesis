import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CONSTANT_IDS, singularityGain } from '@/engine';
import { useFormat } from '@/hooks/use-format';
import { useGameStore } from '@/store/game-store';
import { colors, radius, spacing } from '@/theme';
import { signedLevel } from './level';

/** Confirmación del Big Crunch: ganancia, qué se conserva y cómo cambian las constantes. */
export function CrunchConfirm({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const format = useFormat();
  // En vivo: la ganancia sigue creciendo mientras el diálogo está abierto.
  const gain = useGameStore((s) => format(singularityGain(s.game)));
  // Referencia guardada en el estado: solo cambia cuando cambian las constantes.
  const constants = useGameStore((s) => s.game.prestige.constants);
  const bigCrunch = useGameStore((s) => s.bigCrunch);
  const changes = CONSTANT_IDS.filter((id) => constants.active[id] !== constants.pending[id]);
  // Primero se cierra este Modal y después se colapsa: si el crunch encola un EventModal,
  // no quedan dos Modal abiertos a la vez.
  const confirm = () => {
    onClose();
    bigCrunch();
  };

  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.dialog} accessibilityViewIsModal>
          {/* Con fuente grande el texto se desplaza y los botones quedan siempre a la vista. */}
          <ScrollView style={styles.scroll}>
            <Text style={styles.title} accessibilityRole="header">
              {t('crunch.confirmTitle')}
            </Text>
            <Text style={styles.body}>{t('crunch.confirmGain', { value: gain })}</Text>
            <Text style={styles.body}>{t('crunch.confirmKeeps')}</Text>
            {changes.length === 0 ? (
              <Text style={styles.body}>{t('crunch.confirmNoChanges')}</Text>
            ) : (
              changes.map((id) => (
                <Text key={id} style={styles.change}>
                  {t('crunch.confirmChange', {
                    name: t(`constant.${id}.name`),
                    from: signedLevel(constants.active[id]),
                    to: signedLevel(constants.pending[id]),
                  })}
                </Text>
              ))
            )}
          </ScrollView>
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={({ pressed }) => [styles.action, styles.cancel, pressed && styles.pressed]}
            >
              <Text style={styles.cancelText}>{t('crunch.cancel')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={confirm}
              style={({ pressed }) => [styles.action, styles.confirm, pressed && styles.pressed]}
            >
              <Text style={styles.confirmText}>{t('crunch.confirm')}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  dialog: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
    maxHeight: '100%',
  },
  scroll: { flexGrow: 0, flexShrink: 1 },
  title: { color: colors.text, fontSize: 20, fontWeight: '700', textAlign: 'center' },
  body: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 22,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  change: {
    color: colors.text,
    fontSize: 15,
    marginTop: spacing.sm,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  actions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl },
  action: {
    flex: 1,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  cancel: { backgroundColor: colors.surfaceAlt },
  confirm: { backgroundColor: colors.accent },
  pressed: { opacity: 0.8 },
  cancelText: { color: colors.text, fontWeight: '700' },
  confirmText: { color: colors.background, fontWeight: '700' },
});

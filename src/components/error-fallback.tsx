import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing } from '@/theme';

/** Pantalla del error boundary: el progreso ya está guardado (autoguardado cada 15 s). */
export function ErrorFallback({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.root}>
      <Text style={styles.title} accessibilityRole="header">
        {t('errorBoundary.title')}
      </Text>
      <Text style={styles.body}>{t('errorBoundary.body')}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={onRetry}
        style={({ pressed }) => [styles.action, pressed && styles.pressed]}
      >
        <Text style={styles.actionText}>{t('errorBoundary.retry')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  title: { color: colors.text, fontSize: 20, fontWeight: '700', textAlign: 'center' },
  body: { color: colors.textMuted, fontSize: 15, marginTop: spacing.md, textAlign: 'center' },
  action: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.xl,
  },
  pressed: { opacity: 0.8 },
  actionText: { color: colors.background, fontWeight: '700' },
});

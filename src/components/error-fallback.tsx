import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { PixelButton } from '@/components/pixel-button';
import { colors, spacing, type } from '@/theme';

/** Pantalla del error boundary: el progreso ya está guardado (autoguardado cada 15 s). */
export function ErrorFallback({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.root}>
      <Text style={[type.title, styles.title]} accessibilityRole="header">
        {t('errorBoundary.title')}
      </Text>
      <Text style={[type.body, styles.body]}>{t('errorBoundary.body')}</Text>
      <PixelButton ready label={t('errorBoundary.retry')} onPress={onRetry} style={styles.action} />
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
  title: { textAlign: 'center' },
  body: { color: colors.textMuted, marginTop: spacing.md, textAlign: 'center' },
  action: { marginTop: spacing.xl },
});

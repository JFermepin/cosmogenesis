import { Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getDirector } from '../sequence/instance';

/**
 * Toque a pantalla completa que saltea la secuencia en curso. El montaje lo decide quien la usa
 * (solo mientras `ui-store.sequence` no es null, y no en el prólogo previo a la detonación).
 */
export function SkipLayer() {
  const { t } = useTranslation();
  return (
    <Pressable
      style={StyleSheet.absoluteFill}
      accessibilityRole="button"
      accessibilityLabel={t('sequence.skip')}
      onPress={() => getDirector()?.skip()}
    />
  );
}

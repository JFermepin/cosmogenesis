import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import type { Decimal } from '@/engine';
import { currentLanguage } from '@/i18n';
import { formatNumber, type RoundingMode } from '@/utils/format-number';

/** Devuelve una función que formatea Decimals con el separador del idioma actual. */
export function useFormat(): (value: Decimal, rounding?: RoundingMode) => string {
  // Suscribe el componente a los cambios de idioma.
  useTranslation();
  const separator = currentLanguage() === 'es' ? ',' : '.';
  return useCallback(
    (value: Decimal, rounding?: RoundingMode) => formatNumber(value, separator, rounding),
    [separator],
  );
}

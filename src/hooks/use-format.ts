import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import type { Decimal } from '@/engine';
import { formatNumber, type RoundingMode } from '@/utils/format-number';

/** Devuelve una función que formatea Decimals con el separador del idioma actual. */
export function useFormat(): (value: Decimal, rounding?: RoundingMode) => string {
  const { i18n } = useTranslation();
  const separator = i18n.language.startsWith('es') ? ',' : '.';
  return useCallback(
    (value: Decimal, rounding?: RoundingMode) => formatNumber(value, separator, rounding),
    [separator],
  );
}

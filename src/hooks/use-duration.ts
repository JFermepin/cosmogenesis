import { useTranslation } from 'react-i18next';
import { durationParts } from '@/utils/format-duration';

/** Segundos como texto corto ("6 h 26 min"), en el idioma activo. */
export function useDuration(): (seconds: number) => string {
  const { t } = useTranslation();
  return (seconds) => {
    const parts = durationParts(seconds);
    return t(`duration.${parts.key}`, {
      hours: parts.hours,
      minutes: parts.minutes,
      seconds: parts.seconds,
    });
  };
}

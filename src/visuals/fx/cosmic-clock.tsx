import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, { FadeIn, FadeOut, useReducedMotion } from 'react-native-reanimated';
import { cosmicTimeText } from '@/utils/cosmic-time-text';
import { FINALE_CLOCK_FROM_MS, FINALE_CLOCK_TO_MS, finaleYears } from '../cosmos/sequences/finale';
import { cosmosZoneTop } from '../layout-registry';
import { timeLabelStyle } from './time-label';

const TICK_MS = 100;
const FADE_MS = 300;
const YEAR_SECONDS = 31_557_600;

/**
 * El reloj del final: los años que pasan de la primera vida a hoy, en el lugar del rótulo de tiempo.
 * Oculto para el lector de pantalla: el título "Hoy" ya se anuncia.
 */
export function CosmicClock() {
  const { t, i18n } = useTranslation();
  const reduceMotion = useReducedMotion();
  const [ms, setMs] = useState(FINALE_CLOCK_FROM_MS);

  useEffect(() => {
    const start = performance.now();
    const timer = setInterval(() => {
      const now = FINALE_CLOCK_FROM_MS + (performance.now() - start);
      setMs(Math.min(now, FINALE_CLOCK_TO_MS));
      if (now >= FINALE_CLOCK_TO_MS) clearInterval(timer);
    }, TICK_MS);
    return () => clearInterval(timer);
  }, []);

  return (
    <Animated.View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      entering={reduceMotion ? undefined : FadeIn.duration(FADE_MS)}
      exiting={reduceMotion ? undefined : FadeOut.duration(FADE_MS)}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.Text style={[timeLabelStyle, { top: cosmosZoneTop() + 8 }]}>
        {cosmicTimeText(t, i18n.language, finaleYears(ms) * YEAR_SECONDS)}
      </Animated.Text>
    </Animated.View>
  );
}

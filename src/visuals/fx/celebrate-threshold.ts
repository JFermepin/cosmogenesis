import i18n from '@/i18n';
import type { GeneratorId } from '@/engine';
import type { Threshold } from '../celebrations';
import { useFxStore } from './fx-store';

/** El título de un umbral (×10, ×25…): crece con el umbral. */
export function celebrateThreshold(generator: GeneratorId, threshold: Threshold): void {
  useFxStore.getState().add({
    kind: 'title',
    tone: 'threshold',
    text: i18n.t('fx.threshold', {
      value: threshold,
      name: i18n.t(`generator.${generator}.name`),
    }),
    // 10 → 31 dp, 100 → 44 dp: la celebración crece con el umbral.
    size: Math.round(30 + threshold * 0.14),
  });
}

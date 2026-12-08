import { AccessibilityInfo } from 'react-native';
import { feedback } from '@/audio';
import i18n from '@/i18n';
import { anchorCenter, cosmosCore, zoneToCanvas } from '../layout-registry';
import { emitVisual } from '../visual-bus';
import { useFxStore } from './fx-store';
import { createPurchaseFx } from './purchase';

let reduceMotion = false;
AccessibilityInfo.isReduceMotionEnabled().then((value) => (reduceMotion = value));
AccessibilityInfo.addEventListener('reduceMotionChanged', (value) => (reduceMotion = value));

/** La instancia de la app. Va aparte de `purchase.ts` para que sus tests no carguen el audio nativo. */
export const purchaseFx = createPurchaseFx({
  emit: emitVisual,
  feedback,
  launch: (from, to, land) => useFxStore.getState().add({ kind: 'projectile', from, to, land }),
  reduceMotion: () => reduceMotion,
  zoneToCanvas,
  core: cosmosCore,
  celebrate: (generator, threshold) =>
    useFxStore.getState().add({
      kind: 'title',
      tone: 'threshold',
      text: i18n.t('fx.threshold', {
        value: threshold,
        name: i18n.t(`generator.${generator}.name`),
      }),
      // 10 → 31 dp, 100 → 44 dp: la celebración crece con el umbral.
      size: Math.round(30 + threshold * 0.14),
    }),
  spend: (resource, text) => {
    const at = anchorCenter(`resource:${resource}`);
    if (at) {
      useFxStore
        .getState()
        .add({
          kind: 'float',
          at,
          text: i18n.t('fx.spend', { value: text }),
          size: 22,
          tone: 'spend',
        });
    }
  },
  trail: (from, resource) => {
    const fx = useFxStore.getState();
    const to = anchorCenter(`resource:${resource}`);
    // Con reducir movimiento no hay estela: el contador salta igual.
    if (to === null || reduceMotion) fx.bump(resource);
    else fx.add({ kind: 'trail', from, to, resource });
  },
});

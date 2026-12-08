import { AccessibilityInfo } from 'react-native';
import { feedback } from '@/audio';
import { cosmosCore, zoneToCanvas } from '../layout-registry';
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
});

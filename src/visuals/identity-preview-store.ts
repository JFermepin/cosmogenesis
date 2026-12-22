import { create } from 'zustand';
import type { SceneInput } from './cosmos/types';

/** Lo que la vista previa de una mejora reemplaza de la escena real. */
export type PreviewScene = Pick<
  SceneInput,
  | 'era'
  | 'stage'
  | 'intensity'
  | 'planetFormed'
  | 'life'
  | 'finaleReady'
  | 'layers'
  | 'phenomena'
  | 'traces'
  | 'surge'
  | 'prologue'
  | 'features'
  | 'mechanics'
>;

/**
 * La escena de la vista previa de una mejora con identidad (solo desarrollo), o null. Vive aparte de
 * `identity-preview` para que la caza y el cosmos la lean sin depender de sus timers.
 */
export const useIdentityPreview = create<{ scene: PreviewScene | null }>(() => ({ scene: null }));

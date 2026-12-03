import type { ResourceId } from './ids';
import type { ResourceDef } from './types';

export const RESOURCES: Record<ResourceId, ResourceDef> = {
  energy: { id: 'energy', era: 'quantum' },
  quark: { id: 'quark', era: 'quantum' },
  hadron: { id: 'hadron', era: 'quantum' },
};

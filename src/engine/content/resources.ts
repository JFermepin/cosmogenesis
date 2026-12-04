import type { ResourceId } from './ids';
import type { ResourceDef } from './types';

export const RESOURCES: Readonly<Record<ResourceId, Readonly<ResourceDef>>> = {
  energy: { id: 'energy', era: 'quantum' },
  quark: { id: 'quark', era: 'quantum' },
  hadron: { id: 'hadron', era: 'quantum' },
  hydrogen: { id: 'hydrogen', era: 'nucleosynthesis' },
  helium: { id: 'helium', era: 'nucleosynthesis' },
  atom: { id: 'atom', era: 'nucleosynthesis' },
};

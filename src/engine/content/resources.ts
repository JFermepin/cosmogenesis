import type { ResourceId } from './ids';
import type { ResourceDef } from './types';

export const RESOURCES: Readonly<Record<ResourceId, Readonly<ResourceDef>>> = {
  energy: { id: 'energy', era: 'quantum' },
  quark: { id: 'quark', era: 'quantum' },
  hadron: { id: 'hadron', era: 'quantum' },
  hydrogen: { id: 'hydrogen', era: 'nucleosynthesis' },
  helium: { id: 'helium', era: 'nucleosynthesis' },
  atom: { id: 'atom', era: 'nucleosynthesis' },
  gas: { id: 'gas', era: 'stellar' },
  star: { id: 'star', era: 'stellar' },
  carbon: { id: 'carbon', era: 'stellar' },
  oxygen: { id: 'oxygen', era: 'stellar' },
  heavyElement: { id: 'heavyElement', era: 'stellar' },
};

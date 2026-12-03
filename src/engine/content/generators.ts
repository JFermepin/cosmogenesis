import type { GeneratorId } from './ids';
import type { GeneratorDef } from './types';

export const GENERATORS: Readonly<Record<GeneratorId, Readonly<GeneratorDef>>> = {
  fluctuation: {
    id: 'fluctuation',
    era: 'quantum',
    cost: { resource: 'energy', base: 10, growth: 1.15 },
    produces: { resource: 'energy', perSecond: 1 },
    unlock: { type: 'always' },
  },
  quarkField: {
    id: 'quarkField',
    era: 'quantum',
    cost: { resource: 'energy', base: 100, growth: 1.17 },
    produces: { resource: 'quark', perSecond: 0.5 },
    unlock: { type: 'resourceAtLeast', resource: 'energy', amount: 50 },
  },
  confinement: {
    id: 'confinement',
    era: 'quantum',
    cost: { resource: 'quark', base: 25, growth: 1.2 },
    produces: { resource: 'hadron', perSecond: 0.2 },
    unlock: { type: 'resourceAtLeast', resource: 'quark', amount: 10 },
  },
};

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
  protonCapture: {
    id: 'protonCapture',
    era: 'nucleosynthesis',
    cost: { resource: 'hadron', base: 20, growth: 1.15 },
    produces: { resource: 'hydrogen', perSecond: 1 },
    unlock: { type: 'always' },
  },
  heliumSynthesis: {
    id: 'heliumSynthesis',
    era: 'nucleosynthesis',
    cost: { resource: 'hydrogen', base: 50, growth: 1.17 },
    produces: { resource: 'helium', perSecond: 0.5 },
    unlock: { type: 'resourceAtLeast', resource: 'hydrogen', amount: 25 },
  },
  recombination: {
    id: 'recombination',
    era: 'nucleosynthesis',
    cost: { resource: 'helium', base: 25, growth: 1.2 },
    produces: { resource: 'atom', perSecond: 0.2 },
    unlock: { type: 'resourceAtLeast', resource: 'helium', amount: 10 },
  },
};

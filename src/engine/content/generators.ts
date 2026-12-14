import { GENERATOR_COST_TRIM, GENERATOR_SCALE } from './balance';
import { GENERATOR_IDS, type GeneratorId } from './ids';
import type { GeneratorDef } from './types';

/**
 * Diseño base de los generadores, a escala 1 (un generador produce lo que dice y cuesta lo que dice).
 * `GENERATORS` los reescala con `GENERATOR_SCALE`: más generadores, cada uno más barato y que produce
 * menos, para que se compre más seguido con el mismo ritmo de progreso total.
 */
const BASE_GENERATORS: Readonly<Record<GeneratorId, Readonly<GeneratorDef>>> = {
  fluctuation: {
    id: 'fluctuation',
    era: 'quantum',
    cost: { resource: 'energy', base: 40, growth: 1.15 },
    produces: { resource: 'energy', perSecond: 1 },
    unlock: { type: 'always' },
  },
  quarkField: {
    id: 'quarkField',
    era: 'quantum',
    cost: { resource: 'energy', base: 400, growth: 1.17 },
    produces: { resource: 'quark', perSecond: 0.5 },
    unlock: { type: 'resourceAtLeast', resource: 'energy', amount: 200 },
  },
  confinement: {
    id: 'confinement',
    era: 'quantum',
    cost: { resource: 'quark', base: 100, growth: 1.2 },
    produces: { resource: 'hadron', perSecond: 0.2 },
    unlock: { type: 'resourceAtLeast', resource: 'quark', amount: 40 },
  },
  protonCapture: {
    id: 'protonCapture',
    era: 'nucleosynthesis',
    cost: { resource: 'hadron', base: 80, growth: 1.15 },
    produces: { resource: 'hydrogen', perSecond: 1 },
    unlock: { type: 'always' },
  },
  heliumSynthesis: {
    id: 'heliumSynthesis',
    era: 'nucleosynthesis',
    cost: { resource: 'hydrogen', base: 750, growth: 1.17 },
    produces: { resource: 'helium', perSecond: 0.5 },
    unlock: { type: 'resourceAtLeast', resource: 'hydrogen', amount: 375 },
  },
  recombination: {
    id: 'recombination',
    era: 'nucleosynthesis',
    cost: { resource: 'helium', base: 375, growth: 1.2 },
    produces: { resource: 'atom', perSecond: 0.2 },
    unlock: { type: 'resourceAtLeast', resource: 'helium', amount: 150 },
  },
  gasCloud: {
    id: 'gasCloud',
    era: 'stellar',
    cost: { resource: 'atom', base: 1500, growth: 1.15 },
    produces: { resource: 'gas', perSecond: 1 },
    unlock: { type: 'always' },
  },
  stellarCollapse: {
    id: 'stellarCollapse',
    era: 'stellar',
    cost: { resource: 'gas', base: 600, growth: 1.18 },
    produces: { resource: 'star', perSecond: 0.1 },
    unlock: { type: 'resourceAtLeast', resource: 'gas', amount: 300 },
  },
  tripleAlpha: {
    id: 'tripleAlpha',
    era: 'stellar',
    cost: { resource: 'star', base: 30, growth: 1.2 },
    produces: { resource: 'carbon', perSecond: 0.5 },
    unlock: { type: 'resourceAtLeast', resource: 'star', amount: 12 },
  },
  oxygenFusion: {
    id: 'oxygenFusion',
    era: 'stellar',
    cost: { resource: 'carbon', base: 150, growth: 1.2 },
    produces: { resource: 'oxygen', perSecond: 0.3 },
    unlock: { type: 'resourceAtLeast', resource: 'carbon', amount: 60 },
  },
  supernova: {
    id: 'supernova',
    era: 'stellar',
    cost: { resource: 'oxygen', base: 120, growth: 1.25 },
    produces: { resource: 'heavyElement', perSecond: 0.05 },
    unlock: { type: 'resourceAtLeast', resource: 'oxygen', amount: 60 },
  },
};

/**
 * Costo total de llegar a N generadores = base · (g^N − 1) / (g − 1). Con g^(1/S) por compra, la
 * suma sale ln(g)/(g − 1) veces más cara que la original; la base se corrige por ese factor para
 * que el costo acumulado (y el ritmo de progreso) sea el mismo.
 */
function scaled(def: Readonly<GeneratorDef>): Readonly<GeneratorDef> {
  const growth = Number(def.cost.growth);
  const sumFactor = Math.log(growth) / (growth - 1);
  return {
    ...def,
    cost: {
      ...def.cost,
      base: (Number(def.cost.base) * sumFactor * GENERATOR_COST_TRIM) / GENERATOR_SCALE,
      growth: Math.pow(growth, 1 / GENERATOR_SCALE),
    },
    produces: { ...def.produces, perSecond: Number(def.produces.perSecond) / GENERATOR_SCALE },
  };
}

export const GENERATORS: Readonly<Record<GeneratorId, Readonly<GeneratorDef>>> = Object.fromEntries(
  GENERATOR_IDS.map((id) => [id, scaled(BASE_GENERATORS[id])]),
) as Record<GeneratorId, Readonly<GeneratorDef>>;

import { D, ERA_RESOURCES } from '@/engine';
import { gainsForEra } from './offline-gains';

describe('gainsForEra', () => {
  it('keeps only the era resources', () => {
    const [quantumRes] = ERA_RESOURCES.quantum;
    const [solarRes] = ERA_RESOURCES.solar;
    const gains = { [quantumRes]: D(5), [solarRes]: D(3) };
    const out = gainsForEra(gains, 'solar');
    expect(out.map(([id]) => id)).toEqual([solarRes]);
    expect(out[0][1].toNumber()).toBe(3);
  });
});

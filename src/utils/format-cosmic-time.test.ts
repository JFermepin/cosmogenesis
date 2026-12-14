import { cosmicTimeParts } from './format-cosmic-time';

const YEAR = 365.25 * 24 * 3600;

describe('cosmicTimeParts', () => {
  it('uses a power of ten under one second', () => {
    expect(cosmicTimeParts(1e-12)).toEqual({ key: 'tiny', value: '10⁻¹²' });
    expect(cosmicTimeParts(3e-32)).toEqual({ key: 'tiny', value: '10⁻³²' });
  });

  it('picks the natural unit', () => {
    expect(cosmicTimeParts(1)).toEqual({ key: 'seconds', value: '1' });
    expect(cosmicTimeParts(185)).toEqual({ key: 'minutes', value: '3' });
    expect(cosmicTimeParts(5 * 3600)).toEqual({ key: 'hours', value: '5' });
    expect(cosmicTimeParts(20 * 86400)).toEqual({ key: 'days', value: '20' });
    expect(cosmicTimeParts(5 * YEAR)).toEqual({ key: 'years', value: '5' });
    expect(cosmicTimeParts(380_000 * YEAR)).toEqual({ key: 'thousandYears', value: '380' });
    expect(cosmicTimeParts(120e6 * YEAR)).toEqual({ key: 'millionYears', value: '120' });
    expect(cosmicTimeParts(9.2e9 * YEAR)).toEqual({ key: 'billionYears', value: '9.2' });
  });

  it('never rolls over to a bigger unit by rounding', () => {
    expect(cosmicTimeParts(999_900 * YEAR).key).toBe('thousandYears');
    expect(cosmicTimeParts(59.9)).toEqual({ key: 'seconds', value: '59' });
  });
});

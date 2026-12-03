import { D } from '@/engine';
import { formatNumber } from './format-number';

describe('formatNumber', () => {
  it.each([
    [0, '0'],
    [0.5, '0.5'],
    [0.29, '0.29'],
    [13.225, '13.22'],
    [99.999, '99.99'],
    [100.7, '100'],
    [999.9, '999'],
    [1000, '1K'],
    [1234, '1.23K'],
    [999999, '999.99K'],
    [1e6, '1M'],
    [2.5e9, '2.5B'],
    [1e12, '1T'],
    [5e34, '50Dc'],
  ])('formats %p as %p', (input, expected) => {
    expect(formatNumber(D(input))).toBe(expected);
  });

  it('uses scientific notation beyond the last suffix', () => {
    expect(formatNumber(D('1e36'))).toBe('1e36');
    expect(formatNumber(D('1.5e100'))).toBe('1.5e100');
    expect(formatNumber(D('2.345e5000'))).toBe('2.34e5000');
  });

  it('uses the given decimal separator', () => {
    expect(formatNumber(D(1234), ',')).toBe('1,23K');
    expect(formatNumber(D(0.5), ',')).toBe('0,5');
    expect(formatNumber(D('1.5e100'), ',')).toBe('1,5e100');
  });

  it('shows a dash for invalid numbers', () => {
    expect(formatNumber(D(NaN))).toBe('—');
  });

  it('handles edge cases', () => {
    expect(formatNumber(D(Infinity))).toBe('—');
    expect(formatNumber(D('999.999999999e33'))).toBe('1e36');
    expect(formatNumber(D('9.999999999e40'))).toBe('1e41');
    expect(formatNumber(D(150), ',')).toBe('150');
    expect(formatNumber(D(-1234))).toBe('-1.23K');
    expect(formatNumber(D('1e20000000000')).startsWith('1e')).toBe(true);
  });

  describe('ceil rounding (costs)', () => {
    it.each([
      [13.225, '13.23'],
      [13.22, '13.22'],
      [0.29, '0.29'],
      [100.2, '101'],
      [1234, '1.24K'],
      [999.9, '1K'],
      [1000, '1K'],
      [999999, '1M'],
      [99.999, '100'],
    ])('formats %p as %p', (input, expected) => {
      expect(formatNumber(D(input), '.', 'ceil')).toBe(expected);
    });

    it('handles scientific notation and carries into the next exponent', () => {
      expect(formatNumber(D('1.5e100'), '.', 'ceil')).toBe('1.5e100');
      expect(formatNumber(D('9.999e36'), '.', 'ceil')).toBe('1e37');
      expect(formatNumber(D('999.999e33'), '.', 'ceil')).toBe('1e36');
    });

    it('uses the decimal separator', () => {
      expect(formatNumber(D(1234), ',', 'ceil')).toBe('1,24K');
    });
  });
});

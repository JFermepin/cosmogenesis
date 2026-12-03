import { D, Decimal, isValidDecimal } from './decimal';

describe('decimal', () => {
  it('builds Decimals from numbers and strings', () => {
    expect(D(2).pow(10).toNumber()).toBeCloseTo(1024, 6);
    expect(D('1e500').gt(D('1e400'))).toBe(true);
    expect(D(5)).toBeInstanceOf(Decimal);
  });

  it('round-trips through string', () => {
    const value = D('1.5e1234');
    expect(D(value.toString()).eq(value)).toBe(true);
  });

  it('flags NaN and Infinity as invalid', () => {
    expect(isValidDecimal(D(NaN))).toBe(false);
    expect(isValidDecimal(D(Infinity))).toBe(false);
    expect(isValidDecimal(D(-Infinity))).toBe(false);
    expect(isValidDecimal(D(1).div(0))).toBe(false);
    expect(isValidDecimal(D(0))).toBe(true);
    expect(isValidDecimal(D('1e9999'))).toBe(true);
  });

  it('turns garbage strings into zero (callers must validate strings first)', () => {
    expect(D('abc').eq(0)).toBe(true);
  });
});

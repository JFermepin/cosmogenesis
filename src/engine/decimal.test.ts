import { D, Decimal, isValidDecimal, snapDecimal } from './decimal';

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

describe('snapDecimal', () => {
  it('removes pow noise', () => {
    expect(snapDecimal(D(2).pow(10)).eq(1024)).toBe(true);
    expect(snapDecimal(D(2).pow(5)).eq(32)).toBe(true);
    expect(snapDecimal(D(10).mul(D(1.15).pow(2))).eq(D(13.225))).toBe(true);
  });

  it('passes through huge and invalid values', () => {
    expect(snapDecimal(D('1e500')).eq(D('1e500'))).toBe(true);
    expect(isValidDecimal(snapDecimal(D(NaN)))).toBe(false);
  });
});

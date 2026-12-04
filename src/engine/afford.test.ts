import { D } from './decimal';
import { AFFORD_TOLERANCE, canAfford, spend } from './afford';

describe('canAfford', () => {
  it('accepts a balance equal to or above the cost', () => {
    expect(canAfford(D(100), 100)).toBe(true);
    expect(canAfford(D(101), 100)).toBe(true);
  });

  it('accepts floating-point noise just below the cost', () => {
    expect(canAfford(D(100 - 1e-12), 100)).toBe(true);
    expect(canAfford(D('1e500').mul(1 - 1e-12), '1e500')).toBe(true);
  });

  it('rejects a balance clearly below the cost', () => {
    expect(canAfford(D(99.99), 100)).toBe(false);
    expect(canAfford(D(100).mul(1 - AFFORD_TOLERANCE * 10), 100)).toBe(false);
  });
});

describe('spend', () => {
  it('subtracts the cost', () => {
    expect(spend(D(150), 100).eq(50)).toBe(true);
  });

  it('never goes below zero', () => {
    expect(spend(D(100 - 1e-12), 100).eq(0)).toBe(true);
  });
});

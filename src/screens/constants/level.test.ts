import { signedLevel } from './level';

describe('signedLevel', () => {
  it('shows the sign of the level with a typographic minus', () => {
    expect(signedLevel(2)).toBe('+2');
    expect(signedLevel(0)).toBe('0');
    expect(signedLevel(-3)).toBe('−3');
  });
});

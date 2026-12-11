import { CONTEMPLATE_AFTER_MS, shouldContemplate } from './contemplate';

describe('contemplate', () => {
  it('lowers the sheet after a while without touches', () => {
    expect(shouldContemplate(CONTEMPLATE_AFTER_MS, 0, false, 'mid')).toBe(true);
    expect(shouldContemplate(CONTEMPLATE_AFTER_MS - 1, 0, false, 'mid')).toBe(false);
  });

  it('does nothing when blocked or already low', () => {
    expect(shouldContemplate(1e9, 0, true, 'mid')).toBe(false);
    expect(shouldContemplate(1e9, 0, false, 'low')).toBe(false);
  });
});

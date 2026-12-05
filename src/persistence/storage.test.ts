import { createMemoryStorage } from './storage';

describe('memory storage', () => {
  it('stores and reads strings', () => {
    const s = createMemoryStorage();
    expect(s.getString('k')).toBeUndefined();
    s.set('k', 'v');
    expect(s.getString('k')).toBe('v');
  });

  it('can start with data', () => {
    expect(createMemoryStorage({ a: '1' }).getString('a')).toBe('1');
  });
});

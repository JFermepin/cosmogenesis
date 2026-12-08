const mockMmkvLoaded = jest.fn();
let mockExpoGo = false;

jest.mock('expo', () => ({ isRunningInExpoGo: () => mockExpoGo }));
jest.mock('@/persistence/mmkv-storage', () => {
  mockMmkvLoaded();
  return { createMmkvStorage: () => ({ getString: () => 'mmkv', set: () => {} }) };
});
jest.mock('@/persistence/expo-go-storage', () => ({
  createExpoGoStorage: () => ({ getString: () => 'expo-go', set: () => {} }),
}));

const load = () => (require('./app-storage') as typeof import('./app-storage')).appStorage();

beforeEach(() => {
  jest.resetModules();
  mockMmkvLoaded.mockClear();
});

describe('appStorage', () => {
  it('uses MMKV in our own builds', () => {
    mockExpoGo = false;
    expect(load().getString('x')).toBe('mmkv');
  });

  it('does not even load MMKV in Expo Go, which does not include it', () => {
    mockExpoGo = true;
    expect(load().getString('x')).toBe('expo-go');
    expect(mockMmkvLoaded).not.toHaveBeenCalled();
  });
});

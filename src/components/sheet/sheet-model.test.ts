import { INITIAL_SHEET, back, selectSection, snapHeight, toggleHandle, lower } from './sheet-model';

describe('sheet model', () => {
  it('starts low on Generate', () => {
    expect(INITIAL_SHEET).toEqual({ height: 'low', section: 'generate' });
  });

  it('opening Generate or Upgrades goes at least to mid; Constants and Journal to high', () => {
    expect(selectSection(INITIAL_SHEET, 'upgrades')).toEqual({
      section: 'upgrades',
      height: 'mid',
    });
    expect(selectSection(INITIAL_SHEET, 'journal')).toEqual({ section: 'journal', height: 'high' });
    expect(selectSection({ section: 'journal', height: 'high' }, 'generate')).toEqual({
      section: 'generate',
      height: 'high',
    });
  });

  it('the handle toggles between low and mid', () => {
    expect(toggleHandle(INITIAL_SHEET).height).toBe('mid');
    expect(toggleHandle({ ...INITIAL_SHEET, height: 'mid' }).height).toBe('low');
    expect(toggleHandle({ ...INITIAL_SHEET, height: 'high' }).height).toBe('low');
  });

  it('back goes down one step, and returns null when already low', () => {
    expect(back({ ...INITIAL_SHEET, height: 'high' })!.height).toBe('mid');
    expect(back({ ...INITIAL_SHEET, height: 'mid' })!.height).toBe('low');
    expect(back(INITIAL_SHEET)).toBeNull();
  });

  it('lower always goes to low and keeps the section', () => {
    expect(lower({ section: 'journal', height: 'high' })).toEqual({
      section: 'journal',
      height: 'low',
    });
  });

  it('snaps to the nearest height, pushed by the release velocity', () => {
    const offsets = { high: 100, mid: 400, low: 700 };
    expect(snapHeight(offsets, 380, 0)).toBe('mid');
    expect(snapHeight(offsets, 520, 0)).toBe('mid');
    expect(snapHeight(offsets, 520, 1500)).toBe('low');
    expect(snapHeight(offsets, 300, -1500)).toBe('high');
  });
});

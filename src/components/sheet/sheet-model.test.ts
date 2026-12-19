import {
  INITIAL_SHEET,
  back,
  contentBottomInset,
  lower,
  selectSection,
  snapHeight,
  step,
  toggleHandle,
} from './sheet-model';

describe('sheet model', () => {
  it('starts low on Generate', () => {
    expect(INITIAL_SHEET).toEqual({ height: 'low', section: 'generate' });
  });

  it('opening any section goes at least to mid', () => {
    expect(selectSection(INITIAL_SHEET, 'upgrades')).toEqual({
      section: 'upgrades',
      height: 'mid',
    });
    expect(selectSection(INITIAL_SHEET, 'journal')).toEqual({ section: 'journal', height: 'mid' });
    expect(selectSection(INITIAL_SHEET, 'constants')).toEqual({
      section: 'constants',
      height: 'mid',
    });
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

  it('step moves one height up or down and stops at the ends', () => {
    expect(step(INITIAL_SHEET, 'up').height).toBe('mid');
    expect(step({ ...INITIAL_SHEET, height: 'mid' }, 'up').height).toBe('high');
    expect(step({ ...INITIAL_SHEET, height: 'high' }, 'up').height).toBe('high');
    expect(step({ ...INITIAL_SHEET, height: 'high' }, 'down').height).toBe('mid');
    expect(step(INITIAL_SHEET, 'down')).toEqual(INITIAL_SHEET);
    expect(step({ section: 'journal', height: 'mid' }, 'up').section).toBe('journal');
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

describe('contentBottomInset', () => {
  it('reserves the hidden part only while the sheet rests at low or mid', () => {
    expect(contentBottomInset('low', false, 400)).toBe(400);
    expect(contentBottomInset('mid', false, 400)).toBe(400);
    expect(contentBottomInset('high', false, 400)).toBe(0);
  });

  it('gives the content its full height while the sheet is being dragged', () => {
    // Arrastrando desde media o baja hacia arriba, la hoja crece: el contenido no puede quedar
    // recortado al tamaño de la altura de reposo (todavía no cambió `height`).
    for (const height of ['low', 'mid', 'high'] as const) {
      expect(contentBottomInset(height, true, 400)).toBe(0);
    }
  });
});

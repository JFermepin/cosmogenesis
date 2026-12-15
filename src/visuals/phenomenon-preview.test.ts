import {
  PREVIEW_CATCH_MS,
  PREVIEW_STAGGER_MS,
  startPhenomenonPreview,
  stopPhenomenonPreview,
  usePreviewPhenomenon,
} from './phenomenon-preview';
import { phenomenonSpot } from './phenomenon-spot';

const makeDeps = (occupied: () => readonly number[] = () => []) => ({
  occupiedSlots: jest.fn(occupied),
  emit: jest.fn(),
  zoneToCanvas: jest.fn((p: { x: number; y: number }) => ({ x: p.x * 100, y: p.y * 100 })),
});

describe('phenomenon preview', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    stopPhenomenonPreview();
    jest.useRealTimers();
  });

  it('shows the phenomenon and bursts it at its spot after the catch time', () => {
    const deps = makeDeps();
    startPhenomenonPreview('stellar', deps);
    const shown = usePreviewPhenomenon.getState().phenomena[0];
    expect(shown?.era).toBe('stellar');
    expect(shown?.preview).toBe(true);
    jest.advanceTimersByTime(PREVIEW_CATCH_MS - 1);
    expect(deps.emit).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    const spot = phenomenonSpot(shown!.id, shown!.slot);
    expect(deps.emit).toHaveBeenCalledTimes(1);
    expect(deps.emit).toHaveBeenCalledWith({
      type: 'phenomenonCaught',
      era: 'stellar',
      x: spot.x * 100,
      y: spot.y * 100,
      slot: 0,
    });
    expect(usePreviewPhenomenon.getState().phenomena).toEqual([]);
  });

  it('a quick second request cancels the first: only the last one bursts', () => {
    const deps = makeDeps();
    startPhenomenonPreview('quantum', deps);
    const first = usePreviewPhenomenon.getState().phenomena[0];
    jest.advanceTimersByTime(1000);
    startPhenomenonPreview('stellar', deps);
    const second = usePreviewPhenomenon.getState().phenomena[0];
    expect(second?.id).not.toBe(first?.id);
    jest.advanceTimersByTime(PREVIEW_CATCH_MS + 100);
    expect(deps.emit).toHaveBeenCalledTimes(1);
    expect(deps.emit).toHaveBeenCalledWith(expect.objectContaining({ era: 'stellar' }));
  });

  it('stop before the catch time emits nothing and leaves no phenomenon', () => {
    const deps = makeDeps();
    startPhenomenonPreview('nucleosynthesis', deps);
    stopPhenomenonPreview();
    expect(usePreviewPhenomenon.getState().phenomena).toEqual([]);
    jest.advanceTimersByTime(PREVIEW_CATCH_MS * 2);
    expect(deps.emit).not.toHaveBeenCalled();
  });

  it('uses negative ids, which never collide with the unsigned ids of real phenomena', () => {
    startPhenomenonPreview('quantum', makeDeps());
    expect(usePreviewPhenomenon.getState().phenomena[0].id).toBeLessThan(0);
    const spot = phenomenonSpot(usePreviewPhenomenon.getState().phenomena[0].id, 0);
    expect(spot.x).toBeGreaterThanOrEqual(0.2);
    expect(spot.x).toBeLessThanOrEqual(0.8);
  });

  it('"several" shows the three kinds in distinct quadrants and bursts them one by one', () => {
    const deps = makeDeps();
    startPhenomenonPreview('several', deps);
    const shown = usePreviewPhenomenon.getState().phenomena;
    expect(shown.map((p) => p.era)).toEqual(['quantum', 'nucleosynthesis', 'stellar']);
    expect(new Set(shown.map((p) => p.slot)).size).toBe(3);
    expect(new Set(shown.map((p) => p.id)).size).toBe(3);
    expect(shown.every((p) => p.id < 0 && p.preview === true)).toBe(true);
    jest.advanceTimersByTime(PREVIEW_CATCH_MS);
    expect(deps.emit).toHaveBeenCalledTimes(1);
    expect(usePreviewPhenomenon.getState().phenomena.map((p) => p.era)).toEqual([
      'nucleosynthesis',
      'stellar',
    ]);
    jest.advanceTimersByTime(PREVIEW_STAGGER_MS);
    expect(deps.emit).toHaveBeenCalledTimes(2);
    jest.advanceTimersByTime(PREVIEW_STAGGER_MS);
    expect(deps.emit.mock.calls.map(([e]) => [e.era, e.slot])).toEqual(
      shown.map((p) => [p.era, p.slot]),
    );
    expect(usePreviewPhenomenon.getState().phenomena).toEqual([]);
  });

  it('stopping or requesting another cuts every pending burst and timer', () => {
    const deps = makeDeps();
    startPhenomenonPreview('several', deps);
    jest.advanceTimersByTime(PREVIEW_CATCH_MS);
    stopPhenomenonPreview();
    expect(jest.getTimerCount()).toBe(0);
    jest.advanceTimersByTime(PREVIEW_CATCH_MS * 5);
    expect(deps.emit).toHaveBeenCalledTimes(1);
    startPhenomenonPreview('several', deps);
    startPhenomenonPreview('stellar', deps);
    expect(jest.getTimerCount()).toBe(1);
    jest.advanceTimersByTime(PREVIEW_CATCH_MS * 5);
    expect(deps.emit).toHaveBeenCalledTimes(2);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('picks free quadrants when it starts: a real phenomenon keeps its own', () => {
    startPhenomenonPreview(
      'several',
      makeDeps(() => [0, 2]),
    );
    const shown = usePreviewPhenomenon.getState().phenomena;
    expect(shown.map((p) => p.slot)).toEqual([1, 3]);
    expect(shown.map((p) => p.era)).toEqual(['quantum', 'nucleosynthesis']);
    startPhenomenonPreview(
      'stellar',
      makeDeps(() => [0]),
    );
    expect(usePreviewPhenomenon.getState().phenomena.map((p) => p.slot)).toEqual([1]);
    startPhenomenonPreview(
      'stellar',
      makeDeps(() => [0, 1, 2, 3]),
    );
    expect(usePreviewPhenomenon.getState().phenomena).toEqual([]);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('does not burst where a real phenomenon took the quadrant in the meantime', () => {
    let occupied: readonly number[] = [];
    const deps = makeDeps(() => occupied);
    startPhenomenonPreview('quantum', deps);
    const slot = usePreviewPhenomenon.getState().phenomena[0].slot;
    occupied = [slot];
    jest.advanceTimersByTime(PREVIEW_CATCH_MS);
    expect(deps.emit).not.toHaveBeenCalled();
    expect(usePreviewPhenomenon.getState().phenomena).toEqual([]);
  });
});

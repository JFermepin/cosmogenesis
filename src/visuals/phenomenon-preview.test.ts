import {
  PREVIEW_CATCH_MS,
  startPhenomenonPreview,
  stopPhenomenonPreview,
  usePreviewPhenomenon,
} from './phenomenon-preview';
import { phenomenonSpot } from './phenomenon-spot';

const makeDeps = () => ({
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
    const shown = usePreviewPhenomenon.getState().phenomenon;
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
    expect(usePreviewPhenomenon.getState().phenomenon).toBeNull();
  });

  it('a quick second request cancels the first: only the last one bursts', () => {
    const deps = makeDeps();
    startPhenomenonPreview('quantum', deps);
    const first = usePreviewPhenomenon.getState().phenomenon;
    jest.advanceTimersByTime(1000);
    startPhenomenonPreview('stellar', deps);
    const second = usePreviewPhenomenon.getState().phenomenon;
    expect(second?.id).not.toBe(first?.id);
    jest.advanceTimersByTime(PREVIEW_CATCH_MS + 100);
    expect(deps.emit).toHaveBeenCalledTimes(1);
    expect(deps.emit).toHaveBeenCalledWith(expect.objectContaining({ era: 'stellar' }));
  });

  it('stop before the catch time emits nothing and leaves no phenomenon', () => {
    const deps = makeDeps();
    startPhenomenonPreview('nucleosynthesis', deps);
    stopPhenomenonPreview();
    expect(usePreviewPhenomenon.getState().phenomenon).toBeNull();
    jest.advanceTimersByTime(PREVIEW_CATCH_MS * 2);
    expect(deps.emit).not.toHaveBeenCalled();
  });

  it('uses negative ids, which never collide with the unsigned ids of real phenomena', () => {
    startPhenomenonPreview('quantum', makeDeps());
    expect(usePreviewPhenomenon.getState().phenomenon!.id).toBeLessThan(0);
    const spot = phenomenonSpot(usePreviewPhenomenon.getState().phenomenon!.id, 0);
    expect(spot.x).toBeGreaterThanOrEqual(0.2);
    expect(spot.x).toBeLessThanOrEqual(0.8);
  });
});

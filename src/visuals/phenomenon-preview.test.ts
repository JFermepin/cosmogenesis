import {
  PREVIEW_CATCH_MS,
  playPhenomenonPreview,
  usePreviewPhenomenon,
} from './phenomenon-preview';

describe('playPhenomenonPreview', () => {
  it('shows the phenomenon and bursts it later, without touching the game', () => {
    const runs: (() => void)[] = [];
    const deps = {
      emit: jest.fn(),
      schedule: jest.fn((run: () => void, ms: number) => {
        expect(ms).toBe(PREVIEW_CATCH_MS);
        runs.push(run);
      }),
      zoneToCanvas: jest.fn((p: { x: number; y: number }) => ({ x: p.x * 100, y: p.y * 100 })),
    };
    playPhenomenonPreview('stellar', deps);
    const shown = usePreviewPhenomenon.getState().phenomenon;
    expect(shown?.era).toBe('stellar');
    runs[0]();
    expect(usePreviewPhenomenon.getState().phenomenon).toBeNull();
    expect(deps.emit).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'phenomenonCaught', era: 'stellar' }),
    );
  });
});

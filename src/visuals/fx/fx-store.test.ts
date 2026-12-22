import { FX_CAPS, addFx, useFxStore, type FxItem } from './fx-store';
import { TITLE_MS } from './title-timing';

const float = (id: number): FxItem => ({
  id,
  kind: 'float',
  at: { x: 0, y: 0 },
  text: '+1',
  size: 26,
  tone: 'gain',
});
const projectile = (id: number, land = jest.fn()): FxItem => ({
  id,
  kind: 'projectile',
  from: { x: 0, y: 0 },
  to: { x: 1, y: 1 },
  land,
});

describe('addFx', () => {
  it('drops the oldest item of the same kind past its cap', () => {
    let items: FxItem[] = [];
    for (let i = 1; i <= FX_CAPS.float + 1; i++) items = addFx(items, float(i)).items;
    expect(items).toHaveLength(FX_CAPS.float);
    expect(items[0].id).toBe(2);
  });

  it('does not count other kinds against the cap', () => {
    let items: FxItem[] = [projectile(100)];
    for (let i = 1; i <= FX_CAPS.float; i++) items = addFx(items, float(i)).items;
    expect(items).toHaveLength(FX_CAPS.float + 1);
  });

  it('returns the dropped item so a projectile can land at once', () => {
    let items: FxItem[] = [];
    for (let i = 1; i <= FX_CAPS.projectile; i++) items = addFx(items, projectile(i)).items;
    const result = addFx(items, projectile(99));
    expect(result.dropped?.id).toBe(1);
  });
});

describe('useFxStore trail cap', () => {
  it('bumps the counter of a trail pushed out by the cap', () => {
    useFxStore.setState({ items: [], bumps: {} });
    const trail = { kind: 'trail' as const, from: { x: 0, y: 0 }, to: { x: 1, y: 1 } };
    for (let i = 0; i < FX_CAPS.trail; i++)
      useFxStore.getState().add({ ...trail, resource: 'energy' });
    expect(useFxStore.getState().bumps.energy).toBeUndefined();
    useFxStore.getState().add({ ...trail, resource: 'energy' });
    expect(useFxStore.getState().bumps.energy).toBe(1);
  });
});

describe('useFxStore title cap', () => {
  const title = (text: string) => ({
    kind: 'title' as const,
    text,
    tone: 'era' as const,
    size: 38,
  });
  const texts = () =>
    useFxStore
      .getState()
      .items.filter((item) => item.kind === 'title')
      .map((item) => (item.kind === 'title' ? item.text : ''));

  beforeEach(() => useFxStore.setState({ items: [], bumps: {}, waitingTitles: [] }));

  it('a title past the cap waits instead of pushing out one that is showing', () => {
    for (const text of ['a', 'b', 'c']) useFxStore.getState().add(title(text));
    expect(texts()).toEqual(['a', 'b']);
    expect(useFxStore.getState().waitingTitles).toHaveLength(1);
  });

  it('the waiting title shows when one finishes', () => {
    for (const text of ['a', 'b', 'c']) useFxStore.getState().add(title(text));
    const first = useFxStore.getState().items[0];
    useFxStore.getState().remove(first.id);
    expect(texts()).toEqual(['b', 'c']);
    expect(useFxStore.getState().waitingTitles).toEqual([]);
  });

  it('a crunch empties the waiting titles', () => {
    for (const text of ['a', 'b', 'c']) useFxStore.getState().add(title(text));
    useFxStore.getState().clearWaitingTitles();
    expect(useFxStore.getState().waitingTitles).toEqual([]);
  });

  it('drops a waiting title that waited longer than a title lasts', () => {
    const now = jest.spyOn(performance, 'now');
    now.mockReturnValue(1000);
    for (const text of ['a', 'b', 'c']) useFxStore.getState().add(title(text));
    now.mockReturnValue(1000 + TITLE_MS.milestone + 1);
    useFxStore.getState().remove(useFxStore.getState().items[0].id);
    expect(texts()).toEqual(['b']);
    now.mockRestore();
  });
});

describe('useFxStore time labels', () => {
  beforeEach(() => useFxStore.setState({ timeLabels: null }));

  it('shows the first label, rolls to the next and stops at the last', () => {
    useFxStore.getState().showTimeLabels(['a', 'b', 'c']);
    expect(useFxStore.getState().timeLabels).toEqual({ labels: ['a', 'b', 'c'], index: 0 });
    useFxStore.getState().rollTimeLabel();
    useFxStore.getState().rollTimeLabel();
    useFxStore.getState().rollTimeLabel();
    expect(useFxStore.getState().timeLabels?.index).toBe(2);
  });

  it('hides them and ignores a roll when none are shown', () => {
    useFxStore.getState().rollTimeLabel();
    expect(useFxStore.getState().timeLabels).toBeNull();
    useFxStore.getState().showTimeLabels(['a']);
    useFxStore.getState().hideTimeLabels();
    expect(useFxStore.getState().timeLabels).toBeNull();
  });

  it('ignores an empty list', () => {
    useFxStore.getState().showTimeLabels([]);
    expect(useFxStore.getState().timeLabels).toBeNull();
  });
});

describe('useFxStore title subtitle', () => {
  it('keeps the optional subtitle of a title', () => {
    useFxStore.setState({ items: [], waitingTitles: [] });
    useFxStore.getState().add({ kind: 'title', text: 'T', subtitle: 'S', tone: 'era', size: 38 });
    const [item] = useFxStore.getState().items;
    expect(item.kind === 'title' && item.subtitle).toBe('S');
  });
});

describe('useFxStore cosmic clock', () => {
  it('turns on and off', () => {
    useFxStore.getState().setCosmicClock(true);
    expect(useFxStore.getState().cosmicClock).toBe(true);
    useFxStore.getState().setCosmicClock(false);
    expect(useFxStore.getState().cosmicClock).toBe(false);
  });

  it('goes off when the sequence closes and hides its labels', () => {
    useFxStore.setState({ timeLabels: null });
    useFxStore.getState().setCosmicClock(true);
    useFxStore.getState().hideTimeLabels();
    expect(useFxStore.getState().cosmicClock).toBe(false);
  });
});

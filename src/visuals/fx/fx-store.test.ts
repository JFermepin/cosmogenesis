import { FX_CAPS, addFx, useFxStore, type FxItem } from './fx-store';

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

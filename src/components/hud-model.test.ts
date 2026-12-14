import type { ResourceId } from '@/engine';
import { heroResource, stripResources } from './hud-model';

const QUANTUM: ResourceId[] = ['energy', 'quark', 'hadron'];
const STELLAR: ResourceId[] = ['gas', 'star', 'carbon', 'oxygen'];

describe('heroResource', () => {
  it('is the tap resource of the era when it is visible', () => {
    expect(heroResource('quantum', QUANTUM)).toBe('energy');
    expect(heroResource('nucleosynthesis', ['hadron', 'hydrogen', 'helium'])).toBe('hydrogen');
    expect(heroResource('stellar', STELLAR)).toBe('gas');
  });

  it('falls back to the first visible resource of the era', () => {
    expect(heroResource('nucleosynthesis', ['hadron'])).toBe('hadron');
    expect(heroResource('planet', ['heavyElement'])).toBe('heavyElement');
  });

  it('is null with no visible resources', () => {
    expect(heroResource('quantum', [])).toBeNull();
  });
});

describe('stripResources', () => {
  it('lists the visible resources except the hero, in order', () => {
    expect(stripResources('quantum', QUANTUM)).toEqual(['quark', 'hadron']);
    expect(stripResources('stellar', STELLAR)).toEqual(['star', 'carbon', 'oxygen']);
  });

  it('is empty when the hero is the only resource', () => {
    expect(stripResources('quantum', ['energy'])).toEqual([]);
    expect(stripResources('quantum', [])).toEqual([]);
  });
});

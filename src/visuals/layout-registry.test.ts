import {
  anchorCenter,
  anchorRect,
  clearAnchor,
  setAnchor,
  setCanvasFrame,
} from './layout-registry';

jest.mock('./visual-bus', () => ({ cosmosLayout: { set: jest.fn() } }));

const rect = (x: number) => ({ x, y: 100, width: 40, height: 20 });

describe('resource anchors', () => {
  beforeEach(() => setCanvasFrame({ x: 10, y: 50, width: 400, height: 800 }));

  it('returns the center in canvas coordinates, or null when unknown', () => {
    expect(anchorCenter('resource:none')).toBeNull();
    setAnchor('resource:a', rect(30), 'bar1');
    expect(anchorCenter('resource:a')).toEqual({ x: 40, y: 60 });
    clearAnchor('resource:a', 'bar1');
  });

  it('only the current owner can clear an anchor', () => {
    setAnchor('resource:b', rect(30), 'universe');
    setAnchor('resource:b', rect(50), 'upgrades');
    clearAnchor('resource:b', 'universe');
    expect(anchorCenter('resource:b')).toEqual({ x: 60, y: 60 });
    clearAnchor('resource:b', 'upgrades');
    expect(anchorCenter('resource:b')).toBeNull();
  });
});

describe('anchorRect', () => {
  it('returns the window rect as stored, or null when unknown', () => {
    expect(anchorRect('tutorial:none')).toBeNull();
    setAnchor('tutorial:x', rect(30), 'owner');
    expect(anchorRect('tutorial:x')).toEqual(rect(30));
    clearAnchor('tutorial:x', 'owner');
    expect(anchorRect('tutorial:x')).toBeNull();
  });
});

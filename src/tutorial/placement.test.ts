import { holdWhileSheetMoves, placeBubble } from './placement';

const screen = { width: 400, height: 800 };
const bubble = { width: 260, height: 90 };
const base = { screen, bubble, fallbackTop: 120, margin: 8, arrow: 28 };

describe('placeBubble', () => {
  it('puts the bubble above the anchor with a down arrow when there is room', () => {
    const p = placeBubble({ ...base, anchor: { x: 150, y: 400, width: 100, height: 40 } });
    expect(p.arrow).toBe('down');
    expect(p.arrowX).toBe(200);
    expect(p.left).toBe(70);
    expect(p.top + bubble.height + base.arrow).toBeLessThanOrEqual(400);
    expect(p.arrowY).toBe(400 - base.arrow);
  });

  it('goes below with an up arrow when the anchor is at the top', () => {
    const p = placeBubble({ ...base, anchor: { x: 150, y: 20, width: 100, height: 40 } });
    expect(p.arrow).toBe('up');
    expect(p.top).toBe(60 + base.arrow);
    expect(p.arrowY).toBe(60);
  });

  it('clamps the bubble to the screen margins', () => {
    const left = placeBubble({ ...base, anchor: { x: 0, y: 400, width: 20, height: 20 } });
    expect(left.left).toBe(8);
    const right = placeBubble({ ...base, anchor: { x: 380, y: 400, width: 20, height: 20 } });
    expect(right.left).toBe(400 - 260 - 8);
  });

  it('shrinks the bubble on a narrow screen', () => {
    const p = placeBubble({ ...base, screen: { width: 200, height: 800 }, anchor: null });
    expect(p.width).toBe(184);
    expect(p.left).toBe(8);
  });

  it('treats an anchor below the screen (sheet lowered) as no anchor', () => {
    const p = placeBubble({ ...base, anchor: { x: 150, y: 795, width: 100, height: 40 } });
    expect(p.arrow).toBeNull();
    expect(p.top).toBe(120);
  });

  it('with no anchor sits centered at the fallback height and has no arrow', () => {
    const p = placeBubble({ ...base, anchor: null });
    expect(p.arrow).toBeNull();
    expect(p.left).toBe(70);
    expect(p.top).toBe(120);
  });
});

describe('holdWhileSheetMoves', () => {
  it('hides the anchors inside the sheet while it is dragged or settling', () => {
    for (const anchor of [
      'section:generate',
      'section:upgrades',
      'buy:fluctuation',
      'buy:strongerFluctuations',
    ] as const) {
      expect(holdWhileSheetMoves(anchor, true, false)).toBe(true);
      expect(holdWhileSheetMoves(anchor, false, true)).toBe(true);
      expect(holdWhileSheetMoves(anchor, false, false)).toBe(false);
    }
  });

  it('never hides the anchors that do not move with the sheet', () => {
    for (const anchor of ['cosmos', 'hud:rate'] as const) {
      expect(holdWhileSheetMoves(anchor, true, true)).toBe(false);
    }
  });
});

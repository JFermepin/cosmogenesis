import { dragTo, settlePage, travelFrame, jumpPlan, textOpacity, sceneShift } from './travel';

describe('travelFrame', () => {
  it('shows a whole page fully', () => {
    expect(travelFrame(3)).toEqual({ index: 3, offset: 0, fade: 1 });
    expect(travelFrame(0)).toEqual({ index: 0, offset: 0, fade: 1 });
  });

  it('swaps the scene halfway, while it is faded out', () => {
    expect(travelFrame(3.5).fade).toBe(0);
    expect(travelFrame(3.49).index).toBe(3);
    expect(travelFrame(3.51).index).toBe(4);
    expect(travelFrame(3.49).fade).toBe(0);
    expect(travelFrame(3.51).fade).toBe(0);
  });

  it('gives the offset of the scene from the screen, in pages', () => {
    expect(travelFrame(3.25).offset).toBeCloseTo(-0.25);
    expect(travelFrame(3.75).offset).toBeCloseTo(0.25);
    expect(travelFrame(-0.3)).toMatchObject({ index: 0 });
    expect(travelFrame(-0.3).offset).toBeCloseTo(0.3);
  });

  it('fades down without a jump from the page to halfway', () => {
    let last = travelFrame(3).fade;
    for (let pos = 3.01; pos <= 3.5; pos += 0.01) {
      const { fade } = travelFrame(pos);
      expect(fade).toBeLessThanOrEqual(last);
      expect(last - fade).toBeLessThan(0.03);
      last = fade;
    }
    expect(last).toBeLessThan(0.02);
  });
});

describe('settlePage', () => {
  it('goes to the nearest page without velocity', () => {
    expect(settlePage(2, 2.4, 0, 9)).toBe(2);
    expect(settlePage(2, 2.6, 0, 9)).toBe(3);
    expect(settlePage(2, 1.4, 0.9, 9)).toBe(1);
    expect(settlePage(2, 2.2, -0.9, 9)).toBe(2);
  });

  it('goes to the next page in the direction of a fling', () => {
    expect(settlePage(2, 2.1, 1, 9)).toBe(3);
    expect(settlePage(2, 1.9, -1, 9)).toBe(1);
    expect(settlePage(2, 1.8, 3, 9)).toBe(2);
    expect(settlePage(2, 2.2, -3, 9)).toBe(2);
  });

  it('never moves more than one page from where the drag started', () => {
    expect(settlePage(2, 4.8, 0, 9)).toBe(3);
    expect(settlePage(2, 3, 9, 9)).toBe(3);
    expect(settlePage(2, 0.1, 0, 9)).toBe(1);
    expect(settlePage(2, 1, -9, 9)).toBe(1);
  });

  it('counts from the nearest page when grabbed during a previous travel', () => {
    expect(settlePage(2.99, 3.6, 0, 9)).toBe(4);
    expect(settlePage(2.87, 3.17, 3, 9)).toBe(4);
  });

  it('stays inside the pages', () => {
    expect(settlePage(0, -0.3, -5, 9)).toBe(0);
    expect(settlePage(8, 8.3, 5, 9)).toBe(8);
    expect(settlePage(0, 0, 0, 1)).toBe(0);
  });

  it('is always a whole page, even if the drag started between two', () => {
    for (const velocity of [-4, -0.5, 0, 0.5, 4]) {
      for (let pos = -0.3; pos <= 8.3; pos += 0.13) {
        const page = settlePage(2.4, pos, velocity, 9);
        expect(Number.isInteger(page)).toBe(true);
        expect(page).toBeGreaterThanOrEqual(1);
        expect(page).toBeLessThanOrEqual(3);
      }
    }
  });
});

describe('dragTo', () => {
  it('moves forward when dragging left and back when dragging right', () => {
    expect(dragTo(2, -180, 360, 9)).toBeCloseTo(2.5);
    expect(dragTo(2, 90, 360, 9)).toBeCloseTo(1.75);
    expect(dragTo(2, 0, 360, 9)).toBe(2);
  });

  it('moves a third past either end', () => {
    expect(dragTo(0, 180, 360, 9)).toBeCloseTo(-0.5 / 3);
    expect(dragTo(8, -180, 360, 9)).toBeCloseTo(8 + 0.5 / 3);
  });

  it('never goes more than 0.3 pages past an end', () => {
    expect(dragTo(0, 3600, 360, 9)).toBeCloseTo(-0.3);
    expect(dragTo(8, -3600, 360, 9)).toBeCloseTo(8.3);
  });

  it('stays put while the width is unknown', () => {
    expect(dragTo(2, -50, 0, 9)).toBe(2);
  });
});

describe('dragTo from a position already past an end', () => {
  it.each([-0.3, -0.1, 2.4, 7.2])('does not jump when the finger has not moved (%s)', (start) => {
    expect(dragTo(start, 0, 360, 8)).toBeCloseTo(start);
  });
});

describe('settlePage from a position past an end', () => {
  it('still reaches the neighbouring page', () => {
    expect(settlePage(-0.3, 0.8, 0, 8)).toBe(1);
    expect(settlePage(7.3, 6.2, 0, 8)).toBe(6);
  });
});

describe('jumpPlan', () => {
  it('is null for a neighbour page, which just animates', () => {
    expect(jumpPlan(3, 4)).toBeNull();
    expect(jumpPlan(3, 2)).toBeNull();
    expect(jumpPlan(3.4, 4)).toBeNull();
    expect(jumpPlan(3, 3)).toBeNull();
  });

  it('leaves half a page and arrives from half a page, both with the scene invisible', () => {
    for (const [from, target] of [
      [1, 6],
      [7, 0],
    ]) {
      const plan = jumpPlan(from, target)!;
      expect(travelFrame(plan.leave)).toMatchObject({ index: from, fade: 0 });
      expect(travelFrame(plan.arrive)).toMatchObject({ index: target, fade: 0 });
    }
  });
});

describe('textOpacity', () => {
  it('follows the scene fade once the rendered page is the one in view', () => {
    expect(textOpacity(3, 3)).toBe(1);
    expect(textOpacity(3.2, 3)).toBe(travelFrame(3.2).fade);
  });

  it('hides the text while it still belongs to another page', () => {
    expect(textOpacity(3.6, 3)).toBe(0);
    expect(textOpacity(6, 3)).toBe(0);
  });
});

describe('sceneShift', () => {
  it('moves with the scene of the page in view', () => {
    expect(sceneShift(3, 360)).toBe(0);
    expect(sceneShift(3.25, 360)).toBe(-90);
    expect(sceneShift(2.75, 360)).toBe(90);
  });
});

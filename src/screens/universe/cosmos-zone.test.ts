import { cosmosZoneHeight } from './cosmos-zone-height';

describe('cosmosZoneHeight', () => {
  it('is 196 on tall phones', () => expect(cosmosZoneHeight(900)).toBe(196));
  it('shrinks with the screen but never below 140', () => {
    expect(cosmosZoneHeight(700)).toBe(168);
    expect(cosmosZoneHeight(480)).toBe(140);
  });
});

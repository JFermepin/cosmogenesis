import { durationParts } from './format-duration';

describe('durationParts', () => {
  it.each([
    [0, { key: 'seconds', hours: 0, minutes: 0, seconds: 0 }],
    [59.9, { key: 'seconds', hours: 0, minutes: 0, seconds: 59 }],
    [60, { key: 'minutes', hours: 0, minutes: 1, seconds: 0 }],
    [3599, { key: 'minutes', hours: 0, minutes: 59, seconds: 59 }],
    [3600, { key: 'hours', hours: 1, minutes: 0, seconds: 0 }],
    [3660, { key: 'hoursMinutes', hours: 1, minutes: 1, seconds: 0 }],
    [8 * 3600, { key: 'hours', hours: 8, minutes: 0, seconds: 0 }],
    [8 * 3600 + 125, { key: 'hoursMinutes', hours: 8, minutes: 2, seconds: 5 }],
  ])('%p s', (input, expected) => {
    expect(durationParts(input)).toEqual(expected);
  });
});

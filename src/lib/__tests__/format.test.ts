import {formatClock} from '../format';

describe('formatClock', () => {
  it.each([
    ['2026-12-25T07:51:00-06:00', '7:51 AM'],
    ['2026-12-25T00:05:00-06:00', '12:05 AM'],
    ['2026-07-01T12:30:00-05:00', '12:30 PM'],
    ['2026-07-01T23:09:00.000-05:00', '11:09 PM'],
  ])('reads %s as local time', (iso, expected) => {
    expect(formatClock(iso)).toBe(expected);
  });

  it('refuses a time without a local offset', () => {
    expect(formatClock('2026-12-25T13:51:00Z')).toBeNull();
    expect(formatClock('soon')).toBeNull();
  });
});

import {chicagoDay, clock, dayBounds, distanceLabel, groupEvents, hasStarted, upcomingDays, whenLabel} from '../events';

const event = (title: string, startsAt: string, endsAt: string | null = null, more = {}) =>
  ({
    type: 'Feature',
    geometry: {type: 'Point', coordinates: [-87.6, 41.9]},
    properties: {
      id: title + startsAt, title, startsAt, endsAt, venueName: 'Hall', placeId: null, source: 'ticketmaster', url: null, free: null, ...more,
    },
  }) as any;
const collect = (...features: any[]) => ({type: 'FeatureCollection', features}) as any;
const DAY = '2026-12-26';
const MORNING = Date.parse('2026-12-26T12:00:00Z');

it('uses Chicago days in winter and summer, and when the clocks change', () => {
  expect(chicagoDay(Date.parse('2026-12-26T05:59:00Z'))).toBe('2026-12-25');
  expect(dayBounds(DAY)).toEqual({
    start: Date.parse('2026-12-26T06:00:00Z'),
    end: Date.parse('2026-12-27T06:00:00Z'),
  });
  expect(dayBounds('2026-07-04').start).toBe(Date.parse('2026-07-04T05:00:00Z'));
  expect(dayBounds('2026-03-08')).toEqual({
    start: Date.parse('2026-03-08T06:00:00Z'),
    end: Date.parse('2026-03-09T05:00:00Z'),
  });
});

it('lists today and the days after it', () => {
  expect(upcomingDays(Date.parse('2026-12-26T02:00:00Z'), 3)).toEqual([
    {day: '2026-12-25', name: 'Today', date: 25},
    {day: '2026-12-26', name: 'Sat', date: 26},
    {day: '2026-12-27', name: 'Sun', date: 27},
  ]);
});

it('counts a show that repeats at one venue once', () => {
  const [group, ...rest] = groupEvents(
    collect(
      event('Balloons', '2026-12-26T16:15:00Z'),
      event('Balloons', '2026-12-26T16:00:00Z'),
      event('Balloons', '2026-12-26T16:30:00Z'),
    ),
    DAY,
    MORNING,
  );
  expect(rest).toEqual([]);
  expect(whenLabel(group)).toBe('Every 15 min, 10 AM to 10:30 AM');
});

it('leaves out other days and what is already over', () => {
  const now = Date.parse('2026-12-27T01:30:00Z'); // 7:30 PM
  const titles = groupEvents(
    collect(
      event('Tomorrow', '2026-12-27T06:00:00Z'),
      event('Ended', '2026-12-26T20:00:00Z', '2026-12-26T22:00:00Z'),
      event('Just started', '2026-12-27T01:00:00Z'),
      event('Late', '2026-12-27T03:00:00Z'),
    ),
    DAY,
    now,
  ).map(group => group.title);
  expect(titles).toEqual(['Just started', 'Late']);
});

it('puts long runs last, with the day they end', () => {
  const groups = groupEvents(
    collect(
      event('Flowers', '2026-11-25T16:00:00Z', '2027-01-10T23:00:00Z', {free: true}),
      event('Concert', '2026-12-27T02:00:00Z', '2026-12-27T05:00:00Z'),
    ),
    DAY,
    MORNING,
  );
  expect(groups.map(whenLabel)).toEqual(['8 PM to 11 PM', 'On now, until Jan 10']);
  expect(groups.map(group => group.free)).toEqual([false, true]);
  expect(groups.map(group => hasStarted(group, MORNING))).toEqual([false, true]);
});

it('says times and distances plainly', () => {
  expect(clock(Date.parse('2026-12-27T01:30:00Z'))).toBe('7:30 PM');
  expect(distanceLabel({latitude: 41.9, longitude: -87.6}, [-87.6, 41.91])).toBe('0.7 mi');
});

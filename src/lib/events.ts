/**
 * Events as people think of them: by Chicago day, with a show that repeats all
 * day at one venue counted once.
 */
import type {EventCollection} from '@wm/shared';
import type {z} from 'zod';

import {formatDistance} from './format';

type Collection = z.infer<typeof EventCollection>;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const ZONE = 'America/Chicago';

const dayFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const clockFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONE,
  hour: 'numeric',
  minute: '2-digit',
});
const hourFormat = new Intl.DateTimeFormat('en-US', {timeZone: ZONE, hour: 'numeric', hourCycle: 'h23'});
const monthDayFormat = new Intl.DateTimeFormat('en-US', {timeZone: ZONE, month: 'short', day: 'numeric'});
// Calendar days are plain dates, so they are named without a time zone.
const weekdayFormat = new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', weekday: 'short'});

/** The Chicago calendar day of a moment, as YYYY-MM-DD, whatever the phone's zone. */
export function chicagoDay(time: number): string {
  const [month, date, year] = dayFormat.format(time).split('/');
  return `${year}-${month}-${date}`;
}

/** The hour in Chicago, from 0 to 23. */
export const chicagoHour = (time: number) => Number(hourFormat.format(time)) % 24;

/** When a Chicago day starts: 5 or 6 hours after UTC's, by the season. */
function startOf(day: string): number {
  const summer = Date.parse(`${day}T05:00:00Z`);
  return chicagoDay(summer) === day ? summer : summer + HOUR;
}

/** When a Chicago day starts and ends. */
export function dayBounds(day: string): {start: number; end: number} {
  const next = new Date(Date.parse(`${day}T00:00:00Z`) + DAY).toISOString().slice(0, 10);
  return {start: startOf(day), end: startOf(next)};
}

export type DayOption = {day: string; name: string; date: number};

/** Today and the days after it, for the row of days. */
export function upcomingDays(now: number, count: number): DayOption[] {
  const today = Date.parse(`${chicagoDay(now)}T00:00:00Z`);
  return Array.from({length: count}, (_, index) => {
    const date = new Date(today + index * DAY);
    return {
      day: date.toISOString().slice(0, 10),
      name: index === 0 ? 'Today' : weekdayFormat.format(date),
      date: date.getUTCDate(),
    };
  });
}

export type CalendarDay = {day: string; text: string; label: string; past: boolean};

const calendarFormat = new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', month: 'short', day: 'numeric'});
const fullDayFormat = new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric'});

/** The weeks from today's on, Sunday first, for a calendar. The month shows where it changes. */
export function calendarWeeks(today: string, count = 6): CalendarDay[][] {
  const start = Date.parse(`${today}T00:00:00Z`);
  const sunday = start - new Date(start).getUTCDay() * DAY;
  return Array.from({length: count}, (_, week) =>
    Array.from({length: 7}, (__, weekday) => {
      const date = new Date(sunday + (week * 7 + weekday) * DAY);
      const first = date.getUTCDate() === 1 || (week === 0 && weekday === 0);
      return {
        day: date.toISOString().slice(0, 10),
        text: first ? calendarFormat.format(date) : String(date.getUTCDate()),
        label: fullDayFormat.format(date),
        past: date.getTime() < start,
      };
    }),
  );
}

/** "Sat 26", for a day that is not in the row of days. */
export function dayName(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  return `${weekdayFormat.format(date)} ${date.getUTCDate()}`;
}

export type EventTime = {start: number; end: number | null};

export type EventGroup = {
  /** The same for every time of one show, on any day. */
  key: string;
  title: string;
  venue: string | null;
  coordinates: [number, number];
  url: string | null;
  free: boolean;
  source: string;
  /** Runs for days, so it has no one time today. */
  ongoing: boolean;
  /** In order, and only those on the day asked about. */
  times: EventTime[];
};

/** How long after it starts an event with no end time still counts as on. */
const GRACE = HOUR;

/** One entry per show at a venue on this day, soonest first and long runs last. */
export function groupEvents(collection: Collection | undefined, day: string, now: number): EventGroup[] {
  const {start: dayStart, end: dayEnd} = dayBounds(day);
  const groups = new Map<string, EventGroup>();

  for (const {geometry, properties: event} of collection?.features ?? []) {
    const start = Date.parse(event.startsAt);
    const end = event.endsAt ? Date.parse(event.endsAt) : null;
    const ongoing = end !== null && end - start > DAY;
    const onThisDay = ongoing ? start < dayEnd && end > dayStart : start >= dayStart && start < dayEnd;
    const over = (end ?? start + GRACE) < now;
    if (!onThisDay || over) {
      continue;
    }
    const key = `${event.title}|${event.venueName ?? ''}`;
    const group = groups.get(key);
    if (group) {
      group.free ||= event.free === true;
      if (!group.times.some(time => time.start === start)) {
        group.times.push({start, end});
      }
    } else {
      groups.set(key, {
        key,
        title: event.title,
        venue: event.venueName,
        coordinates: [geometry.coordinates[0], geometry.coordinates[1]],
        url: event.url,
        free: event.free === true,
        source: event.source,
        ongoing,
        times: [{start, end}],
      });
    }
  }

  const list = [...groups.values()];
  list.forEach(group => group.times.sort((a, b) => a.start - b.start));
  return list.sort(
    (a, b) =>
      Number(a.ongoing) - Number(b.ongoing) ||
      a.times[0].start - b.times[0].start ||
      a.title.localeCompare(b.title),
  );
}

/** "8:00 PM", in Chicago: for times read against each other. */
export const exactClock = (time: number) => clockFormat.format(time).replace(/\s/g, ' ');

/** "8 PM" or "8:30 PM", in Chicago. */
export function clock(time: number): string {
  return clockFormat.format(time).replace(':00', '').replace(/\s/g, ' ');
}

/** When a show is on, in one line. */
export function whenLabel({ongoing, times}: EventGroup): string {
  const [first] = times;
  if (ongoing) {
    return `On now, until ${monthDayFormat.format(first.end!)}`;
  }
  if (times.length === 1) {
    return first.end ? `${clock(first.start)} to ${clock(first.end)}` : clock(first.start);
  }
  const last = times[times.length - 1];
  const gap = times[1].start - first.start;
  const even = times.length > 2 && times.every((time, i) => i === 0 || time.start - times[i - 1].start === gap);
  const often = even && gap < HOUR ? `Every ${gap / 60_000} min` : `${times.length} times`;
  return `${often}, ${clock(first.start)} to ${clock(last.start)}`;
}

/** What fits on a map pin. */
export const pinLabel = ({ongoing, times}: EventGroup) => (ongoing ? 'On now' : clock(times[0].start));

/** The credit JamBase's terms ask for wherever its events appear, if any do. */
export const eventsCredit = (events: readonly EventGroup[]): string | null =>
  events.some(({source}) => source === 'jambase') ? 'Data from JamBase' : null;

/** Whether anyone could have been to it yet. */
export const hasStarted = ({times}: EventGroup, now: number) => times[0].start <= now;

/** Straight-line distance, as "0.6 mi". */
export function distanceLabel(from: {latitude: number; longitude: number}, [lng, lat]: [number, number]): string {
  const radians = Math.PI / 180;
  const x = (lng - from.longitude) * radians * Math.cos(((lat + from.latitude) / 2) * radians);
  const y = (lat - from.latitude) * radians;
  return formatDistance(Math.hypot(x, y) * 6_371_000);
}

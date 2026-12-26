import {chicagoHour, type EventGroup} from './events';
import {metresBetween} from './geo';

export const TIMES = ['Any time', 'Afternoon', 'Evening', 'Late'] as const;
export type TimeOfDay = (typeof TIMES)[number];

export type EventFilters = {
  text: string;
  time: TimeOfDay;
  free: boolean;
  /** Miles from the user, or null for anywhere. */
  within: number | null;
  closest: boolean;
};

export const NO_FILTERS: EventFilters = {text: '', time: 'Any time', free: false, within: null, closest: false};

export type DayPart = 'Morning' | Exclude<TimeOfDay, 'Any time'>;

/** Late runs past midnight, as nights out do. */
export function partOfDay(time: number): DayPart {
  const hour = chicagoHour(time);
  if (hour >= 21 || hour < 4) {
    return 'Late';
  }
  return hour >= 17 ? 'Evening' : hour >= 12 ? 'Afternoon' : 'Morning';
}

const METRES_IN_MILE = 1609.344;

/** The events that pass every filter. Distances count only once the user has been found. */
export function filterEvents(
  events: readonly EventGroup[],
  {text, time, free, within, closest}: EventFilters,
  from: {latitude: number; longitude: number} | null,
): EventGroup[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const away = (event: EventGroup) => (from ? metresBetween([from.longitude, from.latitude], event.coordinates) : 0);
  const kept = events.filter(event => {
    const said = `${event.title} ${event.venue ?? ''}`.toLowerCase();
    return (
      words.every(word => said.includes(word)) &&
      (!free || event.free) &&
      // What runs for days has no time of day to go by.
      (time === 'Any time' || (!event.ongoing && event.times.some(({start}) => partOfDay(start) === time))) &&
      (within === null || away(event) <= within * METRES_IN_MILE)
    );
  });
  return closest && from ? kept.sort((a, b) => away(a) - away(b)) : kept;
}

/** Whether the filters panel has anything on that the row beside it does not show. */
export const hasMoreFilters = ({time, within, closest}: EventFilters) =>
  time !== 'Any time' || within !== null || closest;

export type EventSection = {title: string; events: EventGroup[]};

const SECTIONS: [DayPart, string][] = [
  ['Morning', 'Before noon'],
  ['Afternoon', 'Afternoon'],
  ['Evening', 'Evening'],
  ['Late', '9 PM and later'],
];

/** A day's events by when they start, with those that run for days at the end. */
export function sectionsOf(events: readonly EventGroup[]): EventSection[] {
  const timed = events.filter(event => !event.ongoing);
  return [
    ...SECTIONS.map(([part, title]) => ({
      title,
      events: timed.filter(event => partOfDay(event.times[0].start) === part),
    })),
    {title: 'On for days', events: events.filter(event => event.ongoing)},
  ].filter(section => section.events.length > 0);
}

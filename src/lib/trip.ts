/** Reading a route as a trip: when to leave, what to ride, where to get off. */
import type {RouteData, RouteLegData} from '../api/route';
import {isCtaLine} from './tracking';
import {arrivalSide} from './turns';

const isWalk = (leg: RouteLegData) => leg.mode === 'walk';
export const isArrival = (line: string) => /^Arrive at\b/.test(line);

/**
 * Walks split at a station entrance ("12 min", then "1 min" inside) become one:
 * nobody plans around the door. The first part's "arrive" line goes with it.
 */
export function mergeWalks(legs: readonly RouteLegData[]): RouteLegData[] {
  const merged: RouteLegData[] = [];
  for (const leg of legs) {
    const last = merged[merged.length - 1];
    if (last && isWalk(last) && isWalk(leg)) {
      merged[merged.length - 1] = {
        ...last,
        distanceMeters: last.distanceMeters + leg.distanceMeters,
        durationSeconds: last.durationSeconds + leg.durationSeconds,
        instructions: [...last.instructions.filter(line => !isArrival(line)), ...leg.instructions],
      };
    } else {
      merged.push(leg);
    }
  }
  return merged;
}

const KINDS: Record<string, string> = {
  bus: 'Bus',
  subway: 'Train',
  tram: 'Tram',
  rail: 'Train',
  ferry: 'Ferry',
};

/** "Bus 12", "Red Line", "BNSF", or just "Train" when the line is unknown. */
export function rideName({mode, line}: RouteLegData): string {
  const kind = KINDS[mode] ?? 'Transit';
  if (!line) {
    return kind;
  }
  if (mode === 'bus') {
    return `Bus ${line}`;
  }
  return isCtaLine(line) ? `${line} Line` : line;
}

export type TripTimes = {
  /** When to walk out of the door for the first ride; null when it is not timed. */
  leave: number | null;
  arrive: number | null;
};

const at = (iso: string | undefined) => {
  const time = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(time) ? null : time;
};
const walking = (legs: readonly RouteLegData[]) =>
  legs.reduce((total, leg) => total + leg.durationSeconds * 1000, 0);

/** A timetable sets a transit trip's times; walking and driving start now. */
export function tripTimes(route: RouteData, now: number): TripTimes {
  const {legs} = route;
  const first = legs.findIndex(leg => !isWalk(leg) && leg.mode !== 'drive');
  if (first < 0) {
    return {leave: null, arrive: now + route.durationSeconds * 1000};
  }
  const last = legs.length - 1 - [...legs].reverse().findIndex(leg => !isWalk(leg));
  const departs = at(legs[first].departAt);
  const arrives = at(legs[last].arriveAt);
  return {
    leave: departs === null ? null : departs - walking(legs.slice(0, first)),
    arrive: arrives === null ? null : arrives + walking(legs.slice(last + 1)),
  };
}

export const hasRide = (route: RouteData) =>
  route.legs.some(leg => leg.mode !== 'walk' && leg.mode !== 'drive');

/** One dot on the timeline, and what happens until the next one. */
export type TripStop = {
  kind: 'start' | 'board' | 'off' | 'end';
  time: number | null;
  title: string;
  note?: string;
  walk?: RouteLegData;
  ride?: RouteLegData;
};

export function tripStops(route: RouteData, destination: string): TripStop[] {
  const legs = mergeWalks(route.legs);
  const {leave, arrive} = tripTimes(route, 0);
  const stops: TripStop[] = [];
  legs.forEach((leg, index) => {
    if (isWalk(leg)) {
      // Any other walk belongs to the stop it starts from.
      if (index === 0) {
        stops.push({kind: 'start', time: leave, title: 'Leave your location', walk: leg});
      }
      return;
    }
    const {fromStop, toStop, stops: between = []} = leg;
    const next = legs[index + 1];
    stops.push({
      kind: 'board',
      time: at(leg.departAt),
      title: fromStop ? `Board at ${fromStop.name}` : `Board the ${rideName(leg)}`,
      ride: leg,
    });
    stops.push({
      kind: 'off',
      time: at(leg.arriveAt),
      title: toStop ? `Get off at ${toStop.name}` : 'Get off',
      note: between.length > 0 ? `The stop after ${between[between.length - 1].name}` : undefined,
      walk: next && isWalk(next) ? next : undefined,
    });
  });
  const note = arrivalSide(legs[legs.length - 1]?.instructions.slice(-1)[0]) ?? undefined;
  stops.push({kind: 'end', time: arrive, title: destination, note});
  return stops;
}

/**
 * Finding an 'L' station by name or position, and grouping its arrivals.
 *
 * Stations come from the map's own layer, so nothing here makes a request.
 */
import type {TransitStationCollection} from '../api/types';

export type Station = {
  /** The id arrivals are asked for with. */
  id: string;
  name: string;
  lines: string[];
  coordinates: [number, number];
};

export function toStations(collection: TransitStationCollection | undefined): Station[] {
  return (collection?.features ?? []).flatMap(({properties, geometry}) =>
    properties.stopId
      ? [
          {
            id: properties.stopId,
            name: properties.name,
            lines: (properties.lines ?? '')
              .split(',')
              .map(line => line.trim())
              .filter(Boolean),
            coordinates: [geometry.coordinates[0], geometry.coordinates[1]] as [number, number],
          },
        ]
      : [],
  );
}

/** "Clark & Lake", "clark/lake" and "Clark and Lake" are one station. */
const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/ and /g, ' ')
    .trim();

/** "Belmont (Blue)" is called Belmont; the lines only tell it from the other one. */
const baseName = (name: string) => normalize(name.replace(/\(.*\)/, ''));

/**
 * Stations matching what was typed, best first: the whole name, then its
 * start, then the start of a later word. When whole names match, only those
 * are returned: "O'Hare" is the airport, not a stop on the O'Hare branch.
 */
export function findStations(stations: readonly Station[], typed: string): Station[] {
  const needle = normalize(typed);
  if (!needle) {
    return [];
  }
  const ranked = stations.flatMap(station => {
    const full = normalize(station.name);
    const at = ` ${full}`.indexOf(` ${needle}`);
    if (at < 0) {
      return [];
    }
    return [{station, rank: baseName(station.name) === needle ? 0 : at === 0 ? 1 : 2}];
  });
  const exact = ranked.filter(({rank}) => rank === 0);
  return (exact.length > 0 ? exact : ranked)
    .sort((a, b) => a.rank - b.rank || a.station.name.localeCompare(b.station.name))
    .map(({station}) => station);
}

/** The closest station to a point, and roughly how far it is in miles. */
export function nearestStation(
  stations: readonly Station[],
  [lng, lat]: readonly [number, number],
): {station: Station; miles: number} | null {
  const MILES_PER_DEGREE = 69;
  const squeeze = Math.cos((lat * Math.PI) / 180);
  let best: {station: Station; miles: number} | null = null;
  for (const station of stations) {
    const [x, y] = station.coordinates;
    const miles = Math.hypot((x - lng) * squeeze, y - lat) * MILES_PER_DEGREE;
    if (!best || miles < best.miles) {
      best = {station, miles};
    }
  }
  return best;
}

type Arrival = {route: string; destination: string; minutes: number; live: boolean; delayed: boolean};

export type TrainGroup = {
  key: string;
  line: string;
  destination: string;
  /** Soonest first. */
  trains: Arrival[];
};

/** How many trains to list for one destination. */
const MAX_TRAINS = 3;

/** One row per line and destination, the soonest train first. */
export function groupTrains(arrivals: readonly Arrival[], line?: string): TrainGroup[] {
  const groups = new Map<string, TrainGroup>();
  for (const arrival of [...arrivals].sort((a, b) => a.minutes - b.minutes)) {
    if (line && arrival.route !== line) {
      continue;
    }
    const key = `${arrival.route}|${arrival.destination}`;
    const group = groups.get(key);
    if (!group) {
      groups.set(key, {
        key,
        line: arrival.route,
        destination: arrival.destination,
        trains: [arrival],
      });
    } else if (group.trains.length < MAX_TRAINS) {
      group.trains.push(arrival);
    }
  }
  return [...groups.values()];
}

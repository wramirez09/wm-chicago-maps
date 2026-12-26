/**
 * Which buses and trains to follow on the map, and the motion between two of
 * their reported positions.
 */
import {CTA_LINE_COLORS} from '@wm/shared';

import type {RouteLegData} from '../api/route';
import {MAX_TRACKED_ROUTES, type VehicleData} from '../api/vehicles';

/** Routes to follow: "22" for buses, line names such as "Red" for trains. */
export type Tracked = {bus: string[]; rail: string[]};

export const isCtaLine = (name: string) => name in CTA_LINE_COLORS;

/** "12, 18, 146" as the stop and station layers list their routes. */
const split = (list: string | null | undefined) =>
  (list ?? '')
    .split(',')
    .map(name => name.trim())
    .filter(Boolean);

export const trackBuses = (routes: string | null | undefined): Tracked => ({
  bus: split(routes),
  rail: [],
});

export const trackTrains = (lines: string | null | undefined): Tracked => ({
  bus: [],
  rail: split(lines).filter(isCtaLine),
});

/** The buses and 'L' lines a transit trip rides. Metra has no live positions. */
export function trackLegs(legs: readonly RouteLegData[]): Tracked {
  const lines = (keep: (leg: RouteLegData) => boolean) =>
    legs.flatMap(leg => (leg.line && keep(leg) ? [leg.line] : []));
  return {
    bus: lines(leg => leg.mode === 'bus'),
    rail: lines(leg => leg.mode !== 'bus' && isCtaLine(leg.line ?? '')),
  };
}

/** Joined, without repeats, in a stable order so the same set is one query. */
export function mergeTracked(...all: (Tracked | null | undefined)[]): Tracked {
  const pick = (mode: keyof Tracked) =>
    [...new Set(all.flatMap(tracked => tracked?.[mode] ?? []))]
      .slice(0, MAX_TRACKED_ROUTES)
      .sort();
  return {bus: pick('bus'), rail: pick('rail')};
}

/** Farther than a vehicle goes between reports: a new trip, not a movement. */
const MAX_GLIDE_DEGREES = 0.03;

/**
 * Each vehicle `progress` (0 to 1) of the way from where it is drawn to where
 * it was last reported. New vehicles, and ones that jumped, go straight there.
 */
export function glide(
  from: ReadonlyMap<string, [number, number]>,
  to: readonly VehicleData[],
  progress: number,
): VehicleData[] {
  return to.map(vehicle => {
    const start = from.get(vehicle.id);
    if (!start || progress >= 1) {
      return vehicle;
    }
    const lng = vehicle.coordinates[0] - start[0];
    const lat = vehicle.coordinates[1] - start[1];
    if (Math.max(Math.abs(lng), Math.abs(lat)) > MAX_GLIDE_DEGREES) {
      return vehicle;
    }
    return {...vehicle, coordinates: [start[0] + lng * progress, start[1] + lat * progress]};
  });
}

/** Half the map a phone leaves clear beside a card, in points. */
const CLEAR_POINTS = 140;

/** Degrees of longitude in one point of screen at a zoom level. */
export const degreesPerPoint = (zoom: number) => 360 / (512 * 2 ** zoom);

/** The place this many points right of and above another on screen, on a map turned this far. */
export function pointBeside(
  [lng, lat]: readonly [number, number],
  {right = 0, up = 0}: {right?: number; up?: number},
  zoom: number,
  bearing = 0,
): [number, number] {
  const turn = (bearing * Math.PI) / 180;
  const size = degreesPerPoint(zoom);
  return [
    lng + size * (up * Math.sin(turn) + right * Math.cos(turn)),
    lat + size * (up * Math.cos(turn) - right * Math.sin(turn)) * Math.cos((lat * Math.PI) / 180),
  ];
}

/** Never so far out that single vehicles stop meaning anything. */
const WIDEST_ZOOM = 11;

/**
 * The closest zoom, up to `zoom`, that has both the stop at the centre and the
 * nearest vehicle on screen: a close-up of a stop usually has no bus in it.
 */
export function zoomToNearest(
  [lng, lat]: readonly [number, number],
  vehicles: readonly VehicleData[],
  zoom: number,
): number {
  // Latitude degrees cover more screen than longitude ones this far north.
  const stretch = 1 / Math.cos((lat * Math.PI) / 180);
  const nearest = Math.min(
    ...vehicles.map(({coordinates}) =>
      Math.max(Math.abs(coordinates[0] - lng), Math.abs(coordinates[1] - lat) * stretch),
    ),
  );
  if (!Number.isFinite(nearest) || nearest === 0) {
    return zoom;
  }
  const fits = Math.log2((360 * CLEAR_POINTS) / (512 * nearest));
  return Math.max(Math.min(zoom, fits), Math.min(zoom, WIDEST_ZOOM));
}

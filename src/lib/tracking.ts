/**
 * Which buses and trains to follow on the map, and the motion between two of
 * their reported positions.
 */
import {CTA_LINE_COLORS} from '@wm/shared';

import type {RouteLegData} from '../api/route';
import {MAX_TRACKED_ROUTES, type VehicleData} from '../api/vehicles';

/** Routes to follow: "22" for buses, line names such as "Red" for trains. */
export type Tracked = {bus: string[]; rail: string[]};

const isCtaLine = (name: string) => name in CTA_LINE_COLORS;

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

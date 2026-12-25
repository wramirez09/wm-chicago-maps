/**
 * "When's the next 22 at Clark and Belmont?" from GET /v1/transit/next-bus:
 * the question the Alexa skill answers, with the same matching and wording.
 *
 * The backend finds the stop, so the app never guesses at one. Anything it
 * cannot place (an unknown corner, the wrong direction) is still an answer:
 * `speech` says what to do next.
 */
import {z} from 'zod';

import {ApiError, apiRequest} from './client';

type LngLat = readonly [number, number];

/** Not in the vendored contract, so only what the app shows is described. */
const NextBus = z.object({
  /** The answer as a sentence. Always present, whatever the kind. */
  speech: z.string(),
  answer: z.object({
    /** ARRIVALS, NO_ARRIVALS, STOP_NOT_FOUND, … Unknown kinds show `speech`. */
    kind: z.string(),
    routeId: z.string().optional(),
    /** "N", "S", "E", "W" or "LOOP". */
    direction: z.string().optional(),
    stopName: z.string().optional(),
    /** Minutes until the next buses, soonest first. */
    minutes: z.array(z.number()).optional(),
    delayed: z.boolean().optional(),
    destination: z.string().optional(),
  }),
  stop: z
    .object({
      id: z.string(),
      name: z.string(),
      coordinates: z.tuple([z.number(), z.number()]),
    })
    .optional()
    .catch(undefined),
});

export type NextBusResult = z.infer<typeof NextBus>;
export type BusStopPlace = NonNullable<NextBusResult['stop']>;
export type BusDirection = 'north' | 'south' | 'east' | 'west';

/** Route number to the directions it runs, from GET /v1/transit/bus-directions. */
export const BusDirections = z.object({
  /** "N", "S", "E", "W" or "LOOP", as in an answer. */
  routes: z.record(z.string(), z.array(z.string())),
});
export type RouteDirections = z.infer<typeof BusDirections>['routes'];

const DIRECTION_CODES: Record<BusDirection, string> = {north: 'N', south: 'S', east: 'E', west: 'W'};

/** Whether a bus runs a direction. True when that isn't known, so nothing is ruled out by mistake. */
export function runsDirection(
  directions: RouteDirections | undefined,
  route: string,
  direction: BusDirection,
): boolean {
  const codes = directions?.[route.trim().toUpperCase()];
  return !codes?.length || codes.includes(DIRECTION_CODES[direction]);
}

export type NextBusRequest = {
  route: string;
  direction?: BusDirection;
} & ({stop: string} | {near: LngLat});

/** The matcher was built for speech: it knows "Clark and Belmont", not "Clark & Belmont". */
const spokenPlace = (typed: string) => typed.replace(/\s*[&/@+]\s*/g, ' and ').trim();

export async function fetchNextBus(
  request: NextBusRequest,
  signal?: AbortSignal,
): Promise<NextBusResult> {
  const place =
    'stop' in request ? {stop: spokenPlace(request.stop)} : {near: `${request.near[0]},${request.near[1]}`};
  try {
    return await apiRequest('/v1/transit/next-bus', NextBus, {
      query: {route: request.route, direction: request.direction, ...place},
      signal,
    });
  } catch (error) {
    // A 400 names what to fix ("Which bus?"). Nothing else means anything to
    // someone waiting at a stop.
    if (error instanceof ApiError && error.statusCode !== 400) {
      throw new ApiError(
        error.statusCode,
        'Bus times are unavailable right now.',
        error.url,
        error.fromBackend,
      );
    }
    throw error;
  }
}

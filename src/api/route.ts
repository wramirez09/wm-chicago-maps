/**
 * Directions from GET /v1/route: walking, public transit or driving.
 *
 * Imperative rather than a hook: a route is requested by a button press, for
 * a specific origin and destination, not kept in sync with render.
 */
import {RouteLeg, RouteResult} from '@wm/shared';
import {z, ZodError} from 'zod';

import {ApiError, apiRequest} from './client';

type LngLat = readonly [number, number];

/** Extra detail: missing or malformed, it is dropped rather than failing the route. */
const extra = <T extends z.ZodTypeAny>(schema: T) => schema.optional().catch(undefined);

const RouteStop = z.object({
  name: z.string(),
  coordinates: extra(z.tuple([z.number(), z.number()])),
});

/**
 * The AWS backend's ride legs carry more than the vendored RouteLeg: what to
 * board, where and when. All optional, and absent from walking and driving.
 */
const DetailedLeg = RouteLeg.extend({
  /** "Red" or "12", the same names arrivals use. */
  line: extra(z.string()),
  color: extra(z.string().regex(/^#[0-9a-f]{6}$/i)),
  headsign: extra(z.string()),
  /** ISO 8601 with the local offset. */
  departAt: extra(z.string()),
  arriveAt: extra(z.string()),
  timesAre: extra(z.enum(['scheduled', 'realtime'])),
  fromStop: extra(RouteStop),
  toStop: extra(RouteStop),
  /** The stops in between; neither fromStop nor toStop is repeated. */
  stops: extra(z.array(RouteStop)),
});
const DetailedRoute = RouteResult.extend({legs: z.array(DetailedLeg)});

export type RouteLegData = z.infer<typeof DetailedLeg>;
export type RouteData = z.infer<typeof DetailedRoute>;

/**
 * The modes the app offers. `drive` is newer than the vendored RouteQuery,
 * which lists walk, bike and transit; the response shape is the same for all.
 */
export type RouteMode = 'walk' | 'transit' | 'drive';

const NO_ROUTE: Record<RouteMode, string> = {
  walk: 'No walking route found.',
  transit: 'No transit route found right now.',
  drive: 'No driving route found.',
};

const UNAVAILABLE: Record<RouteMode, string> = {
  walk: 'Walking directions are unavailable right now.',
  transit: 'Transit directions are unavailable right now.',
  drive: 'Driving directions are unavailable right now.',
};

export async function fetchRoute(
  mode: RouteMode,
  from: LngLat,
  to: LngLat,
  signal?: AbortSignal,
): Promise<RouteData> {
  try {
    return await apiRequest('/v1/route', DetailedRoute, {
      query: {from: `${from[0]},${from[1]}`, to: `${to[0]},${to[1]}`, mode},
      signal,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      // An answer this app cannot read; its details mean nothing to a person.
      throw new Error(UNAVAILABLE[mode]);
    }
    if (!(error instanceof ApiError)) {
      throw error;
    }
    const {statusCode, url} = error;
    // The backend's own 404 is an answer: the planner found nothing, e.g. no
    // trains at this hour. A bare 404 means the endpoint is not deployed.
    if (statusCode === 404 && error.fromBackend) {
      throw new ApiError(statusCode, NO_ROUTE[mode], url, true);
    }
    // A 5xx means the routing service is down or unconfigured and a 403 is the
    // API key; neither text means anything to someone asking for directions.
    // A 400 message (a bad point) is kept.
    if ([0, 403, 404].includes(statusCode) || statusCode >= 500) {
      throw new ApiError(statusCode, UNAVAILABLE[mode], url, error.fromBackend);
    }
    throw error;
  }
}

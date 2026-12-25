/**
 * Directions from GET /v1/route: walking, public transit or driving.
 *
 * Imperative rather than a hook: a route is requested by a button press, for
 * a specific origin and destination, not kept in sync with render.
 */
import {RouteResult} from '@wm/shared';

import {ApiError, apiRequest} from './client';
import type {RouteResult as RouteResultData} from './types';

type LngLat = readonly [number, number];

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
): Promise<RouteResultData> {
  try {
    return await apiRequest('/v1/route', RouteResult, {
      query: {from: `${from[0]},${from[1]}`, to: `${to[0]},${to[1]}`, mode},
      signal,
    });
  } catch (error) {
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

/**
 * Address and place lookup from GET /v1/geocode.
 *
 *   GET /v1/geocode?q=<text>&limit=<n>
 *   200 → FeatureCollection<Point, {name: string | null, label: string}>
 *
 * `label` is the full display line ("Nathanael Greene Elementary School,
 * 3525 South Honore Street, Chicago"); `name` is the POI name, null for a
 * plain address. Results are restricted to Chicago by the backend, which takes
 * no bbox from the app. The response schema is the backend's own, vendored
 * into src/api/schema; only the app-facing result shape below is local.
 */
import {GeocodeCollection} from '@wm/shared';
import type {z} from 'zod';

import {ApiError, apiRequest} from './client';

/** Shortest query sent to the API. Two letters match half the city. */
export const GEOCODE_MIN_LENGTH = 3;

export type GeocodeResult = {
  id: string;
  /** The backend's own id for it, when it sends one: finds exactly this place again. */
  lookupId?: string;
  /** What the place is called; null for a plain address. */
  name: string | null;
  title: string;
  /** The rest of the label, or the whole label when it is all title. */
  subtitle: string;
  center: [number, number];
};

export async function fetchGeocode(
  query: string,
  options: {limit?: number; signal?: AbortSignal} = {},
): Promise<GeocodeResult[]> {
  const q = query.trim();
  if (q.length < GEOCODE_MIN_LENGTH) {
    return [];
  }

  try {
    const collection = await apiRequest('/v1/geocode', GeocodeCollection, {
      query: {q, limit: options.limit ?? 5},
      signal: options.signal,
    });
    return collection.features.map(toResult);
  } catch (error) {
    // 404 (endpoint not deployed yet), 403 (API key), 5xx (geocoder down) and no network all
    // mean the same thing to someone typing: addresses are unavailable, while
    // the local index keeps working. The raw text would mean nothing to them.
    if (
      error instanceof ApiError &&
      ([0, 403, 404].includes(error.statusCode) || error.statusCode >= 500)
    ) {
      throw new ApiError(error.statusCode, 'Address search is unavailable right now.', error.url);
    }
    throw error;
  }
}

function toResult(
  {id, geometry, properties}: z.infer<typeof GeocodeCollection>['features'][number],
  index: number,
): GeocodeResult {
  const [lng, lat] = geometry.coordinates;
  const title = properties.name ?? properties.label.split(',')[0].trim();
  const rest = properties.label.startsWith(title)
    ? properties.label.slice(title.length).replace(/^,\s*/, '')
    : properties.label;

  return {
    // Photon-backed results carry no stable id when the backend omits one;
    // position plus coordinates is unique within a response.
    id: id !== undefined ? String(id) : `geocode:${index}:${lng},${lat}`,
    lookupId: id !== undefined ? String(id) : undefined,
    name: properties.name,
    title,
    subtitle: rest || properties.label,
    center: [lng, lat],
  };
}

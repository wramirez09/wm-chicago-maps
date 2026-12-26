/**
 * Where buses and trains are right now, from GET /v1/transit/vehicles.
 * Not in the vendored contract, so the shape is described here.
 */
import {z} from 'zod';

export type VehicleMode = 'bus' | 'rail';

/** The backend takes at most this many routes per request. */
export const MAX_TRACKED_ROUTES = 8;

const Vehicle = z.object({
  /** Stable between requests, so a marker can follow one vehicle. */
  id: z.string(),
  /** "22" or "Red", the same names arrivals use. */
  route: z.string(),
  coordinates: z.tuple([z.number(), z.number()]),
  destination: z.string().optional().catch(undefined),
  delayed: z.boolean().optional().catch(undefined),
});

/** What is also known of one on its way to a stop that was asked about. */
type OnItsWay = {minutes?: number; heading?: number; color?: string};

export const Vehicles = z.object({fetchedAt: z.string(), vehicles: z.array(Vehicle)});

export type VehicleData = z.infer<typeof Vehicle> & OnItsWay;

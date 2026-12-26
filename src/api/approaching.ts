/**
 * The next few buses or trains coming to a stop, each way, and where each is
 * now, from GET /v1/transit/approaching. Not in the vendored contract, so the
 * shape is described here.
 */
import {z} from 'zod';

import type {VehicleMode} from './vehicles';

const LngLat = z.tuple([z.number(), z.number()]);

const Coming = z.object({
  /** Null when CTA hasn't said which vehicle it will be. */
  id: z.string().nullable(),
  minutes: z.number(),
  destination: z.string(),
  delayed: z.boolean().optional().catch(undefined),
  /** Null while CTA can't place it, often because it hasn't set off yet. */
  coordinates: LngLat.nullable(),
  /** Degrees clockwise from north. */
  heading: z.number().optional().catch(undefined),
});

export const Approaching = z.object({
  route: z.string(),
  directions: z.array(
    z.object({
      /** "Northbound", or "Toward Howard" for a train. */
      direction: z.string(),
      toward: z.string().optional(),
      /** Soonest first. */
      vehicles: z.array(Coming),
    }),
  ),
});

export type ApproachingData = z.infer<typeof Approaching>;

/** The stop or station to watch, and the bus or the lines to watch for. */
export type ApproachingQuery = {mode: VehicleMode; routes: readonly string[]; stop: string};

/**
 * GET /v1/geocode/details: where one place is and how to reach it. Proposed to
 * the AWS backend; until it is deployed the app gets a 404 (see ../placeContact).
 */
import { z } from 'zod';

export const PlaceContact = z.object({
  name: z.string().nullable(),
  address: z.string().nullable(),
  phone: z.string().nullable(),
  website: z.string().nullable(),
});
export type PlaceContact = z.infer<typeof PlaceContact>;

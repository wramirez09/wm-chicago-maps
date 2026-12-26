/**
 * A place's address, phone and website.
 *
 *   GET /v1/geocode/details?id=<a geocode result's id>
 *   200 → {name, address, phone, website}, each null when unknown
 *
 * Asked once per opened card, not while typing. When it cannot answer, address
 * search can still say where the place is.
 */
import {PlaceContact} from '@wm/shared';

import {metresBetween} from '../lib/geo';
import {apiRequest} from './client';
import {fetchGeocode} from './geocode';

/** Farther than this, a result with the same name is somewhere else. */
const SAME_PLACE_METRES = 300;

export type ContactResult = {
  address: string | null;
  phone: string | null;
  website: string | null;
  /** False when nobody could be asked, which is not the same as none listed. */
  contactKnown: boolean;
};

export type ContactQuery = {name: string; near: [number, number]; lookupId?: string};

export async function fetchPlaceContact(
  {name, near, lookupId}: ContactQuery,
  signal?: AbortSignal,
): Promise<ContactResult> {
  // By name the backend may answer for another place that is called much the
  // same, so a name is only ever used to find the id of the one that is here.
  const found = lookupId ? undefined : await findHere(name, near, signal);
  const id = lookupId ?? found?.lookupId;
  if (id) {
    try {
      const {address, phone, website} = await apiRequest('/v1/geocode/details', PlaceContact, {query: {id}, signal});
      return {address: tidy(address, name) ?? found?.subtitle ?? null, phone, website, contactKnown: true};
    } catch {
      // Where it is can still be said.
    }
  }
  const known = found ?? (lookupId ? await findHere(name, near, signal) : undefined);
  return {address: known?.subtitle ?? null, phone: null, website: null, contactKnown: !id && !found};
}

/** The card has the name already, and everything here is in the United States. */
const tidy = (address: string | null, name: string) =>
  (address?.startsWith(`${name}, `) ? address.slice(name.length + 2) : address)?.replace(/, United States$/, '') ?? null;

async function findHere(name: string, near: [number, number], signal?: AbortSignal) {
  return (await fetchGeocode(name, {signal})).find(
    result => result.name !== null && metresBetween(result.center, near) <= SAME_PLACE_METRES,
  );
}

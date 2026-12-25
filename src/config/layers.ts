/**
 * The overlay layers, their identity and their colours.
 *
 * These live in config rather than inside the overlay components because three
 * unrelated places need them: the components themselves, the Layers panel, and
 * the search index (which has to colour a result for a layer it never renders).
 *
 * `LayerKey` here is what the *map* draws, which is not one-to-one with the
 * backend's layer keys: one switch can draw two API layers, and several
 * are not /v1/layers at all. LAYER_SOURCES maps between the two.
 */
import type {LayerKey as ApiLayerKey} from '@wm/shared';

export type LayerKey =
  | 'expressways'
  | 'arterials'
  | 'transit'
  | 'bus'
  | 'metra'
  | 'landmarks'
  | 'divvy'
  | 'events'
  | 'neighborhoods';

export type LayerVisibility = Record<LayerKey, boolean>;

/**
 * Which `GET /v1/layers/:key` collections each map layer draws.
 *
 * A chip is not one API layer: "CTA rail" is lines plus stations, and both
 * carry their own credit. Only layers served by /v1/layers appear here —
 * landmarks, Divvy, events and neighborhoods come from other endpoints and
 * carry their attribution (or none) with their own data.
 */
export const LAYER_SOURCES: Partial<Record<LayerKey, readonly ApiLayerKey[]>> = {
  expressways: ['expressways'],
  arterials: ['arterials'],
  transit: ['transit-lines', 'transit-stations'],
  bus: ['bus-routes', 'bus-stops'],
  metra: ['metra-lines', 'metra-stations'],
};

/**
 * Layers backed by a live API rather than committed data. They start hidden:
 * turning one on is what triggers its first network request, so the map still
 * opens instantly and offline.
 */
export const LIVE_LAYERS: LayerKey[] = [
  // Buses and Metra are the two heaviest layers in the city — every route and
  // every stop — so they wait to be asked for, like the live feeds do.
  'bus',
  'metra',
  'divvy',
  'events',
  'neighborhoods',
];

export const LAYER_ACCENT: Record<LayerKey, string> = {
  expressways: '#7486ff',
  arterials: '#f0a92e',
  transit: '#1fbf9c',
  bus: '#0e84b0',
  metra: '#8a5cf0',
  landmarks: '#ff5f7e',
  divvy: '#2f7df6',
  events: '#db2777',
  neighborhoods: '#7b84a8',
};

export const LAYER_LABEL: Record<LayerKey, string> = {
  expressways: 'Expressways',
  arterials: 'Streets',
  transit: 'CTA rail',
  bus: 'Buses',
  metra: 'Metra',
  landmarks: 'Landmarks',
  divvy: 'Divvy',
  events: 'Events',
  neighborhoods: 'Neighborhoods',
};

/** What each switch adds to the map, in a few words. */
export const LAYER_NOTE: Record<LayerKey, string> = {
  expressways: 'Highways and their names',
  arterials: 'Major streets',
  transit: "'L' lines and stations",
  bus: 'Routes and stops',
  metra: 'Commuter lines and stations',
  landmarks: 'Sights around the city',
  divvy: 'Bikes and open docks',
  events: 'For the day picked in Events',
  neighborhoods: 'Community area borders',
};

/** Draw order. */
export const LAYER_ORDER: LayerKey[] = [
  'expressways',
  'arterials',
  'transit',
  'bus',
  'metra',
  'landmarks',
  'divvy',
  'events',
  'neighborhoods',
];

/**
 * Layers without a switch, because their data was not served when the app last
 * checked. Remove a layer from here once it has been tried against live data.
 */
const NOT_SERVED: ReadonlySet<LayerKey> = new Set(['divvy', 'neighborhoods']);

/** The switches in the Layers panel, in order. */
export const LAYER_CHIPS: LayerKey[] = LAYER_ORDER.filter(key => !NOT_SERVED.has(key));

/** Zoom the camera eases to when a feature on this layer is tapped. */
export const FOCUS_ZOOM: Record<LayerKey, number> = {
  expressways: 12,
  arterials: 14,
  transit: 13,
  bus: 15,
  metra: 13,
  landmarks: 14,
  divvy: 16,
  events: 15,
  neighborhoods: 12,
};

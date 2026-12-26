import type {LngLat, LngLatBounds} from '@maplibre/maplibre-react-native';
import {CHICAGO_BBOX, CHICAGO_CENTER as SHARED_CHICAGO_CENTER} from '@wm/shared';

/**
 * Images the styles and overlays refer to that are not in OpenFreeMap's
 * sprite. The two styles are in ./theme; each has its own waves and trees.
 */
export const MAP_IMAGES = {
  'anime-waves-day': require('../assets/anime-waves-day.png'),
  'anime-waves-night': require('../assets/anime-waves-night.png'),
  'anime-trees-day': require('../assets/anime-trees-day.png'),
  'anime-trees-night': require('../assets/anime-trees-night.png'),
  'sticker-art': require('../assets/sticker-art.png'),
  'sticker-ball': require('../assets/sticker-ball.png'),
  'sticker-bean': require('../assets/sticker-bean.png'),
  'sticker-fish': require('../assets/sticker-fish.png'),
  'sticker-leaf': require('../assets/sticker-leaf.png'),
  'sticker-museum': require('../assets/sticker-museum.png'),
  'sticker-star': require('../assets/sticker-star.png'),
  'sticker-tower': require('../assets/sticker-tower.png'),
  'sticker-wheel': require('../assets/sticker-wheel.png'),
  'search-pin': require('../assets/search-pin.png'),
  'user-arrow': require('../assets/user-arrow.png'),
  // White, to be tinted.
  'mode-walk': require('../assets/mode-walk.png'),
  'mode-drive': require('../assets/mode-drive.png'),
  // White, to sit on a marker in the route's colour.
  'vehicle-bus': require('../assets/vehicle-bus.png'),
  'vehicle-train': require('../assets/vehicle-train.png'),
  // Points up from the edge of a marker, to be turned the way it is going.
  'vehicle-heading': require('../assets/vehicle-heading.png'),
};

/**
 * The only fontstacks the style's glyph server can serve. A symbol layer that
 * asks for anything else (including the spec default, "Open Sans Regular")
 * renders no text at all, silently.
 */
export const FONT_REGULAR = ['Noto Sans Regular'];
export const FONT_BOLD = ['Noto Sans Bold'];

/**
 * Overlay layers are inserted *before* this basemap layer, so our geometry
 * draws over the basemap's roads but underneath all of its labels. This is the
 * first label layer in the Liberty style; if the basemap is swapped again, this
 * id has to be re-checked or the overlays will cover the place names.
 */
export const LABEL_ANCHOR_LAYER_ID = 'waterway_line_label';

/**
 * Chicago's centre and bounds come from the backend contract, so the app's
 * camera limits and the API's bbox clamping can never disagree.
 *
 * Spread into MapLibre's types rather than re-exported as-is: the shared
 * constants are `as const` readonly tuples, which Camera's mutable
 * LngLat/LngLatBounds props do not accept.
 */
/** The Loop, roughly. */
export const CHICAGO_CENTER: LngLat = [...SHARED_CHICAGO_CENTER];

export const CHICAGO_ZOOM = 11;

/** [west, south, east, north] — city limits with a little breathing room. */
export const CHICAGO_BOUNDS: LngLatBounds = [...CHICAGO_BBOX];

/** Not a colour any road, rail line or layer uses, so the route stands out. */
export const ROUTE_COLOR = '#ff3dbb';

/** Close enough to see the buildings around one place that was searched for. */
export const PLACE_ZOOM = 17;

export const MIN_ZOOM = 9;
export const MAX_ZOOM = 19;

/**
 * The camera that shows a whole area in the part of the screen left clear by
 * the search bar and the card. Worked out here rather than with the native
 * fitBounds, which has no upper zoom: a one-block street would fill the screen.
 */
export type Bounds = readonly [west: number, south: number, east: number, north: number];
type Size = {width: number; height: number};
type Edges = {top: number; right: number; bottom: number; left: number};

/** Points across the world at zoom 0. */
const WORLD = 512;
/** Never fit into less than this, however much is covering the map. */
const MIN_CLEAR = 120;

const toY = (lat: number) =>
  0.5 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI);
const toLat = (y: number) => (Math.atan(Math.exp((0.5 - y) * 2 * Math.PI)) * 360) / Math.PI - 90;

export function boundsOf(points: Iterable<readonly number[]>): Bounds | null {
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;
  for (const [lng, lat] of points) {
    west = Math.min(west, lng);
    east = Math.max(east, lng);
    south = Math.min(south, lat);
    north = Math.max(north, lat);
  }
  return west <= east ? [west, south, east, north] : null;
}

/** For a map with north up. */
export function fitCamera(
  [west, south, east, north]: Bounds,
  screen: Size,
  covered: Edges,
  {min, max}: {min: number; max: number},
): {center: [number, number]; zoom: number} {
  const clearWidth = Math.max(MIN_CLEAR, screen.width - covered.left - covered.right);
  const clearHeight = Math.max(MIN_CLEAR, screen.height - covered.top - covered.bottom);
  const [top, bottom] = [toY(north), toY(south)];
  const scale = Math.min(clearWidth / ((east - west) / 360), clearHeight / (bottom - top));
  const zoom = Math.min(max, Math.max(min, Math.log2(scale / WORLD)));

  // Shift the centre so the area sits in the clear part, not behind the card.
  const world = WORLD * 2 ** zoom;
  const x = (covered.left - covered.right) / 2 / world;
  const y = (covered.top - covered.bottom) / 2 / world;
  return {center: [(west + east) / 2 - x * 360, toLat((top + bottom) / 2 - y)], zoom};
}

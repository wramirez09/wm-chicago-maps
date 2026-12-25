/**
 * The tilted 3D view: leaned back, turned a little so that two sides of each
 * building show, and close enough for the buildings to be there at all.
 */
export const TILT = {pitch: 55, bearing: 30, zoom: 15.3};

/** Leaned back enough, by the button or two fingers, to call it tilted. */
export const isTilted = (pitch: number) => pitch >= 20;

/** What to take off a zoom that fits an area, as tilting narrows the near side. */
export const TILTED_FIT = 0.5;

const cos = (degrees: number) => Math.cos((degrees * Math.PI) / 180);

/**
 * The zoom to ask for so that the map ends up at `zoom` once tilted.
 *
 * On iOS the map library turns zoom into a camera height using the pitch the
 * map has now, then changes the pitch, which moves the camera further away or
 * nearer. Android sets both at once and needs no correction.
 */
export function zoomForPitch(zoom: number, from: number, to: number, os: string): number {
  return os === 'ios' ? zoom + Math.log2(cos(from) / cos(to)) : zoom;
}

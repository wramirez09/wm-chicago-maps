import {useWindowDimensions} from 'react-native';

/**
 * How the screen is arranged. A tablet on its side has a rail, a panel and the
 * map side by side; upright it has a phone's order with wider sheets. A narrow
 * window on a tablet is a phone.
 */
export type Layout = 'phone' | 'portrait' | 'landscape';

export function layoutOf({width, height}: {width: number; height: number}): Layout {
  if (Math.min(width, height) < 600 || width < 700) {
    return 'phone';
  }
  return width > height && width >= 1000 ? 'landscape' : 'portrait';
}

export const useLayout = (): Layout => layoutOf(useWindowDimensions());

/** The tabs down the left side, and the panel beside them. */
export const RAIL = 88;
export const PANEL = 380;
/** From the edges of the map to what floats on it. */
export const MARGIN = 24;
/** A card floating on the map beside the panel, and what it covers with its margins. */
export const FLOAT = 360;
export const FLOAT_ROOM = FLOAT + 32;
/** The column of guidance on a tablet on its side. */
export const GUIDE_COLUMN = 400;
/** A sheet covers the map's edge by its round corners. */
export const SHEET_OVERLAP = 30;
/** What is left of a sheet pulled down: its handle and title. */
export const SHEET_DOWN = 72;

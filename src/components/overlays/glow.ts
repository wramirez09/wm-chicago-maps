import type {ThemeName} from '../../theme/palettes';

/** Alternating zoom and width, as in MapLibre's `interpolate`. */
type Stops = readonly number[];

/** How far past the line the neon glow reaches, as a multiple of the outline. */
const SPREAD = 2.2;

const interpolate = (stops: Stops, scale: number) => [
  'interpolate',
  ['exponential', 1.5],
  ['zoom'],
  ...stops.map((stop, i) => (i % 2 === 0 ? stop : stop * scale)),
];

/**
 * Paint for the line drawn under a coloured one: a crisp outline by day, and
 * by night a soft halo of the line's own colour, which is what makes it look
 * lit. Both set every property, so switching theme leaves nothing behind.
 */
export function underline(
  theme: ThemeName,
  outline: string,
  glow: unknown,
  stops: Stops,
  opacity = 1,
): any {
  return theme === 'day'
    ? {
        'line-color': outline,
        'line-width': interpolate(stops, 1),
        'line-blur': 0,
        'line-opacity': opacity,
      }
    : {
        'line-color': glow,
        'line-width': interpolate(stops, SPREAD),
        'line-blur': interpolate(stops, SPREAD / 2),
        'line-opacity': 0.55,
      };
}

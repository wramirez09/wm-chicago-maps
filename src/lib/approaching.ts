/** Turning the next vehicles each way into markers for the map. */
import type {ApproachingData} from '../api/approaching';
import type {VehicleData, VehicleMode} from '../api/vehicles';
import {LAYER_ACCENT} from '../config/layers';

/** A bus's two ways along its route: the one asked about, then the other. */
const WAY_COLORS = [LAYER_ACCENT.bus, '#d9541e'];

export const wayColor = (index: number) => WAY_COLORS[index % WAY_COLORS.length];

/**
 * A marker for each vehicle CTA can place. A bus that turns round nearby is
 * expected in both directions, so it is drawn once, for the sooner.
 */
export function comingVehicles(mode: VehicleMode, answers: readonly ApproachingData[]): VehicleData[] {
  const soonest = new Map<string, VehicleData & {minutes: number}>();
  for (const {route, directions} of answers) {
    directions.forEach(({vehicles}, way) => {
      for (const {id, coordinates, minutes, destination, delayed, heading} of vehicles) {
        const drawn = id === null ? undefined : soonest.get(id);
        if (id !== null && coordinates && !(drawn && drawn.minutes <= minutes)) {
          soonest.set(id, {
            id,
            route,
            coordinates,
            minutes,
            destination,
            delayed,
            heading,
            // A train's colour already says which line it is on.
            color: mode === 'bus' ? wayColor(way) : undefined,
          });
        }
      }
    });
  }
  return [...soonest.values()];
}

/** Where the next one each way is, on each line: what to fit on screen with the stop. */
export const nearestEachWay = (answers: readonly ApproachingData[]): [number, number][] =>
  answers.flatMap(({directions}) =>
    directions.flatMap(({vehicles}) => {
      const next = vehicles.find(({coordinates}) => coordinates)?.coordinates;
      return next ? [next] : [];
    }),
  );

/** One line on the markers a times answer put on the map, or why there are none. */
export function comingHint(mode: VehicleMode, answers: readonly ApproachingData[], placed: number): string {
  const names = answers.map(({route}) => route).join(', ');
  const [one, many] = mode === 'bus' ? ['bus', 'buses'] : ['train', 'trains'];
  if (placed > 0) {
    return placed === 1 ? `See the next ${one} · ${names}` : `See the next ${placed} ${many} · ${names}`;
  }
  return answers.some(({directions}) => directions.some(({vehicles}) => vehicles.length > 0))
    ? `The next ${names} ${many} aren't on the map yet`
    : `No ${names} ${many} on the way right now`;
}

import {CHICAGO_BOUNDS} from '../../config/map';
import {isInsideBounds} from '../geo';
import {getCurrentPosition, requestLocationPermission} from './location';

/** The user's position as a place to search from, or a reason it can't be. */
export async function nearMe(looking: 'stop' | 'station'): Promise<[number, number]> {
  if ((await requestLocationPermission()) !== 'granted') {
    throw new Error(`Enter a ${looking}, or allow location to use the closest one.`);
  }
  const {longitude, latitude} = await getCurrentPosition({timeoutMs: 12_000});
  if (!isInsideBounds([longitude, latitude], CHICAGO_BOUNDS)) {
    throw new Error(`You're outside Chicago, so enter a ${looking}.`);
  }
  return [longitude, latitude];
}

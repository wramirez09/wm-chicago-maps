import {glide, mergeTracked, trackBuses, trackLegs, trackTrains, zoomToNearest} from '../tracking';

const leg = (mode: string, line?: string) => ({mode, line, distanceMeters: 1, durationSeconds: 1, instructions: []});

describe('what to track', () => {
  it("reads a stop's routes and a station's lines, ignoring unknown lines", () => {
    expect(trackBuses('12, 18, X9')).toEqual({bus: ['12', '18', 'X9'], rail: []});
    expect(trackTrains('Red, Purple, BNSF')).toEqual({bus: [], rail: ['Red', 'Purple']});
    expect(trackTrains(null)).toEqual({bus: [], rail: []});
  });

  it('follows the rides of a trip, but not walks or Metra', () => {
    expect(trackLegs([leg('walk'), leg('bus', '12'), leg('subway', 'Red'), leg('rail', 'BNSF')])).toEqual({
      bus: ['12'],
      rail: ['Red'],
    });
  });

  it('merges without repeats, in a stable order, within the request limit', () => {
    expect(mergeTracked(trackBuses('22, 8'), null, trackBuses('8'), trackTrains('Red'))).toEqual({
      bus: ['22', '8'],
      rail: ['Red'],
    });
    expect(mergeTracked(trackBuses('1,2,3,4,5,6,7,8,9,10')).bus).toHaveLength(8);
  });
});

describe('glide', () => {
  const bus = (id: string, coordinates: [number, number]) => ({id, route: '22', coordinates});

  it('moves a known vehicle part of the way, and ends exactly on its report', () => {
    const from = new Map<string, [number, number]>([['a', [-87.65, 41.9]]]);
    const to = [bus('a', [-87.64, 41.91])];
    const [half] = glide(from, to, 0.5);
    expect(half.coordinates[0]).toBeCloseTo(-87.645);
    expect(half.coordinates[1]).toBeCloseTo(41.905);
    expect(glide(from, to, 1)).toEqual(to);
  });

  it('places new vehicles and long jumps directly', () => {
    const from = new Map<string, [number, number]>([['a', [-87.9, 41.7]]]);
    const to = [bus('a', [-87.64, 41.91]), bus('b', [-87.6, 41.8])];
    expect(glide(from, to, 0.1)).toEqual(to);
  });
});

describe('zoomToNearest', () => {
  const at = (lng: number, lat: number) => ({id: `${lng}`, route: '22', coordinates: [lng, lat] as [number, number]});
  const stop = [-87.65, 41.94] as const;

  it('stays close when a vehicle is already in view', () => {
    expect(zoomToNearest(stop, [at(-87.651, 41.941), at(-87.9, 41.7)], 15)).toBe(15);
  });

  it('zooms out just enough for the nearest one, and no further than the city', () => {
    const zoom = zoomToNearest(stop, [at(-87.67, 41.94)], 15);
    expect(zoom).toBeGreaterThan(12);
    expect(zoom).toBeLessThan(13);
    expect(zoomToNearest(stop, [at(-87.9, 41.7)], 15)).toBe(11);
  });

  it('keeps the zoom when nothing is running', () => {
    expect(zoomToNearest(stop, [], 15)).toBe(15);
  });
});

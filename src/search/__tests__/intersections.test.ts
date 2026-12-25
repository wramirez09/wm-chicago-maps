import type {ArterialCollection} from '../../api/types';
import {parseIntersection} from '../intersections';
import {buildSearchIndex, searchLocations} from '../searchIndex';

type Coord = [number, number];

const street = (name: string, ...coordinates: Coord[]) => ({
  type: 'Feature' as const,
  geometry: {type: 'LineString' as const, coordinates},
  properties: {name, kind: 'primary' as const},
});

const ARTERIALS: ArterialCollection = {
  type: 'FeatureCollection',
  features: [
    street('North State Street', [-87.628, 41.882], [-87.628, 41.91]),
    street('South State Street', [-87.628, 41.85], [-87.628, 41.882]),
    // Lake changes from West to East at State: two names, one corner.
    street('West Lake Street', [-87.7, 41.8857], [-87.628, 41.8857]),
    street('East Lake Street', [-87.628, 41.8857], [-87.62, 41.8857]),
    street('North Lake Shore Drive', [-87.61, 41.87], [-87.62, 41.95]),
    // Crosses Addison between vertices, as Clark does in the real data.
    street('North Clark Street', [-87.65, 41.94], [-87.66, 41.95]),
    street('West Addison Street', [-87.7, 41.947], [-87.64, 41.947]),
    // Stops about 10 m short of State.
    street('West Ohio Street', [-87.64, 41.8925], [-87.62812, 41.8925]),
    street('West Dale Avenue', [-87.8, 41.99], [-87.79, 41.99]),
  ],
};

const index = buildSearchIndex({arterials: ARTERIALS});
const titles = (query: string) => searchLocations(index, query).map(r => r.title);

describe('intersection search', () => {
  it.each(['State and Lake', 'state & lake', 'State/Lake', 'State at Lake', 'N State St and W Lake St'])(
    'finds the corner for "%s", once',
    query => {
      const results = searchLocations(index, query);

      expect(results.map(r => r.title)).toEqual(['State Street & Lake Street']);
      expect(results[0]).toMatchObject({kind: 'intersection', layer: 'arterials'});
      expect(results[0].center[0]).toBeCloseTo(-87.628, 4);
      expect(results[0].center[1]).toBeCloseTo(41.8857, 4);
    },
  );

  it('forgives a one-letter slip when the streets really meet', () => {
    // "Lale" is one letter from both Lake and Dale; only Lake meets State.
    expect(titles('State And Lale')).toEqual(['State Street & Lake Street']);
  });

  it('finds streets that cross between vertices', () => {
    const [result] = searchLocations(index, 'Clark and Addison');
    expect(result.center[0]).toBeCloseTo(-87.657, 4);
    expect(result.center[1]).toBeCloseTo(41.947, 4);
  });

  it('accepts a line that stops just short of the other', () => {
    expect(titles('State and Ohio')).toEqual(['State Street & Ohio Street']);
  });

  it('finds nothing for streets that never meet or do not exist', () => {
    expect(titles('Clark and Ohio')).toEqual([]);
    expect(titles('State and Nowhere')).toEqual([]);
  });

  it('respects a typed direction', () => {
    expect(titles('S State and Lake')).toEqual([]);
  });

  it('leaves other queries alone', () => {
    expect(parseIntersection('State')).toBeNull();
    expect(parseIntersection('Museum of Science and')).toBeNull();
    expect(parseIntersection('Grand Avenue')).toBeNull();
    expect(titles('Addison')).toEqual(['West Addison Street']);
  });
});

import {findStations, groupTrains, nearestStation, type Station} from '../stations';

const station = (id: string, name: string, lines: string[], at: [number, number] = [0, 0]): Station => ({
  id,
  name,
  lines,
  coordinates: at,
});

const STATIONS = [
  station('1', 'Belmont (Blue)', ['Blue'], [-87.712, 41.939]),
  station('2', 'Belmont (Red/Brown/Purple)', ['Red', 'Brown', 'Purple'], [-87.653, 41.94]),
  station('3', 'Clark/Lake', ['Blue', 'Brown'], [-87.631, 41.886]),
  station('4', "O'Hare", ['Blue'], [-87.904, 41.978]),
  station('5', "Harlem (Blue - O'Hare Branch)", ['Blue']),
  station('6', 'Lake (Subway)', ['Red']),
  station('7', 'Harlem/Lake', ['Green']),
];
const ids = (typed: string) => findStations(STATIONS, typed).map(({id}) => id);

describe('findStations', () => {
  it('returns every station sharing the name', () => {
    expect(ids('belmont')).toEqual(['1', '2']);
    expect(ids('Belmont red')).toEqual(['2']);
  });

  it('accepts however the corner is written', () => {
    for (const typed of ['Clark & Lake', 'clark/lake', 'Clark and Lake', 'clark lake']) {
      expect(ids(typed)).toEqual(['3']);
    }
  });

  it('prefers a whole name to a mention of it', () => {
    expect(ids('ohare')).toEqual(['4']);
    expect(ids("O'Hare")).toEqual(['4']);
    expect(ids('Lake')).toEqual(['6']);
  });

  it('matches as the name is typed, and nothing for nothing', () => {
    expect(ids('har')).toEqual(['5', '7']);
    expect(ids('  ')).toEqual([]);
    expect(ids('Mars')).toEqual([]);
  });
});

it('finds the closest station', () => {
  const nearest = nearestStation(STATIONS.slice(0, 4), [-87.65, 41.93])!;
  expect(nearest.station.id).toBe('2');
  expect(nearest.miles).toBeCloseTo(0.7, 1);
  expect(nearestStation([], [-87.65, 41.93])).toBeNull();
});

it('groups trains by line and destination, soonest first', () => {
  const train = (route: string, destination: string, minutes: number) => ({
    route,
    destination,
    minutes,
    live: true,
    delayed: false,
  });
  const arrivals = [
    train('Red', 'Howard', 5),
    train('Brown', 'Loop', 2),
    train('Red', 'Howard', 16),
    train('Red', '95th', 8),
    train('Red', 'Howard', 27),
    train('Red', 'Howard', 38),
  ];
  const shape = (line?: string) =>
    groupTrains(arrivals, line).map(g => [g.line, g.destination, g.trains.map(t => t.minutes)]);
  expect(shape()).toEqual([
    ['Brown', 'Loop', [2]],
    ['Red', 'Howard', [5, 16, 27]],
    ['Red', '95th', [8]],
  ]);
  expect(shape('Brown')).toEqual([['Brown', 'Loop', [2]]]);
});

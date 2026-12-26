import {comingHint, comingVehicles, nearestEachWay, wayColor} from '../approaching';

const bus = (id: string | null, minutes: number, coordinates: [number, number] | null = [-87.6, 41.9]) => ({
  id, minutes, destination: 'Howard', coordinates,
});
const answer = (...ways: ReturnType<typeof bus>[][]) => ({
  route: '22',
  directions: ways.map((vehicles, i) => ({direction: i ? 'Northbound' : 'Southbound', vehicles})),
});

describe('comingVehicles', () => {
  it('leaves out what cannot be placed or named', () => {
    expect(comingVehicles('bus', [answer([bus('a', 1), bus('b', 2, null), bus(null, 3)])]).map(v => v.id)).toEqual(['a']);
  });

  it('draws a bus due both ways once, for the sooner', () => {
    const [only, ...rest] = comingVehicles('bus', [answer([bus('a', 20)], [bus('a', 2)])]);
    expect(rest).toEqual([]);
    expect(only).toMatchObject({minutes: 2, color: wayColor(1)});
  });

  it('colours buses by direction and leaves trains in their line\'s colour', () => {
    const both = [answer([bus('a', 1)], [bus('b', 2)])];
    expect(new Set(comingVehicles('bus', both).map(v => v.color)).size).toBe(2);
    expect(comingVehicles('rail', both).map(v => v.color)).toEqual([undefined, undefined]);
  });
});

it('finds the next one each way that can be placed', () => {
  const ways = answer([bus('a', 1, null), bus('b', 5, [-87.7, 41.9])], [bus('c', 2, [-87.5, 41.8]), bus('d', 9)], []);
  expect(nearestEachWay([ways])).toEqual([[-87.7, 41.9], [-87.5, 41.8]]);
});

describe('comingHint', () => {
  it('says what is showing, or why nothing is', () => {
    expect(comingHint('bus', [answer([bus('a', 1)])], 4)).toBe('See the next 4 buses · 22');
    expect(comingHint('bus', [answer([bus('a', 1, null)])], 0)).toBe("The next 22 buses aren't on the map yet");
    expect(comingHint('bus', [answer([], [])], 0)).toBe('No 22 buses on the way right now');
  });
});

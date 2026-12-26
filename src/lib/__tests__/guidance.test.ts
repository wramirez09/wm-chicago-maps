import type {RouteData} from '../../api/route';
import {
  advance, alight, board, brief, buildGuide, type Fix, type Guide, guideDistance, headingAt, isOffRoute, type Progress, startProgress, type View, viewOf,
} from '../guidance';
import {pointAt} from '../routeLine';
import trip from './fixtures/redLineTrip.json';

const T0 = Date.parse('2026-12-25T17:00:00-06:00');
/** Metres east and north of a corner in the Loop. */
const at = (east: number, north: number): [number, number] => [
  -87.63 + east / (111_320 * Math.cos((41.88 * Math.PI) / 180)),
  41.88 + north / 111_320,
];
const fix = (coordinates: [number, number], seconds: number, accuracy = 8): Fix => ({at: T0 + seconds * 1000, coordinates, accuracy});
const walkRoute = (coordinates: [number, number][], instructions: string[], metres: number): RouteData => ({
  mode: 'walk', distanceMeters: metres, durationSeconds: metres / 1.4,
  geometry: {type: 'LineString', coordinates},
  legs: [{mode: 'walk', distanceMeters: metres, durationSeconds: metres / 1.4, instructions}],
});
const WALK = walkRoute(
  [at(0, 0), at(0, 200), at(300, 200), at(300, 300)],
  ['Head north on N A St. Go for 656 ft.', 'Turn right onto W B St. Go for 0.2 mi.', 'Turn left onto N C St. Go for 328 ft.', 'Arrive at N C St. Your destination is on the left.'],
  600,
);
const moveOf = (view: View) => {
  if (view.stage !== 'move') {
    throw new Error(`at ${view.stage}`);
  }
  return {says: brief(view.move), metres: view.distance === null ? null : Math.round(view.distance), then: view.then && brief(view.then)};
};
const see = (guide: Guide, progress: Progress, seconds = 0) => viewOf(guide, progress, 'Cafe', T0 + seconds * 1000);

describe('placing turns on the line', () => {
  it('finds each turn where the line bends the way the text says', () => {
    const [part] = buildGuide(WALK).parts;
    const places = part.kind === 'ride' ? [] : part.moves.map(move => move.at);
    [0, 200, 500].forEach((metres, i) => expect(Math.abs(places[i]! - metres)).toBeLessThan(3));
  });

  it('gives no distance to a turn that would fit in two places', () => {
    // Two right turns 80 m apart, one of them said, at a distance rounded to a tenth of a mile.
    const guide = buildGuide(walkRoute(
      [at(0, 0), at(0, 290), at(40, 290), at(40, 330), at(440, 330)],
      ['Head north on N A St. Go for 0.2 mi.', 'Turn right onto W B St.', 'Arrive at W B St.'],
      770,
    ));
    expect(moveOf(see(guide, {...startProgress(T0), along: 100}))).toEqual({says: 'Right on W B St', metres: null, then: 'Cafe'});
  });

  it('gives no distance to a turn the line does not make', () => {
    const guide = buildGuide(walkRoute([at(0, 0), at(0, 300), at(0, 600)], ['Head north. Go for 984 ft.', 'Turn left onto W B St. Go for 984 ft.'], 600));
    expect(moveOf(see(guide, {...startProgress(T0), along: 100})).metres).toBeNull();
  });
});

describe('a walk', () => {
  const guide = buildGuide(WALK);

  it('says which way to set off, then each turn with its distance, then the place', () => {
    let progress = startProgress(T0);
    expect(moveOf(see(guide, progress))).toEqual({says: 'Head north on N A St', metres: null, then: 'Right on W B St'});
    progress = advance(guide, progress, fix(at(4, 100), 70));
    expect(moveOf(see(guide, progress, 70))).toEqual({says: 'Right on W B St', metres: 100, then: 'Left on N C St'});
    progress = advance(guide, progress, fix(at(30, 197), 170));
    expect(moveOf(see(guide, progress, 170)).says).toBe('Left on N C St');
    progress = advance(guide, progress, fix(at(300, 230), 380));
    expect(moveOf(see(guide, progress, 380))).toEqual({says: 'Cafe', metres: 70, then: null});
    progress = advance(guide, progress, fix(at(300, 285), 430));
    expect(see(guide, progress, 430)).toMatchObject({stage: 'arrived', side: 'On your left'});
  });

  it('does not bring a turn back when a reading jumps a little', () => {
    let progress = advance(guide, startProgress(T0), fix(at(12, 200), 150));
    progress = advance(guide, progress, fix(at(0, 190), 151));
    expect(moveOf(see(guide, progress, 151)).says).toBe('Left on N C St');
  });

  it('is off the route after several clear readings, not one, and not a vague one', () => {
    let progress = advance(guide, startProgress(T0), fix(at(0, 100), 70));
    progress = advance(guide, progress, fix(at(-120, 100), 71));
    expect(isOffRoute(progress, T0 + 71_000)).toBe(false);
    progress = advance(guide, progress, fix(at(0, 105), 72));
    expect(progress.stray.count).toBe(0);
    for (let s = 73; s < 90; s++) {
      progress = advance(guide, progress, fix(at(-120, 100), s, 100));
    }
    expect(isOffRoute(progress, T0 + 90_000)).toBe(false);
    for (let s = 90; s < 98; s++) {
      progress = advance(guide, progress, fix(at(-120, 100), s));
    }
    expect(isOffRoute(progress, T0 + 97_000)).toBe(true);
  });
});

describe('a real trip on the Red Line', () => {
  const guide = buildGuide(trip as unknown as RouteData);
  const [walk, ride] = guide.parts;
  if (ride.kind !== 'ride') {
    throw new Error('expected a ride');
  }
  const leaves = Date.parse(ride.leg.departAt!);
  const on = (metres: number, seconds: number, accuracy = 10): Fix => ({at: leaves + seconds * 1000, coordinates: pointAt(guide.line, metres), accuracy});
  const look = (progress: Progress, seconds: number) => viewOf(guide, progress, 'Wrigley Field', leaves + seconds * 1000);
  const waiting = advance(guide, {...startProgress(leaves - 120_000), along: walk.to - 60}, on(walk.to - 5, -60));

  it('waits at the station, and gets on by itself or by the button', () => {
    expect(look(waiting, -60)).toMatchObject({stage: 'board', departs: leaves});
    expect(look(advance(guide, waiting, on(ride.from + 10, -30)), -30).stage).toBe('board');
    expect(look(advance(guide, waiting, on(ride.from + 500, 60)), 60)).toMatchObject({stage: 'ride', byTime: false});
    expect(look(board(guide, waiting, leaves), 0)).toMatchObject({stage: 'ride', passed: 1, left: ride.stops.length - 1, off: null});
  });

  it('says to get off next only after the second to last stop', () => {
    const riding = board(guide, waiting, leaves);
    const second = ride.stops[ride.stops.length - 2].at!;
    expect(look(advance(guide, riding, on(second - 200, 900)), 900)).toMatchObject({left: 2, off: null});
    const next = advance(guide, riding, on(second + 20, 960));
    expect(look(next, 960)).toMatchObject({left: 1, off: 'next'});
    const there = advance(guide, next, on(ride.stops[ride.stops.length - 1].at! - 20, 1080));
    expect(look(there, 1080)).toMatchObject({off: 'now'});
    expect(look(alight(guide, there, leaves + 1_100_000), 1100).stage).toBe('move');
  });

  it('goes by the time when the phone cannot tell where it is', () => {
    const riding = board(guide, waiting, leaves);
    expect(look(advance(guide, riding, on(ride.to, 30, 500)), 30)).toMatchObject({byTime: true, passed: 1});
    const half = look(riding, ride.seconds / 2);
    expect(half).toMatchObject({stage: 'ride', byTime: true, off: null});
    expect(look(riding, ride.seconds * 0.97)).toMatchObject({off: 'next'});
    expect(look(riding, ride.seconds + 60)).toMatchObject({off: 'now'});
  });

  it('counts stops by the time when they have no place on the map', () => {
    const bare = JSON.parse(JSON.stringify(trip));
    for (const leg of bare.legs) {
      leg.stops?.forEach((stop: {coordinates?: unknown}) => delete stop.coordinates);
    }
    const plain = buildGuide(bare);
    const riding = board(plain, waiting, leaves);
    expect(viewOf(plain, riding, '', leaves + 5000)).toMatchObject({left: ride.stops.length - 1, off: null});
    expect(viewOf(plain, riding, '', leaves + ride.seconds * 970)).toMatchObject({left: 1});
  });
});

it('turns the map west with a bearing the map accepts', () => {
  const west = buildGuide(walkRoute([at(0, 0), at(-300, 0)], ['Head west. Go for 984 ft.'], 300));
  expect(headingAt(west.line, 50)).toBeCloseTo(270, 0);
});

it('rounds distances to what GPS can tell', () => {
  expect([5, 76, 200, 800].map(guideDistance)).toEqual(['Now', '250 ft', '650 ft', '0.5 mi']);
});
